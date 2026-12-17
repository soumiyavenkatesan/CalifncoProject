import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);

  // Reset cart whenever the signed-in user changes or logs out.
  useEffect(() => {
    setItems([]);
  }, [user?.uid]);

  const addToCart = ({
    product,
    unitPrice,
    minOrderQty = 1,
    quantityToAdd,
    isWholesale = false,
  }) => {
    const stock = Number(product.stockQuantity) || 0;
    const effectiveMin = Math.max(1, Number(minOrderQty) || 1);

    if (stock <= 0) {
      Alert.alert('Out of Stock', `${product.productName} is currently out of stock.`);
      return false;
    }

    if (isWholesale && stock < effectiveMin) {
      Alert.alert(
        'Insufficient Stock for MOQ',
        `Minimum order quantity is ${effectiveMin} units, but only ${stock} left in stock.`
      );
      return false;
    }

    const desiredAdd = Math.max(1, Number(quantityToAdd) || effectiveMin);

    setItems((prev) => {
      const existing = prev.find((entry) => entry.productId === product.productId);

      if (existing) {
        const nextQty = Math.min(stock, existing.quantity + desiredAdd);
        if (nextQty === existing.quantity) {
          Alert.alert(
            'Stock Limit Reached',
            `Only ${stock} units available in stock.`
          );
          return prev;
        }
        return prev.map((entry) =>
          entry.productId === product.productId
            ? { ...entry, quantity: nextQty, unitPrice }
            : entry
        );
      }

      const initialQty = Math.min(stock, Math.max(effectiveMin, desiredAdd));
      return [
        ...prev,
        {
          productId: product.productId,
          product,
          unitPrice: Number(unitPrice),
          retailPrice: Number(product.retailPrice),
          minOrderQty: effectiveMin,
          quantity: initialQty,
          isWholesale,
        },
      ];
    });

    return true;
  };

  const incrementQuantity = (productId, step = 1) => {
    setItems((prev) =>
      prev.map((entry) => {
        if (entry.productId !== productId) {
          return entry;
        }
        const stock = Number(entry.product.stockQuantity) || 0;
        const nextQty = Math.min(stock, entry.quantity + step);
        if (nextQty === entry.quantity) {
          Alert.alert('Stock Limit', `Maximum available stock is ${stock} units.`);
          return entry;
        }
        return { ...entry, quantity: nextQty };
      })
    );
  };

  const decrementQuantity = (productId, step = 1) => {
    setItems((prev) =>
      prev
        .map((entry) => {
          if (entry.productId !== productId) {
            return entry;
          }
          const nextQty = entry.quantity - step;
          if (entry.isWholesale && nextQty < entry.minOrderQty) {
            // Keep at minimum order quantity unless explicitly removed via Remove button.
            return { ...entry, quantity: entry.minOrderQty };
          }
          if (nextQty <= 0) {
            return null;
          }
          return { ...entry, quantity: nextQty };
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (productId) => {
    setItems((prev) => prev.filter((entry) => entry.productId !== productId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const summary = useMemo(() => {
    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );
    const retailSubtotal = items.reduce(
      (sum, item) => sum + item.retailPrice * item.quantity,
      0
    );
    return { totalItems, subtotal, retailSubtotal };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems: summary.totalItems,
        subtotal: summary.subtotal,
        retailSubtotal: summary.retailSubtotal,
        addToCart,
        incrementQuantity,
        decrementQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used inside a CartProvider.');
  }
  return context;
}
