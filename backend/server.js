const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const app = require('./src/app');
const {
  loadFirebaseServiceAccount,
  validateRazorpayTestConfig,
} = require('./src/config/env');
const { initFirebaseAdmin } = require('./src/config/firebaseAdmin');

const PORT = Number(process.env.PORT) || 5000;

function checkStartupReadiness() {
  try {
    const { keyId } = validateRazorpayTestConfig();
    console.log(`[Califnco Backend] Razorpay Test Mode ready (${keyId.slice(0, 12)}...)`);
  } catch (error) {
    console.warn(`[Califnco Backend] Razorpay not configured yet: ${error.message}`);
  }

  try {
    const sa = loadFirebaseServiceAccount();
    initFirebaseAdmin();
    console.log(`[Califnco Backend] Firebase Admin ready (project: ${sa.project_id})`);
  } catch (error) {
    console.warn(`[Califnco Backend] Firebase Admin not configured yet: ${error.message}`);
  }
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Califnco Backend] Listening on http://0.0.0.0:${PORT}`);
  checkStartupReadiness();
});
