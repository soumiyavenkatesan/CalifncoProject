import React, { useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import FormInput from '../components/FormInput';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import { PAYMENT_STATUS } from '../constants/orders';
import { DEALER_STATUS, USER_ROLES } from '../constants/roles';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { generateOrderId, placeOrder } from '../services/orderService';
import { createPaymentOrder } from '../services/paymentService';
import { getFriendlyAuthError } from '../utils/authErrors';
import { formatCurrency } from '../utils/formatters';
import {
  validateFullName,
  validatePhone,
  validatePostalCode,
  validateRequiredText,
} from '../utils/validation';

export default function CheckoutScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user, userProfile } = useAuth();
  const { items, totalItems, subtotal, clearCart } = useCart();

  const isDealer = userProfile?.role === USER_ROLES.DEALER;
  const isApprovedDealer =
    isDealer && userProfile?.dealerStatus === DEALER_STATUS.APPROVED;

  const [recipientName, setRecipientName] = useState(
    userProfile?.fullName || ''
  );
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('');

  // Prevents duplicate order submissions on rapid double-taps or slow networks.
  const isSubmittingRef = useRef(false);
  const draftOrderIdRef = useRef(generateOrderId());

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handlePayNow = async () => {
    if (isSubmittingRef.current || submitting) {
      return;
    }

    if (items.length === 0) {
      Alert.alert('Empty Cart', 'Please add products before checking out.');
      return;
    }

    if (isDealer && !isApprovedDealer) {
      Alert.alert(
        'Dealer Not Approved',
        'Only approved dealers can place wholesale orders.'
      );
      return;
    }

    const errors = {
      recipientName: validateFullName(recipientName),
      phone: validatePhone(phone),
      street: validateRequiredText(street, 'Delivery street address', 4),
      city: validateRequiredText(city, 'City', 2),
      stateName: validateRequiredText(stateName, 'State', 2),
      postalCode: validatePostalCode(postalCode),
    };

    if (Object.values(errors).some(Boolean)) {
      setFieldErrors(errors);
      setSubmitError('Please fix the highlighted delivery address fields.');
      return;
    }

    setFieldErrors({});
    setSubmitError('');
    isSubmittingRef.current = true;
    setSubmitting(true);
    setProcessingLabel('Creating verified order in Firestore...');

    try {
      const createdOrder = await placeOrder({
        orderId: draftOrderIdRef.current,
        cartItems: items.map((entry) => ({
          productId: entry.productId,
          quantity: entry.quantity,
        })),
        deliveryAddress: {
          recipientName,
          phone,
          street,
          city,
          state: stateName,
          postalCode,
          notes,
        },
        buyerEmail: userProfile?.email || user?.email || '',
      });

      // Clear the cart ONLY after Firestore confirms order creation.
      clearCart();

      setProcessingLabel('Connecting to Razorpay Test Mode...');
      try {
        const paymentOrder = await createPaymentOrder(createdOrder.orderId);
        navigation.replace('RazorpayCheckout', {
          order: createdOrder,
          paymentOrder,
        });
      } catch (paymentInitError) {
        // Order is safely stored in Firestore; send user to Result screen with Retry option.
        navigation.replace('PaymentResult', {
          outcome: PAYMENT_STATUS.FAILED,
          reason:
            paymentInitError?.message ||
            'Could not connect to payment server. Your order is saved—tap Retry Payment once the server is running.',
          order: createdOrder,
        });
      }
    } catch (error) {
      setSubmitError(getFriendlyAuthError(error));
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
      setProcessingLabel('');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, SPACING.sm) + 6 },
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.iconBtn}
          disabled={submitting}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>
          {isDealer ? 'Dealer Bulk Checkout' : 'Customer Checkout'}
        </Text>
        <View style={styles.iconPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) + 12 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {submitError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={COLORS.error} />
            <Text style={styles.errorBannerText}>{submitError}</Text>
          </View>
        ) : null}

        {/* Delivery Contact & Address Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="location-outline" size={20} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>Delivery Details</Text>
          </View>

          <FormInput
            label={isDealer ? 'Dealer / Contact Name' : 'Full Name'}
            value={recipientName}
            onChangeText={(text) => {
              setRecipientName(text);
              clearFieldError('recipientName');
            }}
            placeholder="Recipient full name"
            iconName="person-outline"
            autoCapitalize="words"
            error={fieldErrors.recipientName}
          />

          <FormInput
            label="Phone Number"
            value={phone}
            onChangeText={(text) => {
              setPhone(text);
              clearFieldError('phone');
            }}
            placeholder="10-digit mobile number"
            iconName="call-outline"
            keyboardType="phone-pad"
            error={fieldErrors.phone}
          />

          <FormInput
            label="Street Address / House / Shop No."
            value={street}
            onChangeText={(text) => {
              setStreet(text);
              clearFieldError('street');
            }}
            placeholder="e.g., 42 Lakeview Road, Anna Nagar"
            iconName="home-outline"
            error={fieldErrors.street}
          />

          <View style={styles.rowTwo}>
            <View style={styles.halfCol}>
              <FormInput
                label="City"
                value={city}
                onChangeText={(text) => {
                  setCity(text);
                  clearFieldError('city');
                }}
                placeholder="Chennai"
                iconName="business-outline"
                error={fieldErrors.city}
              />
            </View>
            <View style={styles.halfCol}>
              <FormInput
                label="State"
                value={stateName}
                onChangeText={(text) => {
                  setStateName(text);
                  clearFieldError('stateName');
                }}
                placeholder="Tamil Nadu"
                iconName="map-outline"
                error={fieldErrors.stateName}
              />
            </View>
          </View>

          <FormInput
            label="PIN / Postal Code"
            value={postalCode}
            onChangeText={(text) => {
              setPostalCode(text);
              clearFieldError('postalCode');
            }}
            placeholder="e.g., 600040"
            iconName="pin-outline"
            keyboardType="number-pad"
            error={fieldErrors.postalCode}
          />

          <FormInput
            label="Delivery Notes (Optional)"
            value={notes}
            onChangeText={setNotes}
            placeholder="Landmark, preferred delivery hours..."
            iconName="chatbox-ellipses-outline"
            returnKeyType="done"
          />
        </View>

        {/* Order Summary Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="receipt-outline" size={20} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>
              Order Summary ({totalItems} {totalItems === 1 ? 'unit' : 'units'})
            </Text>
          </View>

          {items.map((item) => {
            const lineTotal = item.unitPrice * item.quantity;
            return (
              <View key={item.productId} style={styles.summaryItemRow}>
                <Image
                  source={{ uri: item.product.imageUrl }}
                  style={styles.itemThumb}
                  resizeMode="cover"
                />
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.product.productName}
                  </Text>
                  <Text style={styles.itemMeta}>
                    Qty: {item.quantity} × {formatCurrency(item.unitPrice)}
                    {item.isWholesale ? ' (Wholesale)' : ''}
                  </Text>
                </View>
                <Text style={styles.itemLineTotal}>
                  {formatCurrency(lineTotal)}
                </Text>
              </View>
            );
          })}

          <View style={styles.totalsBlock}>
            <View style={styles.totalLine}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalValue}>{formatCurrency(subtotal)}</Text>
            </View>
            <View style={styles.totalLine}>
              <Text style={styles.totalLabel}>Shipping & Handling</Text>
              <Text style={styles.freeTag}>FREE</Text>
            </View>
            <View style={[styles.totalLine, styles.grandTotalLine]}>
              <Text style={styles.grandTotalLabel}>Order Total</Text>
              <Text style={styles.grandTotalValue}>
                {formatCurrency(subtotal)}
              </Text>
            </View>
          </View>

          <View style={styles.paymentNoteBox}>
            <Ionicons
              name="shield-checkmark-outline"
              size={17}
              color={COLORS.primary}
            />
            <Text style={styles.paymentNoteText}>
              {processingLabel
                ? processingLabel
                : 'Payments run in Razorpay Test Mode (no real money charged) and are verified on the Califnco server.'}
            </Text>
          </View>
        </View>

        <PrimaryButton
          title={
            submitting
              ? 'Processing...'
              : `Pay Now • ${formatCurrency(subtotal)}`
          }
          iconName="card-outline"
          loading={submitting}
          disabled={submitting || items.length === 0}
          onPress={handlePayNow}
        />
      </ScrollView>
    </KeyboardAvoidingView>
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
  iconBtn: {
    padding: 6,
  },
  iconPlaceholder: {
    width: 34,
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    color: COLORS.white,
    fontSize: 16.5,
    fontWeight: '700',
  },
  scrollContent: {
    padding: SPACING.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm + 4,
    marginBottom: SPACING.md,
  },
  errorBannerText: {
    flex: 1,
    color: COLORS.error,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 8,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  halfCol: {
    flex: 1,
  },
  summaryItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  itemThumb: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primaryLight,
    marginRight: SPACING.sm + 4,
  },
  itemInfo: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  itemMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  itemLineTotal: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  totalsBlock: {
    marginTop: SPACING.sm,
  },
  totalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  totalLabel: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  freeTag: {
    fontSize: 13,
    color: '#065F46',
    fontWeight: '800',
  },
  grandTotalLine: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 4,
    paddingTop: 10,
  },
  grandTotalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  grandTotalValue: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  paymentNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm + 2,
    marginTop: SPACING.md,
    gap: 8,
  },
  paymentNoteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.primaryDark,
  },
});
