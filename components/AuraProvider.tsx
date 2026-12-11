'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from '../src/lib/firebase';
import type { CartItem, MemberOrderSummary, MemberProfile, Product } from '../src/types/aura';

interface AuraContextValue {
  cart: CartItem[];
  wishlistIds: number[];
  cartCount: number;
  cartTotal: number;
  isBagOpen: boolean;
  isSalonOpen: boolean;
  salonPresetProduct: string | null;
  salonInitialTab: 'booking' | 'concierge';
  isSearchOpen: boolean;
  isMembershipOpen: boolean;
  firebaseUser: FirebaseUser | null;
  memberProfile: MemberProfile | null;
  memberOrders: MemberOrderSummary[];
  authLoading: boolean;
  toastMessage: string | null;
  addToCart: (product: Product) => void;
  removeFromCart: (productId: number) => void;
  updateCartQty: (productId: number, delta: number) => void;
  clearCart: () => void;
  toggleWishlist: (productId: number, productName?: string) => void;
  openBag: () => void;
  closeBag: () => void;
  openSalon: (productName?: string, tab?: 'booking' | 'concierge') => void;
  closeSalon: () => void;
  openSearch: () => void;
  closeSearch: () => void;
  openMembership: () => void;
  closeMembership: () => void;
  handleGoogleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
  showToast: (msg: string) => void;
}

const AuraContext = createContext<AuraContextValue | null>(null);

export function AuraProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isSalonOpen, setIsSalonOpen] = useState(false);
  const [salonPresetProduct, setSalonPresetProduct] = useState<string | null>(null);
  const [salonInitialTab, setSalonInitialTab] = useState<'booking' | 'concierge'>('booking');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMembershipOpen, setIsMembershipOpen] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);
  const [memberOrders, setMemberOrders] = useState<MemberOrderSummary[]>([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3400);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Hydrate persisted bag & wishlist after mount without synchronous setState in effect
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const savedCart = window.localStorage.getItem('aura_luxury_bag_v1');
        if (savedCart) setCart(JSON.parse(savedCart));
        const savedWish = window.localStorage.getItem('aura_luxury_wishlist_v1');
        if (savedWish) setWishlistIds(JSON.parse(savedWish));
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('aura_luxury_bag_v1', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem('aura_luxury_wishlist_v1', JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  const syncUser = useCallback(async () => {
    try {
      const res = await authFetch('/api/auth/sync', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setMemberProfile(data.user ?? null);
        setMemberOrders(data.orders ?? []);
      }
    } catch {
      // ignore sync error when signed out
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await syncUser();
      } else {
        setMemberProfile(null);
        setMemberOrders([]);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, [syncUser]);

  const addToCart = useCallback(
    (product: Product) => {
      setCart((prev) => {
        const existing = prev.find((i) => i.product.id === product.id);
        if (existing) {
          const nextQty = Math.min(existing.quantity + 1, Math.max(product.stock, 1));
          return prev.map((i) => (i.product.id === product.id ? { ...i, quantity: nextQty } : i));
        }
        return [...prev, { product, quantity: 1 }];
      });
      setIsBagOpen(true);
      showToast(`Added "${product.name}" to your Aura Bag`);
    },
    [showToast],
  );

  const removeFromCart = useCallback((productId: number) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const updateCartQty = useCallback((productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const maxStock = Math.max(item.product.stock, 1);
          const nextQty = Math.min(Math.max(item.quantity + delta, 0), maxStock);
          return { ...item, quantity: nextQty };
        })
        .filter((i) => i.quantity > 0),
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    (productId: number, productName?: string) => {
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        if (exists) {
          showToast(productName ? `Removed "${productName}" from Wishlist` : 'Removed from Wishlist');
          return prev.filter((id) => id !== productId);
        }
        showToast(productName ? `Saved "${productName}" to Private Wishlist` : 'Saved to Wishlist');
        return [...prev, productId];
      });
    },
    [showToast],
  );

  const handleGoogleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      await syncUser();
      showToast('Welcome to Aura Privé');
    } catch (err) {
      console.error('Google sign-in failed:', err);
      showToast('Sign-in cancelled or blocked by popup settings');
    }
  }, [syncUser, showToast]);

  const handleSignOut = useCallback(async () => {
    await logOut();
    setMemberProfile(null);
    setMemberOrders([]);
    showToast('Signed out of Aura Privé');
  }, [showToast]);

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotal = cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);

  return (
    <AuraContext.Provider
      value={{
        cart,
        wishlistIds,
        cartCount,
        cartTotal,
        isBagOpen,
        isSalonOpen,
        salonPresetProduct,
        salonInitialTab,
        isSearchOpen,
        isMembershipOpen,
        firebaseUser,
        memberProfile,
        memberOrders,
        authLoading,
        toastMessage,
        addToCart,
        removeFromCart,
        updateCartQty,
        clearCart,
        toggleWishlist,
        openBag: () => setIsBagOpen(true),
        closeBag: () => setIsBagOpen(false),
        openSalon: (productName, tab = 'booking') => {
          setSalonPresetProduct(productName ?? null);
          setSalonInitialTab(tab);
          setIsSalonOpen(true);
        },
        closeSalon: () => setIsSalonOpen(false),
        openSearch: () => setIsSearchOpen(true),
        closeSearch: () => setIsSearchOpen(false),
        openMembership: () => setIsMembershipOpen(true),
        closeMembership: () => setIsMembershipOpen(false),
        handleGoogleSignIn,
        handleSignOut,
        showToast,
      }}
    >
      {children}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[90] max-w-sm border border-[#D4AF37]/50 bg-[#1A1A1A]/95 px-5 py-3.5 text-xs tracking-[0.08em] text-[#F5EFE6] shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="h-1.5 w-1.5 bg-[#D4AF37]" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </AuraContext.Provider>
  );
}

export function useAura() {
  const ctx = useContext(AuraContext);
  if (!ctx) throw new Error('useAura must be used inside AuraProvider');
  return ctx;
}
