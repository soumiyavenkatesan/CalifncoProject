export function validateProductForm(values, existingProducts = [], editingProductId = null) {
  const errors = {};
  const name = String(values.productName || '').trim();
  const brand = String(values.brand || '').trim();
  const category = String(values.category || '').trim();
  const description = String(values.description || '').trim();
  const imageUrl = String(values.imageUrl || '').trim();
  const retailPrice = Number(values.retailPrice);
  const wholesalePrice = Number(values.wholesalePrice);
  const minOrderQty = Number(values.minOrderQty);
  const stockQuantity = Number(values.stockQuantity);

  if (name.length < 2) {
    errors.productName = 'Product name must be at least 2 characters.';
  } else {
    const normalized = name.toLowerCase();
    const duplicate = existingProducts.find(
      (p) =>
        (p.productId || p.id) !== editingProductId &&
        String(p.productName || '').trim().toLowerCase() === normalized
    );
    if (duplicate) {
      errors.productName = `A product named "${duplicate.productName}" already exists.`;
    }
  }

  if (brand.length < 2) {
    errors.brand = 'Brand is required.';
  }
  if (!category) {
    errors.category = 'Category is required.';
  }
  if (description.length < 8) {
    errors.description = 'Description must be at least 8 characters.';
  }
  if (!/^https?:\/\/.+/i.test(imageUrl)) {
    errors.imageUrl = 'Please enter a valid http(s) image URL.';
  }
  if (!Number.isFinite(retailPrice) || retailPrice <= 0) {
    errors.retailPrice = 'Retail price must be greater than 0.';
  }
  if (!Number.isFinite(wholesalePrice) || wholesalePrice <= 0) {
    errors.wholesalePrice = 'Wholesale price must be greater than 0.';
  } else if (Number.isFinite(retailPrice) && wholesalePrice > retailPrice) {
    errors.wholesalePrice = 'Wholesale price cannot exceed retail price.';
  }
  if (!Number.isInteger(minOrderQty) || minOrderQty < 1) {
    errors.minOrderQty = 'MOQ must be at least 1.';
  }
  if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
    errors.stockQuantity = 'Stock quantity must be 0 or greater.';
  }

  return errors;
}

export function buildCustomProductId(productName) {
  const slug = String(productName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const rand = Math.random().toString(36).slice(2, 6);
  return `calif-${slug || 'item'}-${rand}`;
}
