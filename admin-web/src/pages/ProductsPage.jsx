import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import {
  fetchProductsAndDealerPricing,
  saveProductWithDealerPricing,
  toggleProductActiveStatus,
  updateProductStockQuantity,
} from '../services/adminApi';
import { formatCurrency } from '../utils/formatters';
import { validateProductForm } from '../utils/validators';

const FALLBACK_CATEGORIES = [
  'Water Purifiers',
  'Water Dispensers',
  'Water Pumps',
  'Water Filters',
  'Spare Parts and Accessories',
];

const EMPTY_FORM = {
  productId: '',
  productName: '',
  category: 'Water Purifiers',
  brand: 'Califnco',
  retailPrice: '',
  wholesalePrice: '',
  minOrderQty: '2',
  stockQuantity: '20',
  imageUrl: '',
  description: '',
  capacitySpec: '',
  warrantySpec: '1 Year',
  isActive: true,
};

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pricingMap, setPricingMap] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [formValues, setFormValues] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await fetchProductsAndDealerPricing();
      setCategories(res.categories);
      setProducts(res.products);
      setPricingMap(res.pricingMap);
    } catch (error) {
      setErrorMessage(error?.message || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const categoryOptions = useMemo(() => {
    if (categories.length > 0) {
      return categories.map((c) => c.name).filter(Boolean);
    }
    return FALLBACK_CATEGORIES;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      const matchesCat =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesQuery =
        !q ||
        String(item.productName || '').toLowerCase().includes(q) ||
        String(item.brand || '').toLowerCase().includes(q) ||
        String(item.productId || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  const openAddModal = () => {
    setEditingProductId(null);
    setFormValues({
      ...EMPTY_FORM,
      category: categoryOptions[0] || 'Water Purifiers',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    const id = product.productId || product.id;
    const dp = pricingMap[id];
    setEditingProductId(id);
    setFormValues({
      productId: id,
      productName: product.productName || '',
      category: product.category || categoryOptions[0] || 'Water Purifiers',
      brand: product.brand || 'Califnco',
      retailPrice: String(product.retailPrice ?? ''),
      wholesalePrice: String(dp?.wholesalePrice ?? ''),
      minOrderQty: String(dp?.minOrderQty ?? 1),
      stockQuantity: String(product.stockQuantity ?? 0),
      imageUrl: product.imageUrl || '',
      description: product.description || '',
      capacitySpec: product.specifications?.capacity || '',
      warrantySpec: product.specifications?.warranty || '',
      isActive: Boolean(product.isActive),
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errors = validateProductForm(formValues, products, editingProductId);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    setSaving(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const existingProduct = editingProductId
        ? products.find((p) => (p.productId || p.id) === editingProductId)
        : null;

      const mergedSpecs = {
        ...(existingProduct?.specifications || {}),
        ...(formValues.capacitySpec.trim()
          ? { capacity: formValues.capacitySpec.trim() }
          : {}),
        ...(formValues.warrantySpec.trim()
          ? { warranty: formValues.warrantySpec.trim() }
          : {}),
      };

      await saveProductWithDealerPricing({
        productId: editingProductId || formValues.productId,
        productName: formValues.productName,
        category: formValues.category,
        brand: formValues.brand,
        description: formValues.description,
        retailPrice: Number(formValues.retailPrice),
        wholesalePrice: Number(formValues.wholesalePrice),
        minOrderQty: Number(formValues.minOrderQty),
        stockQuantity: Number(formValues.stockQuantity),
        imageUrl: formValues.imageUrl,
        specifications: mergedSpecs,
        isActive: formValues.isActive,
        isNew: !editingProductId,
      });

      setModalOpen(false);
      setSuccessMessage(
        editingProductId
          ? `Updated "${formValues.productName.trim()}" and dealer pricing.`
          : `Added "${formValues.productName.trim()}" to products and dealerPricing.`
      );
      await loadCatalog();
    } catch (error) {
      setErrorMessage(error?.message || 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (product) => {
    const id = product.productId || product.id;
    const nextActive = !product.isActive;
    try {
      await toggleProductActiveStatus(id, nextActive);
      setProducts((prev) =>
        prev.map((p) =>
          (p.productId || p.id) === id ? { ...p, isActive: nextActive } : p
        )
      );
      setSuccessMessage(
        `"${product.productName}" is now ${nextActive ? 'Active' : 'Hidden'}.`
      );
    } catch (error) {
      setErrorMessage(error?.message || 'Failed to update active status.');
    }
  };

  const handleQuickStockChange = async (product, delta) => {
    const id = product.productId || product.id;
    const nextStock = Math.max(0, (Number(product.stockQuantity) || 0) + delta);
    try {
      await updateProductStockQuantity(id, nextStock);
      setProducts((prev) =>
        prev.map((p) =>
          (p.productId || p.id) === id ? { ...p, stockQuantity: nextStock } : p
        )
      );
    } catch (error) {
      setErrorMessage(error?.message || 'Failed to update stock.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Product Catalog Management</h2>
          <p className="page-subtitle">
            Manage retail catalog (`products`) and wholesale dealer tiers
            (`dealerPricing`).
          </p>
        </div>

        <div className="action-row">
          <button
            type="button"
            onClick={loadCatalog}
            className="btn btn-secondary"
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="btn btn-primary"
          >
            <Plus size={16} />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {errorMessage ? (
        <div className="alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div className="alert-success" role="status">
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <div className="panel-card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search by product name, brand, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#64748B' }}>
            Showing {filteredProducts.length} of {products.length} products
          </span>
        </div>

        <div className="filter-pills">
          {['All', ...categoryOptions].map((catName) => (
            <button
              key={catName}
              type="button"
              onClick={() => setSelectedCategory(catName)}
              className={`filter-pill ${
                selectedCategory === catName ? 'active' : ''
              }`}
            >
              {catName}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="loading-box">
            <Loader2 size={28} className="spin" color="#0284C7" />
            <span>Loading products & dealer pricing...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="empty-state">
            No products matched your search or category filter.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Retail Price</th>
                  <th>Wholesale / MOQ</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product) => {
                  const id = product.productId || product.id;
                  const dp = pricingMap[id];
                  return (
                    <tr key={id}>
                      <td>
                        <div className="product-cell">
                          <img
                            src={product.imageUrl}
                            alt={product.productName}
                            className="product-thumb"
                          />
                          <div>
                            <strong>{product.productName}</strong>
                            <span className="sub-line">
                              {product.brand} • {id}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>{product.category}</td>
                      <td style={{ fontWeight: 700 }}>
                        {formatCurrency(product.retailPrice)}
                      </td>
                      <td>
                        {dp ? (
                          <div>
                            <strong style={{ color: '#065F46' }}>
                              {formatCurrency(dp.wholesalePrice)}
                            </strong>
                            <span className="sub-line">
                              MOQ: {dp.minOrderQty || 1} units
                            </span>
                          </div>
                        ) : (
                          <span className="sub-line">Not set</span>
                        )}
                      </td>
                      <td>
                        <div className="action-row" style={{ flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleQuickStockChange(product, -1)}
                          >
                            -
                          </button>
                          <strong style={{ minWidth: 24, textAlign: 'center' }}>
                            {product.stockQuantity ?? 0}
                          </strong>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleQuickStockChange(product, 1)}
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td>
                        <StatusBadge
                          status={product.isActive ? 'approved' : 'cancelled'}
                        />
                        <span className="sub-line">
                          {product.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td>
                        <div className="action-row">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEditModal(product)}
                          >
                            <Edit3 size={14} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{
                              background: product.isActive ? '#FEF3C7' : '#ECFDF5',
                              color: product.isActive ? '#B45309' : '#065F46',
                            }}
                            onClick={() => handleToggleActive(product)}
                          >
                            {product.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">
                {editingProductId ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Product Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={formValues.productName}
                  onChange={(e) =>
                    setFormValues((v) => ({ ...v, productName: e.target.value }))
                  }
                  placeholder="e.g., Califnco AquaPure Pro 8-Stage"
                />
                {formErrors.productName ? (
                  <span className="field-error">{formErrors.productName}</span>
                ) : null}
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Category *</label>
                  <select
                    className="select-input"
                    style={{ width: '100%' }}
                    value={formValues.category}
                    onChange={(e) =>
                      setFormValues((v) => ({ ...v, category: e.target.value }))
                    }
                  >
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {formErrors.category ? (
                    <span className="field-error">{formErrors.category}</span>
                  ) : null}
                </div>

                <div className="form-group">
                  <label className="form-label">Brand *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formValues.brand}
                    onChange={(e) =>
                      setFormValues((v) => ({ ...v, brand: e.target.value }))
                    }
                  />
                  {formErrors.brand ? (
                    <span className="field-error">{formErrors.brand}</span>
                  ) : null}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Retail Price (₹) *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formValues.retailPrice}
                    onChange={(e) =>
                      setFormValues((v) => ({ ...v, retailPrice: e.target.value }))
                    }
                  />
                  {formErrors.retailPrice ? (
                    <span className="field-error">{formErrors.retailPrice}</span>
                  ) : null}
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Wholesale Price (₹) (dealerPricing) *
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={formValues.wholesalePrice}
                    onChange={(e) =>
                      setFormValues((v) => ({
                        ...v,
                        wholesalePrice: e.target.value,
                      }))
                    }
                  />
                  {formErrors.wholesalePrice ? (
                    <span className="field-error">
                      {formErrors.wholesalePrice}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Stock Quantity *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formValues.stockQuantity}
                    onChange={(e) =>
                      setFormValues((v) => ({
                        ...v,
                        stockQuantity: e.target.value,
                      }))
                    }
                  />
                  {formErrors.stockQuantity ? (
                    <span className="field-error">
                      {formErrors.stockQuantity}
                    </span>
                  ) : null}
                </div>

                <div className="form-group">
                  <label className="form-label">Dealer Minimum Qty (MOQ) *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formValues.minOrderQty}
                    onChange={(e) =>
                      setFormValues((v) => ({ ...v, minOrderQty: e.target.value }))
                    }
                  />
                  {formErrors.minOrderQty ? (
                    <span className="field-error">{formErrors.minOrderQty}</span>
                  ) : null}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Product Image URL (HTTPS) *</label>
                <input
                  type="url"
                  className="form-input"
                  value={formValues.imageUrl}
                  onChange={(e) =>
                    setFormValues((v) => ({ ...v, imageUrl: e.target.value }))
                  }
                  placeholder="https://..."
                />
                {formErrors.imageUrl ? (
                  <span className="field-error">{formErrors.imageUrl}</span>
                ) : null}
              </div>

              <div className="form-group">
                <label className="form-label">Description *</label>
                <textarea
                  rows={3}
                  className="form-input"
                  value={formValues.description}
                  onChange={(e) =>
                    setFormValues((v) => ({ ...v, description: e.target.value }))
                  }
                />
                {formErrors.description ? (
                  <span className="field-error">{formErrors.description}</span>
                ) : null}
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Capacity / Size Spec</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formValues.capacitySpec}
                    onChange={(e) =>
                      setFormValues((v) => ({ ...v, capacitySpec: e.target.value }))
                    }
                    placeholder="e.g., 10 Litres"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Warranty Spec</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formValues.warrantySpec}
                    onChange={(e) =>
                      setFormValues((v) => ({ ...v, warrantySpec: e.target.value }))
                    }
                    placeholder="e.g., 1 Year Comprehensive"
                  />
                </div>
              </div>

              <div
                className="form-group"
                style={{ display: 'flex', alignItems: 'center', gap: 10 }}
              >
                <input
                  id="prod-active"
                  type="checkbox"
                  checked={formValues.isActive}
                  onChange={(e) =>
                    setFormValues((v) => ({ ...v, isActive: e.target.checked }))
                  }
                />
                <label htmlFor="prod-active" style={{ fontSize: 13.5, fontWeight: 700 }}>
                  Active (visible to Customers & Approved Dealers)
                </label>
              </div>

              <div className="action-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader2 size={16} className="spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>
                      {editingProductId ? 'Save Changes' : 'Create Product'}
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
