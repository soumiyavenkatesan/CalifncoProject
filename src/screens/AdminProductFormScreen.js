import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import FormInput from '../components/FormInput';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { CATEGORY_IMAGES } from '../data/seedCatalogData';
import { saveProductWithPricing } from '../services/catalogService';
import { getFriendlyAuthError } from '../utils/authErrors';

export default function AdminProductFormScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const {
    product = null,
    dealerPricing = null,
    categories = [],
  } = route.params || {};

  const isNew = !product;
  const categoryNames =
    categories.length > 0
      ? categories.map((c) => c.name)
      : Object.keys(CATEGORY_IMAGES);

  const [productName, setProductName] = useState(product?.productName || '');
  const [category, setCategory] = useState(
    product?.category || categoryNames[0] || 'Water Purifiers'
  );
  const [brand, setBrand] = useState(product?.brand || 'Califnco');
  const [retailPrice, setRetailPrice] = useState(
    product?.retailPrice !== undefined ? String(product.retailPrice) : ''
  );
  const [wholesalePrice, setWholesalePrice] = useState(
    dealerPricing?.wholesalePrice !== undefined
      ? String(dealerPricing.wholesalePrice)
      : ''
  );
  const [minOrderQty, setMinOrderQty] = useState(
    dealerPricing?.minOrderQty !== undefined
      ? String(dealerPricing.minOrderQty)
      : '2'
  );
  const [stockQuantity, setStockQuantity] = useState(
    product?.stockQuantity !== undefined ? String(product.stockQuantity) : '20'
  );
  const [imageUrl, setImageUrl] = useState(
    product?.imageUrl ||
      CATEGORY_IMAGES[product?.category || categoryNames[0]] ||
      CATEGORY_IMAGES['Water Purifiers']
  );
  const [description, setDescription] = useState(product?.description || '');
  const [capacitySpec, setCapacitySpec] = useState(
    product?.specifications?.capacity || ''
  );
  const [warrantySpec, setWarrantySpec] = useState(
    product?.specifications?.warranty || '1 Year'
  );
  const [isActive, setIsActive] = useState(
    product?.isActive !== undefined ? Boolean(product.isActive) : true
  );
  const [saving, setSaving] = useState(false);

  const handleSelectCategory = (catName) => {
    setCategory(catName);
    if (isNew && CATEGORY_IMAGES[catName]) {
      setImageUrl(CATEGORY_IMAGES[catName]);
    }
  };

  const handleSave = async () => {
    if (!productName.trim()) {
      Alert.alert('Validation', 'Please enter a product name.');
      return;
    }
    if (!brand.trim()) {
      Alert.alert('Validation', 'Please enter a brand name.');
      return;
    }
    const parsedRetail = Number(retailPrice);
    if (!Number.isFinite(parsedRetail) || parsedRetail <= 0) {
      Alert.alert('Validation', 'Please enter a valid positive retail price.');
      return;
    }
    const parsedWholesale = Number(wholesalePrice);
    if (!Number.isFinite(parsedWholesale) || parsedWholesale <= 0) {
      Alert.alert(
        'Validation',
        'Please enter a valid positive wholesale price for approved dealers.'
      );
      return;
    }
    const parsedStock = Number(stockQuantity);
    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      Alert.alert('Validation', 'Stock quantity must be 0 or higher.');
      return;
    }
    if (!imageUrl.trim().startsWith('http')) {
      Alert.alert('Validation', 'Please provide a valid http(s) image URL.');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Validation', 'Please enter a short product description.');
      return;
    }

    setSaving(true);
    try {
      const specs = {
        ...(product?.specifications || {}),
        ...(capacitySpec.trim() ? { capacity: capacitySpec.trim() } : {}),
        ...(warrantySpec.trim() ? { warranty: warrantySpec.trim() } : {}),
      };

      await saveProductWithPricing({
        productData: {
          productId: product?.productId || product?.id,
          productName,
          category,
          brand,
          retailPrice: parsedRetail,
          stockQuantity: parsedStock,
          imageUrl,
          description,
          specifications: specs,
          isActive,
        },
        wholesalePrice: parsedWholesale,
        minOrderQty: Number(minOrderQty) || 1,
        isNew,
      });

      Alert.alert(
        'Saved',
        isNew
          ? 'Product and dealer pricing added to Firestore.'
          : 'Product details updated in Firestore.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      Alert.alert('Save Failed', getFriendlyAuthError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, SPACING.sm) + 6 },
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.iconBtn}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>
          {isNew ? 'Add New Product' : 'Edit Product'}
        </Text>
        <View style={styles.iconPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) + 12 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <FormInput
            label="Product Name"
            value={productName}
            onChangeText={setProductName}
            placeholder="e.g., Califnco AquaPure Pro RO+UV"
            iconName="water-outline"
          />

          <Text style={styles.fieldLabel}>Category</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catRow}
          >
            {categoryNames.map((catName) => {
              const selected = category === catName;
              return (
                <TouchableOpacity
                  key={catName}
                  onPress={() => handleSelectCategory(catName)}
                  style={[
                    styles.catChip,
                    selected ? styles.catChipSelected : styles.catChipIdle,
                  ]}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      selected
                        ? styles.catChipTextSelected
                        : styles.catChipTextIdle,
                    ]}
                  >
                    {catName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <FormInput
            label="Brand"
            value={brand}
            onChangeText={setBrand}
            placeholder="Califnco"
            iconName="ribbon-outline"
          />

          <View style={styles.rowTwo}>
            <View style={styles.halfCol}>
              <FormInput
                label="Retail Price (₹)"
                value={retailPrice}
                onChangeText={setRetailPrice}
                placeholder="14990"
                keyboardType="numeric"
                iconName="pricetag-outline"
              />
            </View>
            <View style={styles.halfCol}>
              <FormInput
                label="Wholesale Price (₹)"
                value={wholesalePrice}
                onChangeText={setWholesalePrice}
                placeholder="11200"
                keyboardType="numeric"
                iconName="briefcase-outline"
              />
            </View>
          </View>

          <View style={styles.rowTwo}>
            <View style={styles.halfCol}>
              <FormInput
                label="Stock Quantity"
                value={stockQuantity}
                onChangeText={setStockQuantity}
                placeholder="25"
                keyboardType="numeric"
                iconName="cube-outline"
              />
            </View>
            <View style={styles.halfCol}>
              <FormInput
                label="Dealer Min Qty (MOQ)"
                value={minOrderQty}
                onChangeText={setMinOrderQty}
                placeholder="2"
                keyboardType="numeric"
                iconName="layers-outline"
              />
            </View>
          </View>

          <FormInput
            label="Image URL"
            value={imageUrl}
            onChangeText={setImageUrl}
            placeholder="https://..."
            autoCapitalize="none"
            iconName="image-outline"
          />

          <FormInput
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Key benefits and filtration overview..."
            iconName="document-text-outline"
          />

          <View style={styles.rowTwo}>
            <View style={styles.halfCol}>
              <FormInput
                label="Capacity / Size Spec"
                value={capacitySpec}
                onChangeText={setCapacitySpec}
                placeholder="10 Litres"
                iconName="resize-outline"
              />
            </View>
            <View style={styles.halfCol}>
              <FormInput
                label="Warranty Spec"
                value={warrantySpec}
                onChangeText={setWarrantySpec}
                placeholder="1 Year"
                iconName="shield-checkmark-outline"
              />
            </View>
          </View>

          <View style={styles.switchRow}>
            <View>
              <Text style={styles.switchTitle}>Product Active</Text>
              <Text style={styles.switchSub}>
                Inactive products are hidden from Customers & Dealers
              </Text>
            </View>
            <Switch
              value={isActive}
              onValueChange={setIsActive}
              trackColor={{ false: '#CBD5E1', true: COLORS.primary }}
            />
          </View>

          <PrimaryButton
            title={isNew ? 'Create Product' : 'Save Changes'}
            iconName="checkmark-circle-outline"
            loading={saving}
            onPress={handleSave}
          />
        </View>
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
    fontSize: 16.5,
    fontWeight: '700',
    color: COLORS.white,
  },
  scrollContent: {
    padding: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    ...SHADOWS.card,
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  catRow: {
    gap: 8,
    paddingBottom: SPACING.md,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  catChipSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  catChipIdle: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  catChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  catChipTextSelected: {
    color: COLORS.white,
  },
  catChipTextIdle: {
    color: COLORS.textSecondary,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  halfCol: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  switchSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    maxWidth: 220,
  },
});
