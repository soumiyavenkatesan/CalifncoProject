const admin = require('firebase-admin');
const { loadFirebaseServiceAccount } = require('./env');

let adminApp = null;

function initFirebaseAdmin() {
  if (adminApp) {
    return adminApp;
  }

  if (admin.apps.length > 0) {
    adminApp = admin.app();
    return adminApp;
  }

  const serviceAccount = loadFirebaseServiceAccount();
  adminApp = admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: serviceAccount.project_id,
  });

  return adminApp;
}

function getAdminAuth() {
  return initFirebaseAdmin().auth();
}

function getAdminDb() {
  return initFirebaseAdmin().firestore();
}

module.exports = {
  initFirebaseAdmin,
  getAdminAuth,
  getAdminDb,
  admin,
};
