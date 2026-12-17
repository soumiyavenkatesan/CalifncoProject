import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';

import { COLORS } from '../constants/colors';
import { PAYMENT_STATUS } from '../constants/orders';
import { SPACING } from '../constants/theme';
import {
  fetchOrderById,
  recordPaymentAttempt,
  verifyPayment,
} from '../services/paymentService';
import { formatCurrency } from '../utils/formatters';

function buildRazorpayHtml({ paymentOrder, order }) {
  const options = {
    key: paymentOrder.keyId,
    amount: paymentOrder.amount,
    currency: paymentOrder.currency || 'INR',
    name: 'Califnco Water Purifiers',
    description: `Order ${order.orderId}`,
    order_id: paymentOrder.razorpayOrderId,
    prefill: paymentOrder.prefill || {},
    notes: {
      califncoOrderId: order.orderId,
    },
    theme: {
      color: '#0284C7',
    },
  };

  const serializedOptions = JSON.stringify(options);

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>Califnco Secure Test Checkout</title>
    <style>
      body {
        margin: 0;
        padding: 24px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: #F8FCFF;
        color: #0F172A;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 85vh;
        text-align: center;
      }
      .card {
        background: #FFFFFF;
        border: 1px solid #E2E8F0;
        border-radius: 16px;
        padding: 24px;
        max-width: 340px;
        width: 100%;
        box-shadow: 0 4px 12px rgba(10, 37, 64, 0.08);
      }
      .title {
        font-size: 18px;
        font-weight: 800;
        color: #0A2540;
        margin-bottom: 6px;
      }
      .sub {
        font-size: 13px;
        color: #475569;
        margin-bottom: 18px;
      }
      .btn {
        background: #0284C7;
        color: #FFFFFF;
        border: none;
        border-radius: 10px;
        padding: 12px 18px;
        font-size: 15px;
        font-weight: 700;
        width: 100%;
      }
    </style>
    <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  </head>
  <body>
    <div class="card">
      <div class="title">Califnco Test Payment</div>
      <div class="sub">Opening Razorpay Test Mode Checkout...</div>
      <button id="reopenBtn" class="btn" type="button" onclick="openCheckout()">Open Razorpay Checkout</button>
    </div>
    <script>
      function postMsg(type, payload) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, payload: payload || {} }));
        }
      }

      function openCheckout() {
        if (typeof Razorpay === 'undefined') {
          postMsg('SCRIPT_ERROR', { message: 'Failed to load Razorpay Checkout script. Check internet connection.' });
          return;
        }
        var cfg = ${serializedOptions};
        cfg.handler = function(response) {
          postMsg('PAYMENT_SUCCESS', response);
        };
        cfg.modal = {
          ondismiss: function() {
            postMsg('PAYMENT_CANCELLED', { message: 'Payment was cancelled by user.' });
          }
        };
        var rzp = new Razorpay(cfg);
        rzp.on('payment.failed', function(response) {
          postMsg('PAYMENT_FAILED', response && response.error ? response.error : { description: 'Payment failed.' });
        });
        rzp.open();
      }

      window.onload = function() {
        setTimeout(openCheckout, 250);
      };
    </script>
  </body>
</html>`;
}

export default function RazorpayCheckoutScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { order, paymentOrder } = route.params;

  const [verifying, setVerifying] = useState(false);
  const [webLoading, setWebLoading] = useState(true);
  const handledRef = useRef(false);

  const checkoutHtml = useMemo(
    () => buildRazorpayHtml({ paymentOrder, order }),
    [paymentOrder, order]
  );

  const finishWithFailureOrCancel = async (outcome, reason, razorpayPaymentId) => {
    try {
      await recordPaymentAttempt({
        orderId: order.orderId,
        razorpayOrderId: paymentOrder.razorpayOrderId,
        outcome,
        reason,
        razorpayPaymentId,
      });
    } catch (_err) {
      // Even if recording fails offline, never mark order paid; proceed to result screen.
    }

    const latestOrder =
      (await fetchOrderById(order.orderId).catch(() => null)) || {
        ...order,
        paymentStatus: outcome,
        paymentFailureReason: reason,
        razorpayOrderId: paymentOrder.razorpayOrderId,
      };

    navigation.replace('PaymentResult', {
      outcome,
      reason,
      order: latestOrder,
    });
  };

  const handleManualCancel = () => {
    if (handledRef.current || verifying) {
      return;
    }
    handledRef.current = true;
    finishWithFailureOrCancel(
      PAYMENT_STATUS.CANCELLED,
      'Payment was cancelled before completion.'
    );
  };

  const handleWebViewMessage = async (event) => {
    if (handledRef.current) {
      return;
    }

    let message;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch (_err) {
      return;
    }

    const { type, payload } = message || {};

    if (type === 'PAYMENT_SUCCESS') {
      handledRef.current = true;
      setVerifying(true);
      try {
        const verification = await verifyPayment({
          orderId: order.orderId,
          razorpayOrderId: payload.razorpay_order_id,
          razorpayPaymentId: payload.razorpay_payment_id,
          razorpaySignature: payload.razorpay_signature,
        });

        const latestOrder =
          (await fetchOrderById(order.orderId).catch(() => null)) || {
            ...order,
            paymentStatus: PAYMENT_STATUS.PAID,
            razorpayOrderId: verification.razorpayOrderId,
            razorpayPaymentId: verification.razorpayPaymentId,
            paymentMethod: verification.paymentMethod,
            amountPaid: verification.amountPaid,
            currency: verification.currency,
          };

        navigation.replace('PaymentResult', {
          outcome: PAYMENT_STATUS.PAID,
          order: latestOrder,
        });
      } catch (error) {
        const reason =
          error?.message || 'Server-side payment verification failed.';
        await finishWithFailureOrCancel(
          PAYMENT_STATUS.FAILED,
          reason,
          payload?.razorpay_payment_id
        );
      }
      return;
    }

    if (type === 'PAYMENT_FAILED') {
      handledRef.current = true;
      const reason =
        payload?.description ||
        payload?.reason ||
        'Test payment failed in Razorpay.';
      const failedPaymentId = payload?.metadata?.payment_id || '';
      await finishWithFailureOrCancel(
        PAYMENT_STATUS.FAILED,
        reason,
        failedPaymentId
      );
      return;
    }

    if (type === 'PAYMENT_CANCELLED') {
      handledRef.current = true;
      await finishWithFailureOrCancel(
        PAYMENT_STATUS.CANCELLED,
        payload?.message || 'Payment cancelled by user.'
      );
      return;
    }

    if (type === 'SCRIPT_ERROR') {
      handledRef.current = true;
      await finishWithFailureOrCancel(
        PAYMENT_STATUS.FAILED,
        payload?.message || 'Could not load Razorpay Checkout.'
      );
    }
  };

  return (
    <View style={styles.screen}>
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, SPACING.sm) + 6 },
        ]}
      >
        <TouchableOpacity
          onPress={handleManualCancel}
          disabled={verifying}
          style={styles.cancelBtn}
        >
          <Ionicons name="close" size={22} color={COLORS.white} />
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>

        <View style={styles.titleCenter}>
          <Text style={styles.topBarTitle}>Razorpay Test Mode</Text>
          <Text style={styles.topBarSub}>
            {order.orderId} • {formatCurrency(paymentOrder.amountInRupees)}
          </Text>
        </View>

        <View style={styles.rightSpacer} />
      </View>

      <View style={styles.webviewContainer}>
        <WebView
          source={{
            html: checkoutHtml,
            baseUrl: 'https://checkout.razorpay.com',
          }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          mixedContentMode="compatibility"
          onLoadEnd={() => setWebLoading(false)}
          onMessage={handleWebViewMessage}
          onError={() => {
            if (!handledRef.current) {
              handledRef.current = true;
              finishWithFailureOrCancel(
                PAYMENT_STATUS.FAILED,
                'WebView could not reach Razorpay Checkout.'
              );
            }
          }}
        />

        {(webLoading || verifying) ? (
          <View style={styles.overlay}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.overlayTitle}>
              {verifying
                ? 'Verifying Payment on Server...'
                : 'Loading Razorpay Test Checkout...'}
            </Text>
            <Text style={styles.overlaySub}>
              {verifying
                ? 'Checking HMAC-SHA256 signature and amount in Firestore.'
                : 'Please wait a moment.'}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm + 4,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    minWidth: 74,
  },
  cancelText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '700',
  },
  titleCenter: {
    flex: 1,
    alignItems: 'center',
  },
  topBarTitle: {
    color: COLORS.white,
    fontSize: 15.5,
    fontWeight: '800',
  },
  topBarSub: {
    color: COLORS.primaryLight,
    fontSize: 11.5,
    fontWeight: '600',
  },
  rightSpacer: {
    minWidth: 74,
  },
  webviewContainer: {
    flex: 1,
    position: 'relative',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(248, 252, 255, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  overlayTitle: {
    marginTop: 14,
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.primaryDark,
    textAlign: 'center',
  },
  overlaySub: {
    marginTop: 6,
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});
