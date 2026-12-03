import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import useLocalStorage from '../hooks/useLocalStorage';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { wishlistService } from '../services/accountService';
import { catalogService } from '../services/catalogService';
import { getErrorMessage } from '../services/api';

/**
 * Wishlist state.
 * - Guests: saved in this browser, with a prompt to sign in to keep it.
 * - Signed-in users: stored in MongoDB via /api/wishlist (guest items are merged on sign-in).
 */
const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();
  const [localItems, setLocalItems] = useLocalStorage('shopera_wishlist', []);
  const [serverItems, setServerItems] = useState([]);
  const mergedFor = useRef(null);

  useEffect(() => {
    if (!isAuthenticated) {
      mergedFor.current = null;
      setServerItems([]);
      return;
    }
    if (mergedFor.current === user.id) return;
    mergedFor.current = user.id;

    (async () => {
      for (const item of localItems) {
        try {
          const id = item.id || (await catalogService.getProduct(item.slug)).data.id;
          await wishlistService.add(id);
        } catch {
          /* product no longer available - skip it */
        }
      }
      if (localItems.length) setLocalItems([]);
      try {
        setServerItems((await wishlistService.get()).products);
      } catch (err) {
        toast.show(getErrorMessage(err), { type: 'error' });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id]);

  const items = isAuthenticated ? serverItems : localItems;
  const isWishlisted = useCallback((slug) => items.some((i) => i.slug === slug), [items]);

  const toggleWishlist = useCallback(
    async (product, { silent = false } = {}) => {
      const wished = items.some((i) => i.slug === product.slug);

      if (!isAuthenticated) {
        setLocalItems((prev) => (wished ? prev.filter((i) => i.slug !== product.slug) : [...prev, product]));
        if (!silent) toast.show(wished ? 'Removed from wishlist' : 'Saved to this browser · sign in to keep it', {
          type: wished ? 'info' : 'success',
          action: wished ? undefined : { to: '/login', label: 'Sign in' },
        });
        return;
      }

      // Optimistic update, then reconcile with the server's copy.
      setServerItems((prev) => (wished ? prev.filter((i) => i.slug !== product.slug) : [...prev, product]));
      try {
        const data = wished ? await wishlistService.remove(product.id) : await wishlistService.add(product.id);
        setServerItems(data.products);
        if (!silent) toast.show(wished ? 'Removed from wishlist' : 'Added to wishlist', {
          type: wished ? 'info' : 'success',
          action: wished ? undefined : { to: '/wishlist', label: 'View' },
        });
      } catch (err) {
        setServerItems((prev) => (wished ? [...prev, product] : prev.filter((i) => i.slug !== product.slug)));
        toast.show(getErrorMessage(err), { type: 'error' });
      }
    },
    [items, isAuthenticated, setLocalItems, toast]
  );

  const value = useMemo(
    () => ({
      items,
      count: items.length,
      isWishlisted,
      toggleWishlist,
      removeFromWishlist: (slug, options) => {
        const p = items.find((i) => i.slug === slug);
        if (p) return toggleWishlist(p, options);
        return undefined;
      },
    }),
    [items, isWishlisted, toggleWishlist]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside <WishlistProvider>');
  return ctx;
}
