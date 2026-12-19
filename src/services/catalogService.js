import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { db } from '../config/firebase';
import { USER_ROLES } from '../constants/roles';
import {
  SEED_CATEGORIES,
  SEED_DEALER_PRICING,
  SEED_PRODUCTS,
} from '../data/seedCatalogData';
import { triggerAdminNotification } from './notificationService';

function slugifyCategoryId(name) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sortByName(list) {
  return [...list].sort((a, b) =>
    (a.productName || '').localeCompare(b.productName || '')
  );
}

/**
 * Loads categories ordered by displayOrder, then name.
 */
export async function fetchCategories() {
  const snapshot = await getDocs(collection(db, 'categories'));
  const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  return items.sort(
    (a, b) =>
      (a.displayOrder ?? 999) - (b.displayOrder ?? 999) ||
      (a.name || '').localeCompare(b.name || '')
  );
}

/**
 * Loads active products only.
 * The `where('isActive', '==', true)` filter is required so Firestore Security Rules
 * allow Customers and Dealers to read the collection safely.
 */
export async function fetchActiveProducts() {
  const q = query(collection(db, 'products'), where('isActive', '==', true));
  const snapshot = await getDocs(q);
  const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  return sortByName(items);
}

/**
 * Loads ALL products (active and inactive) for the Admin Catalog Manager.
 */
export async function fetchAllProductsForAdmin() {
  const snapshot = await getDocs(collection(db, 'products'));
  const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  return sortByName(items);
}

/**
 * Loads separate wholesale pricing records (only permitted for approved dealers and admins).
 */
export async function fetchDealerPricingMap() {
  const snapshot = await getDocs(collection(db, 'dealerPricing'));
  const pricingMap = {};
  snapshot.docs.forEach((d) => {
    pricingMap[d.id] = { id: d.id, ...d.data() };
  });
  return pricingMap;
}

/**
 * Seeds categories, 52 sample products, and separate dealerPricing documents.
 * Checks existing document IDs first so running it multiple times never creates duplicates.
 */
export async function seedCatalogIfNeeded() {
  const [catSnap, prodSnap, priceSnap] = await Promise.all([
    getDocs(collection(db, 'categories')),
    getDocs(collection(db, 'products')),
    getDocs(collection(db, 'dealerPricing')),
  ]);

  const existingCategoryIds = new Set(catSnap.docs.map((d) => d.id));
  const existingProductIds = new Set(prodSnap.docs.map((d) => d.id));
  const existingPriceIds = new Set(priceSnap.docs.map((d) => d.id));

  const missingCategories = SEED_CATEGORIES.filter(
    (c) => !existingCategoryIds.has(c.categoryId)
  );
  const missingProducts = SEED_PRODUCTS.filter(
    (p) => !existingProductIds.has(p.productId)
  );
  const missingPricing = SEED_DEALER_PRICING.filter(
    (dp) => !existingPriceIds.has(dp.productId)
  );

  if (
    missingCategories.length === 0 &&
    missingProducts.length === 0 &&
    missingPricing.length === 0
  ) {
    return {
      addedCategories: 0,
      addedProducts: 0,
      addedPricing: 0,
      alreadySeeded: true,
    };
  }

  // Build flat operations list and commit in batches of <= 250 writes (Firestore limit is 500).
  const ops = [];

  missingCategories.forEach((cat) => {
    ops.push({
      ref: doc(db, 'categories', cat.categoryId),
      data: { ...cat, createdAt: serverTimestamp() },
    });
  });

  missingProducts.forEach((product) => {
    ops.push({
      ref: doc(db, 'products', product.productId),
      data: { ...product, createdAt: serverTimestamp() },
    });
  });

  missingPricing.forEach((pricing) => {
    ops.push({
      ref: doc(db, 'dealerPricing', pricing.productId),
      data: { ...pricing, updatedAt: serverTimestamp() },
    });
  });

  const CHUNK_SIZE = 250;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + CHUNK_SIZE);
    slice.forEach((op) => batch.set(op.ref, op.data));
    await batch.commit();
  }

  return {
    addedCategories: missingCategories.length,
    addedProducts: missingProducts.length,
    addedPricing: missingPricing.length,
    alreadySeeded: false,
  };
}

/**
 * Creates or updates a product document and its separated dealerPricing document (Admin only).
 */
export async function saveProductWithPricing({
  productData,
  wholesalePrice,
  minOrderQty,
  isNew,
}) {
  const productId =
    productData.productId?.trim() ||
    `calif-custom-${Date.now()}`;

  const productRef = doc(db, 'products', productId);
  const pricingRef = doc(db, 'dealerPricing', productId);

  const batch = writeBatch(db);

  const cleanProduct = {
    productId,
    productName: productData.productName.trim(),
    category: productData.category.trim(),
    description: productData.description.trim(),
    retailPrice: Number(productData.retailPrice),
    imageUrl: productData.imageUrl.trim(),
    stockQuantity: Math.max(0, Math.floor(Number(productData.stockQuantity) || 0)),
    brand: productData.brand.trim(),
    specifications: productData.specifications || {},
    isActive: Boolean(productData.isActive),
    ...(isNew ? { createdAt: serverTimestamp() } : {}),
  };

  if (isNew) {
    batch.set(productRef, cleanProduct);
  } else {
    batch.set(productRef, cleanProduct, { merge: true });
  }

  const parsedWholesale = Number(wholesalePrice);
  const validWholesale =
    Number.isFinite(parsedWholesale) && parsedWholesale > 0
      ? parsedWholesale
      : Math.round(cleanProduct.retailPrice * 0.75);

  const parsedMoq = Math.max(1, Math.floor(Number(minOrderQty) || 1));

  batch.set(
    pricingRef,
    {
      productId,
      wholesalePrice: validWholesale,
      minOrderQty: parsedMoq,
      bulkTierNote: `Minimum ${parsedMoq} units for approved dealer pricing`,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await batch.commit();
  return productId;
}

/**
 * Activates or deactivates a product in Firestore (Admin only).
 */
export async function setProductActiveStatus(productId, isActive) {
  await updateDoc(doc(db, 'products', productId), { isActive: Boolean(isActive) });
}

/**
 * Updates stock quantity for a product (Admin only).
 */
export async function updateProductStock(productId, stockQuantity) {
  const safeStock = Math.max(0, Math.floor(Number(stockQuantity) || 0));
  await updateDoc(doc(db, 'products', productId), { stockQuantity: safeStock });
}

/**
 * Adds a new product category (Admin only).
 */
export async function createCategory({ name, description }) {
  const cleanName = name.trim();
  const categoryId = slugifyCategoryId(cleanName) || `cat-${Date.now()}`;
  await setDoc(doc(db, 'categories', categoryId), {
    categoryId,
    name: cleanName,
    description: (description || '').trim(),
    displayOrder: 99,
    isActive: true,
    createdAt: serverTimestamp(),
  });
  return categoryId;
}

/**
 * Deletes a category by ID (Admin only).
 */
export async function removeCategory(categoryId) {
  await deleteDoc(doc(db, 'categories', categoryId));
}

/**
 * Fetches all dealer user accounts so Admin can approve or reject pending dealers.
 */
export async function fetchDealersForAdmin() {
  const q = query(
    collection(db, 'users'),
    where('role', '==', USER_ROLES.DEALER)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''));
}

/**
 * Updates a dealer's approval status ('pending' | 'approved' | 'rejected') (Admin only).
 */
export async function updateDealerApprovalStatus(dealerUid, dealerStatus) {
  await updateDoc(doc(db, 'users', dealerUid), { dealerStatus });

  if (
    dealerStatus === DEALER_STATUS.APPROVED ||
    dealerStatus === DEALER_STATUS.REJECTED
  ) {
    // Fire-and-forget push notification via backend (backend reads authoritative dealerStatus).
    void triggerAdminNotification('/api/notifications/dealer-status', {
      dealerUid,
    });
  }
}
