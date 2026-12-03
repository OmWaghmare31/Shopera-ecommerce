import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import useLocalStorage from '../hooks/useLocalStorage';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { cartService } from '../services/accountService';
import { catalogService } from '../services/catalogService';
import { getErrorMessage } from '../services/api';
import { DELIVERY_CHARGE, FREE_DELIVERY_THRESHOLD, MAX_QTY_PER_ITEM } from '../utils/format';

/**
 * Cart state.
 * - Guests: saved in this browser (localStorage).
 * - Signed-in users: stored in MongoDB via /api/cart. The guest cart is merged
 *   into the server cart on sign-in. The server re-checks stock and quantity
 *   limits on every change and recalculates prices at checkout.
 * Components use the same API either way.
 */
const CartContext = createContext(null);

const limitFor = (stock) => Math.max(0, Math.min(stock ?? 0, MAX_QTY_PER_ITEM));

// Only the fields the cart needs are stored, never the full product object.
const toCartItem = (product, qty) => ({
  id: product.id,
  slug: product.slug,
  name: product.name,
  brand: product.brand,
  image: product.images?.[0] || product.image,
  price: product.price,
  mrp: product.mrp,
  stock: product.stock,
  maxQty: limitFor(product.stock),
  qty,
});

const fromServer = (cart) =>
  (cart?.items || []).map((i) => ({ ...toCartItem(i.product, i.quantity), available: i.available }));

export function CartProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();
  const [localItems, setLocalItems] = useLocalStorage('shopera_cart', []);
  const [serverItems, setServerItems] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [loadedFor, setLoadedFor] = useState(null); // user id whose server cart has been loaded
  const mergedFor = useRef(null);

  // On sign-in: merge the guest cart into the server cart once, then load it.
  useEffect(() => {
    if (!isAuthenticated) {
      mergedFor.current = null;
      setServerItems([]);
      setLoadedFor(null);
      return;
    }
    if (mergedFor.current === user.id) return;
    mergedFor.current = user.id;

    (async () => {
      setSyncing(true);
      let skipped = 0;
      for (const item of localItems) {
        try {
          const id = item.id || (await catalogService.getProduct(item.slug)).data.id;
          await cartService.add(id, item.qty);
        } catch {
          skipped += 1; // e.g. out of stock now, or already at the limit
        }
      }
      if (localItems.length) setLocalItems([]);
      try {
        setServerItems(fromServer(await cartService.get()));
      } catch (err) {
        toast.show(getErrorMessage(err), { type: 'error' });
      }
      if (skipped) toast.show(`${skipped} item(s) from your guest cart could not be added`, { type: 'info' });
      setSyncing(false);
      setLoadedFor(user.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id]);

  const items = isAuthenticated ? serverItems : localItems;

  const runServer = useCallback(
    async (request, successMessage) => {
      try {
        setServerItems(fromServer(await request()));
        if (successMessage) toast.show(successMessage, { action: { to: '/cart', label: 'View cart' } });
        return true;
      } catch (err) {
        toast.show(getErrorMessage(err), { type: 'error' });
        return false;
      }
    },
    [toast]
  );

  const addToCart = useCallback(
    async (product, qty = 1) => {
      if (!product || product.stock <= 0) return false;
      if (isAuthenticated) return runServer(() => cartService.add(product.id, qty), 'Added to cart');

      const existing = localItems.find((i) => i.slug === product.slug);
      const max = limitFor(product.stock);
      if (existing && existing.qty >= max) {
        toast.show(`You already have the maximum quantity (${max}) in your cart`, { type: 'info' });
        return false;
      }
      setLocalItems((prev) => {
        const found = prev.find((i) => i.slug === product.slug);
        if (found) {
          return prev.map((i) =>
            i.slug === product.slug ? { ...toCartItem(product, Math.min(i.qty + qty, max)) } : i
          );
        }
        return [...prev, toCartItem(product, Math.min(qty, max))];
      });
      toast.show('Added to cart', { action: { to: '/cart', label: 'View cart' } });
      return true;
    },
    [isAuthenticated, localItems, runServer, setLocalItems, toast]
  );

  const updateQty = useCallback(
    (slug, qty) => {
      const item = items.find((i) => i.slug === slug);
      if (!item) return;
      const next = Math.max(1, Math.min(qty, item.maxQty ?? limitFor(item.stock)));
      if (isAuthenticated) return runServer(() => cartService.update(item.id, next));
      setLocalItems((prev) => prev.map((i) => (i.slug === slug ? { ...i, qty: next } : i)));
    },
    [items, isAuthenticated, runServer, setLocalItems]
  );

  const removeFromCart = useCallback(
    (slug) => {
      const item = items.find((i) => i.slug === slug);
      if (!item) return;
      if (isAuthenticated) return runServer(() => cartService.remove(item.id), 'Removed from cart');
      setLocalItems((prev) => prev.filter((i) => i.slug !== slug));
    },
    [items, isAuthenticated, runServer, setLocalItems]
  );

  const value = useMemo(() => {
    // Totals shown in the UI. The server recalculates everything at checkout.
    const itemCount = items.reduce((sum, i) => sum + i.qty, 0);
    const mrpTotal = items.reduce((sum, i) => sum + i.mrp * i.qty, 0);
    const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const discount = mrpTotal - subtotal;
    const delivery = subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_CHARGE;

    return {
      items,
      syncing,
      isServerCart: isAuthenticated,
      addToCart,
      updateQty,
      removeFromCart,
      // true once the cart for the current visitor is known (guests: immediately)
      isLoaded: !isAuthenticated || loadedFor === user?.id,
      clearCart: async () => {
        if (!isAuthenticated) return setLocalItems([]);
        await runServer(() => cartService.clear(), 'Cart cleared');
      },
      /** Re-reads the server cart (e.g. after an order empties it). */
      refreshCart: async () => {
        if (isAuthenticated) setServerItems(fromServer(await cartService.get()));
      },
      isInCart: (slug) => items.some((i) => i.slug === slug),
      qtyInCart: (slug) => items.find((i) => i.slug === slug)?.qty || 0,
      totals: { itemCount, mrpTotal, subtotal, discount, delivery, total: subtotal + delivery },
    };
  }, [items, syncing, isAuthenticated, loadedFor, user?.id, addToCart, updateQty, removeFromCart, runServer, setLocalItems]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
