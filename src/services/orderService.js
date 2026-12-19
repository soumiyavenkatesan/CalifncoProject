import {
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

import { auth, db } from '../config/firebase';
import {
  MAX_SKUS_PER_ORDER,
  ORDER_STATUS_LIST,
  ORDER_TYPES,
  PAYMENT_STATUS,
} from '../constants/orders';
import { DEALER_STATUS, USER_ROLES } from '../constants/roles';
import { triggerAdminNotification } from './notificationService';

/**
 * Generates a unique, readable Califnco order ID (e.g., CAL-20261217-A8K2P9).
 */
export function generateOrderId() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `CAL-${y}${m}${d}-${suffix}`;
}

function getCreatedMillis(order) {
  if (!order?.createdAt) {
    return 0;
  }
  if (typeof order.createdAt.toMillis === 'function') {
    return order.createdAt.toMillis();
  }
  if (order.createdAt instanceof Date) {
    return order.createdAt.getTime();
  }
  return 0;
}

function sortOrdersNewestFirst(list) {
  return [...list].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a));
}

/**
 * Places a Customer or Approved Dealer order using a Firestore transaction.
 * Client-submitted prices/totals are NEVER trusted: every price, stock check,
 * active status, MOQ, and order total is recalculated from live Firestore docs
 * and verified again by firestore.rules.
 */
export async function placeOrder({
  orderId,
  cartItems,
  deliveryAddress,
  buyerEmail,
}) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to place an order.');
  }

  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    throw new Error('Your cart is empty.');
  }

  const finalOrderId = (orderId || '').trim() || generateOrderId();
  const orderRef = doc(db, 'orders', finalOrderId);
  const userRef = doc(db, 'users', currentUser.uid);

  const createdOrder = await runTransaction(db, async (transaction) => {
    // 1. Duplicate submission guard: if this order ID already exists, return it without duplicating.
    const existingOrderSnap = await transaction.get(orderRef);
    if (existingOrderSnap.exists()) {
      return existingOrderSnap.data();
    }

    // 2. Verify live role and dealer approval directly from Firestore users/{uid}.
    const userSnap = await transaction.get(userRef);
    if (!userSnap.exists()) {
      throw new Error('Your user profile could not be found.');
    }

    const userData = userSnap.data();
    const isDealer = userData.role === USER_ROLES.DEALER;
    const isCustomer = userData.role === USER_ROLES.CUSTOMER;

    if (!isCustomer && !isDealer) {
      throw new Error('Only Customer or approved Dealer accounts can place orders.');
    }

    if (isDealer && userData.dealerStatus !== DEALER_STATUS.APPROVED) {
      throw new Error(
        'Your dealer account is not approved yet. Wholesale orders are locked until Admin approval.'
      );
    }

    const maxSkus = isDealer
      ? MAX_SKUS_PER_ORDER.dealer
      : MAX_SKUS_PER_ORDER.customer;

    if (cartItems.length > maxSkus) {
      throw new Error(
        `A single ${isDealer ? 'wholesale' : 'retail'} order supports up to ${maxSkus} distinct products. Please split extra items into another order.`
      );
    }

    // 3. Read all product (and dealerPricing if dealer) documents inside the transaction.
    // All transaction.get() calls MUST happen before any transaction.set() call.
    const catalogReads = [];
    for (const rawItem of cartItems) {
      const productId = rawItem.productId;
      const qty = Math.floor(Number(rawItem.quantity));
      if (!productId || !Number.isInteger(qty) || qty < 1) {
        throw new Error('Invalid product or quantity in cart.');
      }

      const productRef = doc(db, 'products', productId);
      const productSnap = await transaction.get(productRef);

      let pricingSnap = null;
      if (isDealer) {
        const pricingRef = doc(db, 'dealerPricing', productId);
        pricingSnap = await transaction.get(pricingRef);
      }

      catalogReads.push({ productId, qty, productSnap, pricingSnap });
    }

    // 4. Authoritatively verify active status, stock, MOQ, prices, and totals.
    const verifiedItems = [];
    let computedSubtotal = 0;
    let totalUnits = 0;

    for (const entry of catalogReads) {
      const { productId, qty, productSnap, pricingSnap } = entry;

      if (!productSnap.exists()) {
        throw new Error(`Product ${productId} is no longer available.`);
      }

      const productData = productSnap.data();
      if (productData.isActive !== true) {
        throw new Error(`"${productData.productName}" is currently inactive.`);
      }

      const availableStock = Number(productData.stockQuantity) || 0;
      if (qty > availableStock) {
        throw new Error(
          `Only ${availableStock} units available for "${productData.productName}".`
        );
      }

      let unitPrice = Number(productData.retailPrice);
      let minOrderQty = 1;

      if (isDealer) {
        if (!pricingSnap || !pricingSnap.exists()) {
          throw new Error(
            `Wholesale pricing is unavailable for "${productData.productName}".`
          );
        }
        const pricingData = pricingSnap.data();
        unitPrice = Number(pricingData.wholesalePrice);
        minOrderQty = Math.max(1, Number(pricingData.minOrderQty) || 1);

        if (qty < minOrderQty) {
          throw new Error(
            `Minimum order quantity for "${productData.productName}" is ${minOrderQty} units.`
          );
        }
      }

      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        throw new Error(`Invalid price configured for "${productData.productName}".`);
      }

      const lineTotal = unitPrice * qty;
      computedSubtotal += lineTotal;
      totalUnits += qty;

      verifiedItems.push({
        productId,
        productName: productData.productName,
        imageUrl: productData.imageUrl,
        quantity: qty,
        unitPrice,
        lineTotal,
        minOrderQty,
        isWholesale: isDealer,
      });
    }

    const cleanAddress = {
      recipientName: deliveryAddress.recipientName.trim(),
      phone: deliveryAddress.phone.trim(),
      street: deliveryAddress.street.trim(),
      city: deliveryAddress.city.trim(),
      state: deliveryAddress.state.trim(),
      postalCode: deliveryAddress.postalCode.trim(),
      ...(deliveryAddress.notes?.trim()
        ? { notes: deliveryAddress.notes.trim() }
        : {}),
    };

    const orderPayload = {
      orderId: finalOrderId,
      userId: currentUser.uid,
      ...(isDealer
        ? { dealerUid: currentUser.uid }
        : { customerUid: currentUser.uid }),
      orderType: isDealer ? ORDER_TYPES.DEALER : ORDER_TYPES.CUSTOMER,
      buyerName: cleanAddress.recipientName,
      buyerPhone: cleanAddress.phone,
      buyerEmail: (buyerEmail || currentUser.email || '').trim().toLowerCase(),
      deliveryAddress: cleanAddress,
      items: verifiedItems,
      itemCount: totalUnits,
      subtotal: computedSubtotal,
      totalAmount: computedSubtotal,
      paymentStatus: PAYMENT_STATUS.PENDING,
      orderStatus: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    transaction.set(orderRef, orderPayload);

    return {
      ...orderPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  });

  return createdOrder;
}

/**
 * Fetches orders belonging ONLY to the signed-in Customer or Dealer.
 */
export async function fetchOrdersForBuyer(uid) {
  const q = query(collection(db, 'orders'), where('userId', '==', uid));
  const snapshot = await getDocs(q);
  const orders = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  return sortOrdersNewestFirst(orders);
}

/**
 * Fetches all Customer and Dealer orders for the allowlisted Admin.
 */
export async function fetchAllOrdersForAdmin() {
  const snapshot = await getDocs(collection(db, 'orders'));
  const orders = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  return sortOrdersNewestFirst(orders);
}

/**
 * Updates only the fulfilment orderStatus (Admin only; keeps paymentStatus separate).
 */
export async function updateOrderStatusAsAdmin(orderId, nextStatus) {
  if (!ORDER_STATUS_LIST.includes(nextStatus)) {
    throw new Error('Invalid order status selected.');
  }

  await updateDoc(doc(db, 'orders', orderId), {
    orderStatus: nextStatus,
    updatedAt: serverTimestamp(),
  });

  // Fire-and-forget push notification via backend (backend reads authoritative status from Firestore).
  void triggerAdminNotification('/api/notifications/order-status', { orderId });
}
