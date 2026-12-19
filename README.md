# Califnco – Water Purifier E-Commerce Application

**Califnco** is a full-stack, role-based Water Purifier E-Commerce, Service Booking, and Admin Management platform built with **React Native (Expo)**, **JavaScript**, **Firebase Authentication**, **Cloud Firestore**, **Node.js + Express**, **Razorpay (Test Mode)**, and a responsive **React + Vite Admin Web Panel**.

> **Project Scope & Free-Tier Compliance:** Built to run on the **Firebase Spark (Free) Plan**, **Vercel Hobby (Free) Plan**, **Razorpay Test Mode**, and **Self-Hosted Docker n8n Community Edition** without requiring Firebase Blaze or paid subscriptions.

---

## Table of Contents

1. [Honest Implementation Status](#1-honest-implementation-status)
2. [System Architecture](#2-system-architecture)
3. [Technology Stack](#3-technology-stack)
4. [Features by Role](#4-features-by-role)
5. [Firestore Schema & Security Rules](#5-firestore-schema--security-rules)
6. [Local Setup & Installation](#6-local-setup--installation)
7. [Environment Variables Summary](#7-environment-variables-summary)
8. [Deployment Guides (Vercel & Backend)](#8-deployment-guides-vercel--backend)
9. [Running Automated Tests & Checks](#9-running-automated-tests--checks)

---

## 1. Honest Implementation Status

| Module | Status | Verified Behavior |
| :--- | :--- | :--- |
| **Stage 1: Expo Foundation & Welcome UI** | Complete | Verified on iPhone (Expo Go) and iOS/Android Metro exports. |
| **Stage 2: Firebase Auth & Role Routing** | Complete | Customer/Dealer sign-up, Admin login, Forgot Password, `AsyncStorage` persistence tested on iPhone. |
| **Stage 3A: 52-Product Catalog & Wholesale Pricing** | Complete | 52 products across 5 categories, Customer cart, isolated `dealerPricing`, Admin catalog & dealer approval tested on iPhone. |
| **Stage 3B: Checkout & Order Management** | Complete | Transactional order placement (`orders`), authoritative price verification, Customer/Dealer order history, Admin fulfilment updates tested on iPhone. |
| **Stage 4: Razorpay Test-Mode Payments** | Complete (Local Backend) | Express + `firebase-admin` server-side HMAC-SHA256 verification & `react-native-webview` checkout tested on iPhone over local Wi-Fi; **cloud backend deployment is pending**. |
| **Stage 5: Purifier Service Booking** | Complete | Customer booking (`serviceBookings`, past-date blocking), My Services, Admin Services tab & internal notes tested on iPhone. |
| **Stage 6: AI Daily Instagram Automation** | Scaffold Ready (Paused) | 52-product CSV, Docker Compose (`Asia/Kolkata`), and 10:00 AM IST n8n workflow created & validated (`2/2` tests); **live Instagram Graph API publishing is paused/untested** until external Meta/Google/Cloudinary/AI accounts are connected. |
| **Stage 7: Admin Web Panel (`admin-web/`)** | Built & Locally Tested | Responsive React + Vite panel, 6 KPIs, Products/Dealers/Orders/Services CRUD, `4/4` unit tests, Vite build passing; **live Vercel deployment is pending**. |
| **Push Notifications** | Not Implemented | `expo-notifications` is not installed or configured (listed as a future enhancement). |

---

## 2. System Architecture

```text
+-----------------------------------+        +-----------------------------------+
|   Mobile App (Expo React Native)  |        |  Admin Web Panel (React + Vite)   |
|   - Customer, Dealer & Admin      |        |  - Vercel-ready SPA (admin-web/)  |
|   - Razorpay WebView Checkout     |        |  - 6 KPIs, CRUD, Order & Service  |
+-----------------+-----------------+        +-----------------+-----------------+
                  |                                            |
                  | Firebase Auth + Firestore SDK              | Firebase Auth + Firestore SDK
                  v                                            v
+--------------------------------------------------------------------------------+
|                     Firebase Spark Plan (califnco-ca9a4)                       |
|  - Firebase Authentication (Email/Password + ID Tokens)                        |
|  - Cloud Firestore (users, categories, products, dealerPricing, orders,        |
|                     serviceBookings) + Strict firestore.rules                  |
+----------------------------------------+---------------------------------------+
                                         ^
                                         | firebase-admin SDK (writes paymentStatus)
                                         |
+----------------------------------------+---------------------------------------+
|   Trusted Payment Backend (backend/ - Node.js + Express)                       |
|   - Verifies Firebase ID tokens (Authorization: Bearer <token>)                |
|   - Reads authoritative order totals from Firestore                            |
|   - Creates Razorpay Test Orders & verifies HMAC-SHA256 signatures             |
|   - Keeps RAZORPAY_KEY_SECRET & serviceAccountKey.json off all clients         |
+--------------------------------------------------------------------------------+

Optional / Paused Module:
[automation/] -> Self-Hosted Docker n8n (10 AM IST) + Google Sheets CSV (52 products)
```

---

## 3. Technology Stack

- **Mobile Application (`src/`):** React Native (`0.88.2`), Expo (`~58.1.4`), React (`19.3.0`), pure JavaScript (no TypeScript), React Navigation (`@react-navigation/native`, `@react-navigation/native-stack`), `@react-native-async-storage/async-storage`, `react-native-webview`, `expo-linear-gradient`, `@expo/vector-icons`.
- **Admin Web Panel (`admin-web/`):** React (`19`), Vite (`6`), JavaScript, `firebase` Web SDK (`11`), `lucide-react`, responsive CSS.
- **Backend (`backend/`):** Node.js, Express (`4`), `firebase-admin`, `razorpay`, `helmet`, `cors`, `dotenv`.
- **Database & Auth:** Firebase Authentication & Cloud Firestore (Spark Plan).
- **Automation (`automation/` — optional/paused):** Self-hosted n8n Community Edition (Docker), Google Sheets CSV export, Gemini/Groq text API, Cloudinary transformations, Meta Instagram Graph API.

---

## 4. Features by Role

### Customer
- Email/password registration and sign-in, password reset, persistent login.
- Browse 52 active water purifiers, dispensers, pumps, filters, and spare parts across 5 categories.
- Search by product name/brand, view specs, manage cart quantities, and view cart subtotal.
- Delivery address checkout with transactional Firestore price/stock verification.
- Pay in **Razorpay Test Mode** (`WebView`) with verified success, failure, cancellation, and retry screens.
- View Order History and read-only Payment/Fulfilment status.
- Book purifier services (Installation, Maintenance, Repair, Filter Replacement, Other) with past-date validation and track bookings in **My Services**.

### Dealer
- Register as a Dealer (automatically starts in `pending` approval status).
- Pending and rejected dealers are blocked from reading wholesale prices and placing bulk orders.
- Approved dealers unlock isolated wholesale pricing and Minimum Order Quantities (`MOQ`), bulk cart calculations, Razorpay wholesale payments, and Dealer Order History.

### Admin (Mobile + Web Panel)
- Protected by Firebase Auth + trusted Admin UID allowlist enforced in `firestore.rules` (not a client-created role field).
- **Analytics Overview (`admin-web`):** Total orders, Total customers, Total dealers, Verified paid revenue (`paymentStatus === 'paid'` only), Pending orders, and Pending service bookings.
- **Product & Pricing Management:** Add/edit products, prevent duplicates, adjust stock, toggle active/hidden status, and manage `dealerPricing` wholesale rates & MOQs.
- **Dealer Approvals:** Filter dealers (`Pending`, `Approved`, `Rejected`) and approve/reject applications.
- **Order Management:** Inspect Customer and Dealer orders, view strictly read-only Razorpay payment records, and update fulfilment status (`Pending`, `Confirmed`, `Processing`, `Shipped`, `Delivered`, `Cancelled`).
- **Service Management:** Search/filter customer service requests, update service status, and add internal technician/admin notes.

---

## 5. Firestore Schema & Security Rules

All security rules are defined in [firestore.rules](./firestore.rules).

| Collection | Key Fields | Access & Security Summary |
| :--- | :--- | :--- |
| `users/{uid}` | `uid`, `fullName`, `email`, `phone`, `role`, `dealerStatus`, `createdAt` | Users read/update only their own name/phone; public create allows only `customer` or `dealer` (`pending`). Only allowlisted Admin can update `dealerStatus`. |
| `categories/{categoryId}` | `categoryId`, `name`, `description`, `displayOrder`, `isActive`, `createdAt` | Signed-in read; Admin-only write. |
| `products/{productId}` | `productId`, `productName`, `category`, `brand`, `retailPrice`, `stockQuantity`, `imageUrl`, `description`, `specifications`, `isActive`, `createdAt` | Customers/Dealers read only `isActive == true`; Admin reads/writes all. |
| `dealerPricing/{productId}` | `productId`, `wholesalePrice`, `minOrderQty`, `bulkTierNote`, `updatedAt` | Isolated from customers and pending/rejected dealers; readable only by `isAdmin()` or `isApprovedDealer()`. |
| `orders/{orderId}` | `orderId`, `userId`, `customerUid`/`dealerUid`, `orderType`, `buyerName`, `buyerPhone`, `buyerEmail`, `deliveryAddress`, `items`, `itemCount`, `subtotal`, `totalAmount`, `paymentStatus`, `orderStatus`, `paymentMethod`, `razorpayOrderId`, `razorpayPaymentId`, `amountPaid`, `currency`, `paymentVerifiedAt`, `createdAt`, `updatedAt` | Buyers read/create only their own orders with rules verifying catalog prices, stock, MOQ, and `paymentStatus == 'pending'`. Admin mobile/web updates are restricted to `orderStatus` & `updatedAt` only. Only `firebase-admin` in `backend/` marks an order `paid`. |
| `serviceBookings/{bookingId}` | `bookingId`, `customerId`, `customerName`, `phoneNumber`, `serviceType`, `serviceDate`, `timeSlot`, `serviceAddress`, `issueDescription`, `status`, `internalNote`, `createdAt`, `updatedAt` | Customers create/read only their own (`role == 'customer'`); Dealers have no access; Admin reads all and updates `status`, `internalNote`, and `updatedAt`. |

---

## 6. Local Setup & Installation

### Prerequisites
- Node.js (v20+ recommended; tested on `v24.13.0`) and npm (`11.18.0`)
- Expo Go app on iOS/Android
- Firebase project (`Spark` plan) with Email/Password Auth enabled and [firestore.rules](./firestore.rules) published
- Razorpay account in **Test Mode** (`rzp_test_...`)

### A. Install & Run the Payment Backend (`backend/`)
```powershell
cd C:\Users\SOUMI\Desktop\CalifncoProject\backend
npm install
```
1. Copy `backend/.env.example` to `backend/.env` and add your `RAZORPAY_KEY_ID` (`rzp_test_...`) and `RAZORPAY_KEY_SECRET`.
2. Download your Firebase Service Account JSON from **Firebase Console → Project Settings → Service accounts** and save it as `backend/serviceAccountKey.json` (ignored by Git).
3. Start the server:
   ```powershell
   npm start
   ```
4. Verify `http://localhost:5000/api/health` returns `"razorpayConfigured": true` and `"firebaseConfigured": true`.

### B. Install & Run the Mobile App (Root Directory)
```powershell
cd C:\Users\SOUMI\Desktop\CalifncoProject
npm install
npx expo start
```
Scan the QR code in **Expo Go** (ensure your phone and PC share the same Wi-Fi network so Razorpay checkout reaches `http://<LAN_IP>:5000`, or set `EXPO_PUBLIC_API_BASE_URL` if using a deployed backend).

### C. Install & Run the Admin Web Panel (`admin-web/`)
```powershell
cd C:\Users\SOUMI\Desktop\CalifncoProject\admin-web
npm install
```
1. Ensure `admin-web/.env` contains your public `VITE_FIREBASE_*` keys and `VITE_ADMIN_UIDS`.
2. Run locally:
   ```powershell
   npm run dev
   ```
3. Open `http://localhost:5173`.

---

## 7. Environment Variables Summary

| Location | File | Variables | Contains Secrets? |
| :--- | :--- | :--- | :--- |
| Root (Expo) | `.env.example` | `EXPO_PUBLIC_API_BASE_URL` | No (public URL only) |
| `backend/` | `backend/.env.example` | `PORT`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `FIREBASE_SERVICE_ACCOUNT_PATH`, `FIREBASE_PROJECT_ID` | **Yes** (`backend/.env` & `serviceAccountKey.json` are git-ignored) |
| `admin-web/` | `admin-web/.env.example` | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_ADMIN_UIDS` | No (`VITE_*` values are bundled into browser JS; rules enforce security) |
| `automation/` | `automation/.env.example` | `GOOGLE_SHEET_ID`, `AI_PROVIDER`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`, `IG_USER_ID`, `META_ACCESS_TOKEN`, `META_GRAPH_VERSION` | **Yes** (`automation/.env` is git-ignored) |

---

## 8. Deployment Guides (Vercel & Backend)

### A. Deploying `admin-web/` to Vercel (Free Hobby Plan)
1. Push the repository to GitHub (verify `git status` contains zero `.env` or `serviceAccountKey.json` files).
2. In [Vercel](https://vercel.com/), click **Add New → Project** and import your repository.
3. Configure:
   - **Root Directory:** `admin-web`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build` (configured in `admin-web/vercel.json`)
   - **Output Directory:** `dist`
4. Add all 7 `VITE_*` variables from `admin-web/.env.example` under **Environment Variables**.
5. Click **Deploy**.
6. **Required Firebase Step:** Copy your live Vercel domain (e.g., `califnco-admin.vercel.app`) and add it under **Firebase Console → Authentication → Settings → Authorized domains**.

### B. Deploying `backend/` for Mobile Access Outside Local Wi-Fi (Free-Tier Node Hosting)
Currently, `backend/` runs locally (`localhost:5000`). To test Razorpay payments on cellular data or outside your home Wi-Fi:
1. Deploy the `backend/` subdirectory to a free-tier Node.js host (e.g., Render Free Web Service or Railway/Fly.io — note free tiers may have ~30–50s cold-start delays).
2. Set start command to `node server.js` (Root Directory: `backend`).
3. Set environment variables on the host:
   - `RAZORPAY_KEY_ID` (`rzp_test_...`)
   - `RAZORPAY_KEY_SECRET`
   - `FIREBASE_PROJECT_ID=califnco-ca9a4`
   - `FIREBASE_SERVICE_ACCOUNT_JSON` (paste the single-line JSON contents of your Firebase service account key — already supported by `backend/src/config/env.js`)
4. Verify `https://<your-backend-host>/api/health` returns `200 OK` with `"razorpayConfigured": true` and `"firebaseConfigured": true`.
5. Set `EXPO_PUBLIC_API_BASE_URL=https://<your-backend-host>` when starting Expo (`npx expo start`).

---

## 9. Running Automated Tests & Checks

```powershell
# 1. Backend payment & security unit tests (7 tests)
cd C:\Users\SOUMI\Desktop\CalifncoProject\backend
npm test

# 2. Admin Web unit tests (4 tests) & production build
cd C:\Users\SOUMI\Desktop\CalifncoProject\admin-web
npm test
npm run build

# 3. Mobile Expo health & iOS/Android bundle verification
cd C:\Users\SOUMI\Desktop\CalifncoProject
npx expo-doctor
npx expo export --platform ios
npx expo export --platform android

# 4. Automation CSV & n8n workflow validation (2 tests)
node --test automation/tests/workflow_validation.test.js
```
