const Razorpay = require('razorpay');
const { validateRazorpayTestConfig } = require('./env');

let razorpayInstance = null;

function getRazorpayClient() {
  if (razorpayInstance) {
    return razorpayInstance;
  }

  const { keyId, keySecret } = validateRazorpayTestConfig();
  razorpayInstance = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });

  return razorpayInstance;
}

module.exports = {
  getRazorpayClient,
};
