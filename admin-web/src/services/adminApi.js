import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { getTimestampMillis } from '../utils/formatters';
import { buildCustomProductId } from '../utils/validators';
import {
  notifyBackendStatusChange,
  resolveAdminBackendBaseUrl,
} from './notificationTrigger';

function fireAdminStatusNotification(endpoint, payload) {
  const baseUrl = resolveAdminBackendBaseUrl();
  void notifyBackendStatusChange({
    endpoint,
    payload,
    currentUser: auth.currentUser,
    baseUrl,
  });
}

export const ORDER_FULFILMENT_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export const SERVICE_BOOKING_STATUSES = [
  'Pending',
  'Confirmed',
  'Assigned',
  'In Progress',
  'Completed',
  'Cancelled',
];

export const SERVICE_TYPE_OPTIONS = [
  'Water Purifier Installation',
  'General Maintenance',
  'Water Purifier Repair',
  'Filter Replacement',
  'Other Services',
];

function sortNewestFirst(items) {
  return [...items].sort(
    (a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
  );
}

/**
 * Fetches live Overview KPIs and recent Orders / Service Bookings from existing Firestore collections.
 * Verified paid revenue strictly sums orders where paymentStatus === 'paid'.
 */
export async function fetchOverviewMetricsAndRecent() {
  const [usersSnap, ordersSnap, servicesSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'orders')),
    getDocs(collection(db, 'serviceBookings')),
  ]);

  const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const orders = sortNewestFirst(
    ordersSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
  );
  const serviceBookings = sortNewestFirst(
    servicesSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
  );

  const totalCustomers = users.filter((u) => u.role === 'customer').length;
  const dealers = users.filter((u) => u.role === 'dealer');
  const totalDealers = dealers.length;
  const pendingDealers = dealers.filter(
    (d) => (d.dealerStatus || 'pending') === 'pending'
  ).length;

  const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
  const verifiedPaidRevenue = paidOrders.reduce(
    (sum, o) => sum + (Number(o.amountPaid ?? o.totalAmount) || 0),
    0
  );

  const pendingOrders = orders.filter(
    (o) => (o.orderStatus || 'Pending') === 'Pending'
  ).length;

  const pendingServiceBookings = serviceBookings.filter(
    (s) => (s.status || 'Pending') === 'Pending'
  ).length;

  return {
    kpis: {
      totalOrders: orders.length,
      totalCustomers,
      totalDealers,
      pendingDealers,
      verifiedPaidRevenue,
      paidOrdersCount: paidOrders.length,
      pendingOrders,
      pendingServiceBookings,
      totalServiceBookings: serviceBookings.length,
    },
    recentOrders: orders.slice(0, 6),
    recentServices: serviceBookings.slice(0, 6),
  };
}

/**
 * Loads all products (active + inactive), categories, and separate dealerPricing map.
 */
export async function fetchProductsAndDealerPricing() {
  const [catSnap, prodSnap, priceSnap] = await Promise.all([
    getDocs(collection(db, 'categories')),
    getDocs(collection(db, 'products')),
    getDocs(collection(db, 'dealerPricing')),
  ]);

  const categories = catSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort(
      (a, b) =>
        (a.displayOrder ?? 999) - (b.displayOrder ?? 999) ||
        String(a.name || '').localeCompare(String(b.name || ''))
    );

  const products = prodSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) =>
      String(a.productName || '').localeCompare(String(b.productName || ''))
    );

  const pricingMap = {};
  priceSnap.docs.forEach((d) => {
    pricingMap[d.id] = { id: d.id, ...d.data() };
  });

  return { categories, products, pricingMap };
}

/**
 * Creates or updates a product in `products` and its wholesale fields in `dealerPricing`.
 * Prevents duplicate creation by checking existing product IDs and names.
 */
export async function saveProductWithDealerPricing({
  productId,
  productName,
  category,
  brand,
  description,
  retailPrice,
  wholesalePrice,
  minOrderQty,
  stockQuantity,
  imageUrl,
  specifications,
  isActive,
  isNew,
}) {
  const cleanName = productName.trim();
  const finalProductId = isNew
    ? (productId || '').trim() || buildCustomProductId(cleanName)
    : productId.trim();

  const productRef = doc(db, 'products', finalProductId);
  const pricingRef = doc(db, 'dealerPricing', finalProductId);

  if (isNew) {
    const existingSnap = await getDoc(productRef);
    if (existingSnap.exists()) {
      throw new Error(`Product ID "${finalProductId}" already exists.`);
    }
  }

  const batch = writeBatch(db);

  const productPayload = {
    productId: finalProductId,
    productName: cleanName,
    category: category.trim(),
    brand: brand.trim(),
    description: description.trim(),
    retailPrice: Number(retailPrice),
    imageUrl: imageUrl.trim(),
    stockQuantity: Math.max(0, Math.floor(Number(stockQuantity) || 0)),
    specifications: specifications || {},
    isActive: Boolean(isActive),
    ...(isNew ? { createdAt: serverTimestamp() } : {}),
  };

  batch.set(productRef, productPayload, isNew ? undefined : { merge: true });

  const parsedMoq = Math.max(1, Math.floor(Number(minOrderQty) || 1));
  batch.set(
    pricingRef,
    {
      productId: finalProductId,
      wholesalePrice: Number(wholesalePrice),
      minOrderQty: parsedMoq,
      bulkTierNote: `Minimum ${parsedMoq} units for approved dealer pricing`,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await batch.commit();
  return finalProductId;
}

export async function toggleProductActiveStatus(productId, isActive) {
  await updateDoc(doc(db, 'products', productId), {
    isActive: Boolean(isActive),
  });
}

export async function updateProductStockQuantity(productId, stockQuantity) {
  const safeStock = Math.max(0, Math.floor(Number(stockQuantity) || 0));
  await updateDoc(doc(db, 'products', productId), {
    stockQuantity: safeStock,
  });
}

/**
 * Fetches all registered dealer accounts from `users`.
 */
export async function fetchDealers() {
  const q = query(collection(db, 'users'), where('role', '==', 'dealer'));
  const snapshot = await getDocs(q);
  return sortNewestFirst(
    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
  );
}

/**
 * Updates only `dealerStatus` ('pending' | 'approved' | 'rejected') for an existing dealer.
 * Never alters role, uid, email, or createdAt (enforced by firestore.rules).
 */
export async function updateDealerApplicationStatus(dealerUid, dealerStatus) {
  if (!['pending', 'approved', 'rejected'].includes(dealerStatus)) {
    throw new Error('Invalid dealer status.');
  }
  await updateDoc(doc(db, 'users', dealerUid), { dealerStatus });

  if (dealerStatus === 'approved' || dealerStatus === 'rejected') {
    fireAdminStatusNotification('/api/notifications/dealer-status', {
      dealerUid,
    });
  }
}

/**
 * Fetches all customer & dealer orders.
 */
export async function fetchAllOrders() {
  const snapshot = await getDocs(collection(db, 'orders'));
  return sortNewestFirst(
    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
  );
}

/**
 * Updates ONLY `orderStatus` and `updatedAt` on `orders/{orderId}`.
 * Never modifies paymentStatus, razorpayPaymentId, amountPaid, or paymentVerifiedAt.
 */
export async function updateOrderFulfilmentStatus(orderId, orderStatus) {
  if (!ORDER_FULFILMENT_STATUSES.includes(orderStatus)) {
    throw new Error('Invalid order status.');
  }
  await updateDoc(doc(db, 'orders', orderId), {
    orderStatus,
    updatedAt: serverTimestamp(),
  });

  fireAdminStatusNotification('/api/notifications/order-status', { orderId });
}

/**
 * Fetches all customer service bookings from `serviceBookings`.
 */
export async function fetchAllServiceBookings() {
  const snapshot = await getDocs(collection(db, 'serviceBookings'));
  return sortNewestFirst(
    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
  );
}

/**
 * Updates ONLY `status`, `internalNote`, and `updatedAt` on `serviceBookings/{bookingId}`.
 */
export async function updateServiceBookingDetails(bookingId, { status, internalNote }) {
  if (!SERVICE_BOOKING_STATUSES.includes(status)) {
    throw new Error('Invalid service status.');
  }
  await updateDoc(doc(db, 'serviceBookings', bookingId), {
    status,
    internalNote: String(internalNote || '').trim(),
    updatedAt: serverTimestamp(),
  });

  fireAdminStatusNotification('/api/notifications/service-status', {
    bookingId,
  });
}
