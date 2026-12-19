import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

import { auth, db } from '../config/firebase';
import {
  SERVICE_STATUS_LIST,
  SERVICE_TYPES,
} from '../constants/services';
import { triggerAdminNotification } from './notificationService';

/**
 * Generates a unique Califnco service booking ID (e.g., SRV-20261217-K4M8P2).
 */
export function generateBookingId() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `SRV-${y}${m}${d}-${suffix}`;
}

function getCreatedMillis(record) {
  if (!record?.createdAt) {
    return 0;
  }
  if (typeof record.createdAt.toMillis === 'function') {
    return record.createdAt.toMillis();
  }
  if (record.createdAt instanceof Date) {
    return record.createdAt.getTime();
  }
  return 0;
}

function sortNewestFirst(list) {
  return [...list].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a));
}

/**
 * Creates a Customer service booking inside Firestore `serviceBookings/{bookingId}`.
 */
export async function createServiceBooking({
  bookingId,
  customerName,
  phoneNumber,
  serviceType,
  serviceDate,
  timeSlot,
  serviceAddress,
  issueDescription,
}) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to book a service.');
  }

  if (!SERVICE_TYPES.includes(serviceType)) {
    throw new Error('Please select a valid service type.');
  }

  const finalBookingId = (bookingId || '').trim() || generateBookingId();
  const bookingRef = doc(db, 'serviceBookings', finalBookingId);

  const created = await runTransaction(db, async (transaction) => {
    const existing = await transaction.get(bookingRef);
    if (existing.exists()) {
      return existing.data();
    }

    const payload = {
      bookingId: finalBookingId,
      customerId: currentUser.uid,
      customerName: customerName.trim(),
      phoneNumber: phoneNumber.trim(),
      serviceType,
      serviceDate: serviceDate.trim(),
      timeSlot: timeSlot.trim(),
      serviceAddress: serviceAddress.trim(),
      issueDescription: issueDescription.trim(),
      status: 'Pending',
      internalNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    transaction.set(bookingRef, payload);

    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  });

  return created;
}

/**
 * Fetches only the signed-in Customer's own service bookings.
 */
export async function fetchServiceBookingsForCustomer(customerUid) {
  const q = query(
    collection(db, 'serviceBookings'),
    where('customerId', '==', customerUid)
  );
  const snapshot = await getDocs(q);
  const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  return sortNewestFirst(items);
}

/**
 * Fetches a single service booking by ID.
 */
export async function fetchServiceBookingById(bookingId) {
  const snap = await getDoc(doc(db, 'serviceBookings', bookingId));
  if (!snap.exists()) {
    return null;
  }
  return { id: snap.id, ...snap.data() };
}

/**
 * Fetches all customer service requests (Admin only).
 */
export async function fetchAllServiceBookingsForAdmin() {
  const snapshot = await getDocs(collection(db, 'serviceBookings'));
  const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  return sortNewestFirst(items);
}

/**
 * Updates service booking status and internal service note (Admin only).
 */
export async function updateServiceBookingAsAdmin({
  bookingId,
  status,
  internalNote,
}) {
  if (!SERVICE_STATUS_LIST.includes(status)) {
    throw new Error('Invalid service status selected.');
  }

  await updateDoc(doc(db, 'serviceBookings', bookingId), {
    status,
    internalNote: (internalNote || '').trim(),
    updatedAt: serverTimestamp(),
  });

  // Fire-and-forget push notification via backend (backend reads authoritative status from Firestore).
  void triggerAdminNotification('/api/notifications/service-status', {
    bookingId,
  });
}
