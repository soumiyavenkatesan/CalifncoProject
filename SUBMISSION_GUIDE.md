# Califnco – Final Assessment & Submission Guide

This guide provides the **3-minute demonstration video script**, **end-to-end testing checklist**, **deployment checklist**, and **final repository submission checklist** for the Califnco Water Purifier E-Commerce Application.

---

## 1. Three-Minute Technical Assessment Demo Video Script

> **Tip before recording:** Keep your Expo Go phone screen mirror (or side-by-side recording), the Admin Web Panel (`localhost:5173` or live Vercel URL), Firebase Console (`Firestore Data`), and terminal running `backend/npm start` ready.

### `0:00 – 0:25` | Introduction & Architecture Overview
- **Show:** `README.md` architecture diagram or folder tree (`src/`, `admin-web/`, `backend/`, `firestore.rules`).
- **Say:**
  > "Hello, I am presenting **Califnco**, a full-stack Water Purifier E-Commerce and Service Booking platform built with React Native Expo, JavaScript, Firebase Authentication, Cloud Firestore, a Node.js/Express Razorpay backend, and a React + Vite Admin Web Panel. It supports three roles—Customer, Dealer, and Admin—with strict server-side security rules."

### `0:25 – 1:05` | Customer Flow: Catalog, Cart, Checkout & Razorpay Test Payment
- **Show:** Customer logged into the Expo Go app → category filter → search → Product Details → Add to Cart → Cart → Checkout → **Pay Now** → Razorpay Test Checkout (**Success**) → **Payment Verified & Successful!** screen → briefly show the new document in Firestore `orders`.
- **Say:**
  > "On the Customer dashboard, users browse 52 Califnco products across 5 categories, add items to the cart, and check out. Prices are never trusted from the client: `placeOrder()` verifies live catalog prices in a Firestore transaction, and `Pay Now` calls our Express backend to create a Razorpay Test Order, verify the HMAC-SHA256 signature on the server, and update `paymentStatus` to `paid` via `firebase-admin`."

### `1:05 – 1:35` | Dealer Approval & Separate Wholesale Pricing
- **Show:** Pending Dealer screen ("Dealer Approval Pending") → switch to Admin Web Panel (`Dealers` tab) → click **Approve** → refresh Dealer app → show Wholesale price & Minimum Order Quantity (`MOQ`) unlocked.
- **Say:**
  > "Wholesale prices are isolated in a separate `dealerPricing` Firestore collection. Pending dealers are blocked by Firestore security rules until an Admin approves them. Once approved, the dealer sees wholesale pricing and MOQ bulk ordering."

### `1:35 – 2:10` | Customer Service Booking
- **Show:** Customer dashboard → **Book Service** → show auto-filled Name/Phone, past-date validation, select service type + date + slot → **Submit Booking** → **My Services**.
- **Say:**
  > "Customers can also book purifier installation, maintenance, repair, or filter replacement in `serviceBookings`. Past dates are blocked, and customers can only view their own bookings."

### `2:10 – 2:50` | Admin Web Panel (`admin-web/`) & Security Controls
- **Show:** Admin Web Panel **Overview** (6 live KPIs including Verified Paid Revenue), **Orders** (open an order, point out read-only payment fields, update `orderStatus` to `Shipped`), and **Services** (update status + add internal technician note).
- **Say:**
  > "In the responsive Admin Web Panel, Admin authorization is verified against Firestore rules rather than a client-side role field. The Admin can track 6 live KPIs, manage products and dealer pricing, approve dealers, update order fulfilment while payment verification fields stay strictly read-only, and manage service requests."

### `2:50 – 3:00` | Closing & Future Roadmap
- **Show:** Terminal showing passing backend & admin-web tests (`7/7` and `4/4`).
- **Say:**
  > "All automated tests and production builds pass. As next enhancements, I have prepared the n8n workflow scaffold for daily Instagram automation and planned push notifications. Thank you!"

---

## 2. Final End-to-End Testing Checklist

Mark each item **only** after verifying it yourself:

### Mobile App (Expo Go) + Local/Cloud Backend
- [ ] **Customer Registration & Login:** Register a new Customer, verify `users/{uid}` document (`role: "customer"`), log out, and sign back in.
- [ ] **Dealer Registration & Admin Approval:** Register a new Dealer (`dealerStatus: "pending"`), confirm wholesale catalog & bulk orders are blocked, approve in Admin, then verify wholesale prices + MOQ appear.
- [ ] **Product Browsing & Cart:** Browse all 5 categories, search products, open details, add/remove items, adjust `+`/`-`, and verify cart subtotal.
- [ ] **Checkout & Order Creation:** Validate empty address errors, submit valid address, confirm cart clears only after Firestore order creation (`paymentStatus: "pending"`).
- [ ] **Razorpay Test Payment (Customer & Approved Dealer):**
  - [ ] Successful test payment (`paymentStatus: "paid"`, `razorpayPaymentId` populated).
  - [ ] Failed test payment (`paymentStatus: "failed"`, retry works).
  - [ ] Cancelled payment (`paymentStatus: "cancelled"`, retry works).
  - [ ] Duplicate verification callback handled idempotently without double-charging.
- [ ] **Admin Order Management:** Update fulfilment status (`Pending` → `Confirmed` → `Shipped`), confirm Customer/Dealer Order History reflects it, and confirm payment fields remain read-only.
- [ ] **Service Booking & Admin Service Management:** Book a service (confirm past dates are blocked), view in **My Services**, update status + internal note as Admin, and verify Customer cannot modify status or view another customer's booking.

### Admin Web Panel (`admin-web/`)
- [ ] **Admin Login & Logout:** Sign in with authorized Admin (`VOvH4mVRHsQbZZg9AqV9UCmf97y2`), refresh page to confirm session, and test Sign Out.
- [ ] **Unauthorized User Rejection:** Attempt login with Customer/Dealer credentials and confirm automatic rejection & sign-out.
- [ ] **Dashboard Analytics:** Verify all 6 KPIs (`Total Orders`, `Total Customers`, `Total Dealers`, `Verified Paid Revenue`, `Pending Orders`, `Pending Service Bookings`).
- [ ] **Products, Dealers, Orders, Services CRUD:** Verify search/filters, Add/Edit product + `dealerPricing`, Dealer Approve/Reject, Order fulfilment update, and Service status/note update.
- [ ] **Direct URL Refresh & Mobile Browser Responsiveness:** Refresh sub-routes on Vercel (confirm no 404) and test the collapsible mobile drawer menu.

### Optional / Not Currently Active Modules (Document Honestly)
- [ ] **Instagram Daily Automated Publishing (`automation/`):** *Currently paused by project scope* — complete only if you connect Google Sheets OAuth, Cloudinary, Gemini/Groq, and Meta Graph API credentials in `automation/.env` and publish a verified test post.
- [ ] **Push Notifications:** *Not implemented in this submission* (future enhancement via `expo-notifications`).

---

## 3. Deployment Checklist

- [ ] **Firestore Rules Published:** Latest [firestore.rules](./firestore.rules) published in Firebase Console.
- [ ] **Vercel Deployment (`admin-web/`):**
  - [ ] Root Directory set to `admin-web`
  - [ ] Framework Preset set to `Vite`
  - [ ] Build Command `npm run build` / Output Directory `dist` (`admin-web/vercel.json`)
  - [ ] All 7 `VITE_*` environment variables added in Vercel
  - [ ] Live `*.vercel.app` domain added to **Firebase Console → Authentication → Settings → Authorized domains**
- [ ] **Backend Accessibility (`backend/`):**
  - [ ] Either running locally on Wi-Fi (`npm start`) for live device demo, **OR** deployed to a free-tier Node host with `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `FIREBASE_PROJECT_ID`, and `FIREBASE_SERVICE_ACCOUNT_JSON`, and `EXPO_PUBLIC_API_BASE_URL` set.

---

## 4. Final Submission Instructions (Before Pushing to GitHub)

1. **Verify Secrets Are Excluded:**
   ```powershell
   cd C:\Users\SOUMI\Desktop\CalifncoProject
   git status
   ```
   Confirm **none** of these appear in `git status`:
   - `backend/.env`
   - `backend/serviceAccountKey.json`
   - `admin-web/.env`
   - `automation/.env`
   - `automation/n8n_data/`
2. **Run All Verification Commands One Last Time:**
   - `cd backend; npm test` (`7/7` pass)
   - `cd ..\admin-web; npm test; npm run build` (`4/4` pass, build exit `0`)
   - `cd ..; npx expo-doctor` (`20/20` pass)
3. **Commit & Push Safely:**
   Stage only reviewed project files, commit with a clear message, and push to your GitHub repository.
4. **Verify GitHub Repository Online:** Double-check on GitHub in your browser that no `.env` files or service account JSONs were uploaded, and include your live Vercel Admin URL + README + demo video link in your assessment submission.
