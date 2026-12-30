"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { usePathname } from "next/navigation";
import type { AuthUserDTO, BranchDTO, CatalogProductDTO, CartItem } from "@/types/hopecare";
import { getSwrCache, setSwrCache } from "@/lib/swr-cache";

function isInternalPortalPath(path?: string | null): boolean {
  if (!path) return false;
  return (
    path.startsWith("/admin") ||
    path.startsWith("/staff") ||
    path.startsWith("/laporan") ||
    path.startsWith("/owner") ||
    path.startsWith("/log-keamanan")
  );
}

interface ToastState {
  visible: boolean;
  message: string;
  type: "success" | "error" | "info";
}

interface HopeCareContextValue {
  user: AuthUserDTO | null;
  loadingAuth: boolean;
  refreshAuth: (portalOverride?: "customer" | "staff") => Promise<AuthUserDTO | null>;
  setAuthenticatedUser: (nextUser: AuthUserDTO | null) => void;
  logout: () => Promise<void>;

  branches: BranchDTO[];
  activeBranch: BranchDTO | null;
  activeBranchId: string;
  loadingBranches: boolean;
  setActiveBranchId: (id: string) => void;
  toggleActiveBranchOpen: () => Promise<void>;
  refreshBranches: () => Promise<void>;

  products: CatalogProductDTO[];
  loadingProducts: boolean;
  refreshProducts: () => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  appliedPromoCode: string | null;
  setAppliedPromoCode: (code: string | null) => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (
    item: Omit<CartItem, "qty">,
    qty?: number,
    options?: { openDrawer?: boolean }
  ) => boolean;
  updateCartQty: (productId: string, delta: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;

  isChatOpen: boolean;
  chatInitialMode: "chatbot" | "pharmacist_live";
  openChat: (mode?: "chatbot" | "pharmacist_live") => void;
  closeChat: () => void;

  isRxModalOpen: boolean;
  rxModalProduct: CatalogProductDTO | null;
  openRxModal: (product?: CatalogProductDTO | null) => void;
  closeRxModal: () => void;

  activeConsultationId: string | null;
  setActiveConsultationId: (id: string | null) => void;

  toast: ToastState;
  showToast: (message: string, type?: "success" | "error" | "info") => void;

  catalogSearch: string;
  setCatalogSearch: (q: string) => void;
  catalogCategory: string;
  setCatalogCategory: (cat: string) => void;
}

const HopeCareContext = createContext<HopeCareContextValue | undefined>(undefined);

const CART_STORAGE_KEY = "hopecare_cart_v1";
const PROMO_STORAGE_KEY = "hopecare_promo_code";
const BRANCH_STORAGE_KEY = "hopecare_branch_v1";

export function HopeCareProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const authEpochRef = useRef(0);
  const lastPathRef = useRef<string | null>(null);
  const lastPortalRef = useRef<"staff" | "customer" | null>(null);

  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const [branches, setBranches] = useState<BranchDTO[]>([]);
  const [activeBranchId, setActiveBranchIdState] = useState<string>("");
  const [loadingBranches, setLoadingBranches] = useState(true);

  const [products, setProducts] = useState<CatalogProductDTO[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [appliedPromoCode, setAppliedPromoCodeState] = useState<string | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInitialMode, setChatInitialMode] = useState<"chatbot" | "pharmacist_live">("chatbot");
  const [activeConsultationId, setActiveConsultationId] = useState<string | null>(null);

  const [isRxModalOpen, setIsRxModalOpen] = useState(false);
  const [rxModalProduct, setRxModalProduct] = useState<CatalogProductDTO | null>(null);

  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCategory, setCatalogCategory] = useState("Semua Produk");

  const [toast, setToast] = useState<ToastState>({
    visible: false,
    message: "",
    type: "success",
  });

  const showToast = useCallback(
    (message: string, type: "success" | "error" | "info" = "success") => {
      setToast({ visible: true, message, type });
      setTimeout(() => {
        setToast((prev) => ({ ...prev, visible: false }));
      }, 3600);
    },
    []
  );

  const refreshAuth = useCallback(async (portalOverride?: "customer" | "staff"): Promise<AuthUserDTO | null> => {
    const reqEpoch = ++authEpochRef.current;
    try {
      const currentPath =
        typeof window !== "undefined" ? window.location.pathname : pathname;
      const isStaffPath =
        portalOverride === "staff" ||
        (portalOverride !== "customer" && isInternalPortalPath(currentPath));
      const portalQuery = isStaffPath ? "?portal=staff" : "?portal=customer";
      const res = await fetch(`/api/auth/me${portalQuery}`, { cache: "no-store" });
      if (reqEpoch !== authEpochRef.current) return null;
      if (!res.ok) {
        setUser(null);
        return null;
      }
      const data = await res.json();
      if (reqEpoch !== authEpochRef.current) return null;
      const loadedUser: AuthUserDTO | null = data.user || null;
      setUser(loadedUser);

      // Lock branch-assigned staff to their assigned branch
      if (
        loadedUser &&
        (loadedUser.role === "pharmacist" || loadedUser.role === "cashier_admin") &&
        loadedUser.branchId
      ) {
        setActiveBranchIdState(loadedUser.branchId);
      }
      return loadedUser;
    } catch {
      if (reqEpoch === authEpochRef.current) {
        setUser(null);
      }
      return null;
    } finally {
      if (reqEpoch === authEpochRef.current) {
        setLoadingAuth(false);
      }
    }
  }, [pathname]);

  const setAuthenticatedUser = useCallback((nextUser: AuthUserDTO | null) => {
    authEpochRef.current += 1;
    setUser(nextUser);
    setLoadingAuth(false);
    if (
      nextUser &&
      (nextUser.role === "pharmacist" || nextUser.role === "cashier_admin") &&
      nextUser.branchId
    ) {
      setActiveBranchIdState(nextUser.branchId);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      const isStaffPath =
        typeof window !== "undefined" &&
        isInternalPortalPath(window.location.pathname);
      const portalQuery = isStaffPath ? "?portal=staff" : "?portal=customer";
      await fetch(`/api/auth/logout${portalQuery}`, { method: "POST" });
      authEpochRef.current += 1;
      setUser(null);
      showToast("Anda telah keluar dari sesi.", "info");
    } catch {
      showToast("Gagal logout", "error");
    }
  }, [showToast]);

  const refreshBranches = useCallback(async () => {
    const cachedBranches = getSwrCache<BranchDTO[]>("branches", {
      persist: true,
      maxAgeMs: 5 * 60 * 1000,
    });
    if (cachedBranches && cachedBranches.length > 0) {
      setBranches(cachedBranches);
      setLoadingBranches(false);
      setActiveBranchIdState((prev) => {
        if (prev && cachedBranches.some((b) => b.id === prev)) return prev;
        if (typeof window !== "undefined") {
          const saved = window.localStorage.getItem(BRANCH_STORAGE_KEY);
          if (saved && cachedBranches.some((b) => b.id === saved)) return saved;
        }
        return cachedBranches[0]?.id || "";
      });
    }

    try {
      const res = await fetch("/api/branches", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list: BranchDTO[] = data.branches || [];
      setBranches(list);
      setSwrCache("branches", list, { persist: true });

      setActiveBranchIdState((prev) => {
        if (prev && list.some((b) => b.id === prev)) return prev;
        if (typeof window !== "undefined") {
          const saved = window.localStorage.getItem(BRANCH_STORAGE_KEY);
          if (saved && list.some((b) => b.id === saved)) return saved;
        }
        return list[0]?.id || "";
      });
    } catch (err) {
      console.error("Failed loading branches", err);
    } finally {
      setLoadingBranches(false);
    }
  }, []);

  useEffect(() => {
    refreshBranches();
    if (typeof window !== "undefined") {
      try {
        const rawCart = window.localStorage.getItem(CART_STORAGE_KEY);
        if (rawCart) {
          const parsed = JSON.parse(rawCart);
          if (Array.isArray(parsed)) setCart(parsed);
        }
        const savedPromo = window.sessionStorage.getItem(PROMO_STORAGE_KEY);
        if (savedPromo) setAppliedPromoCodeState(savedPromo);
      } catch {
        // ignore storage error
      }
    }
  }, [refreshBranches]);

  useEffect(() => {
    const currentPortal: "staff" | "customer" = isInternalPortalPath(pathname)
      ? "staff"
      : "customer";
    const prevPath = lastPathRef.current;
    const prevPortal = lastPortalRef.current;
    const leftAuthPage = Boolean(
      prevPath &&
        (prevPath.startsWith("/login") || prevPath.startsWith("/register")) &&
        pathname &&
        !pathname.startsWith("/login") &&
        !pathname.startsWith("/register")
    );

    if (prevPortal === null || prevPortal !== currentPortal || leftAuthPage) {
      void refreshAuth(currentPortal);
    }

    lastPortalRef.current = currentPortal;
    lastPathRef.current = pathname ?? null;
  }, [pathname, refreshAuth]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        const currentPortal = isInternalPortalPath(window.location.pathname)
          ? "staff"
          : "customer";
        void refreshAuth(currentPortal);
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [refreshAuth]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
      } catch {
        // ignore
      }
    }
  }, [cart]);

  const activeBranch = branches.find((b) => b.id === activeBranchId) || branches[0] || null;

  const refreshProducts = useCallback(async () => {
    if (!activeBranchId) return;
    const cacheKey = `products:${activeBranchId}`;
    const cachedProducts = getSwrCache<CatalogProductDTO[]>(cacheKey, {
      persist: true,
      maxAgeMs: 2 * 60 * 1000,
    });
    if (cachedProducts && cachedProducts.length > 0) {
      setProducts(cachedProducts);
      setLoadingProducts(false);
    } else {
      setLoadingProducts(true);
    }

    try {
      const res = await fetch(`/api/products?branchId=${encodeURIComponent(activeBranchId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const list: CatalogProductDTO[] = data.products || [];
      setProducts(list);
      setSwrCache(cacheKey, list, { persist: true });

      setCart((prevCart) =>
        prevCart
          .map((ci) => {
            const match = list.find((p) => p.id === ci.productId);
            if (!match) return ci;
            const cappedQty = match.stockQty > 0 ? Math.min(ci.qty, match.stockQty) : 0;
            return {
              ...ci,
              imageUrl: match.imageUrl,
              sellPrice: match.sellPrice,
              stockQty: match.stockQty,
              qty: cappedQty,
            };
          })
          .filter((ci) => ci.qty > 0)
      );
    } catch (err) {
      console.error("Failed loading products", err);
    } finally {
      setLoadingProducts(false);
    }
  }, [activeBranchId]);

  useEffect(() => {
    refreshProducts();
  }, [refreshProducts]);

  const setActiveBranchId = useCallback(
    (id: string) => {
      // Branch-assigned staff cannot switch away from their branch
      if (
        user &&
        (user.role === "pharmacist" || user.role === "cashier_admin") &&
        user.branchId &&
        id !== user.branchId
      ) {
        showToast("Anda hanya berwenang mengakses cabang penugasan Anda.", "error");
        return;
      }

      setActiveBranchIdState(id);
      setActiveConsultationId(null);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(BRANCH_STORAGE_KEY, id);
      }
      const target = branches.find((b) => b.id === id);
      if (target) {
        showToast(`Cabang aktif dialihkan ke ${target.name}`, "info");
      }
    },
    [branches, showToast, user]
  );

  const toggleActiveBranchOpen = useCallback(async () => {
    if (!activeBranch) return;
    try {
      const res = await fetch(`/api/branches/${activeBranch.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toggleOpen: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mengubah status jam operasional cabang", "error");
        return;
      }
      const updated: BranchDTO = data.branch;
      setBranches((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      if (updated.isCurrentlyOpen) {
        showToast(
          `Status Cabang ${updated.shortName}: BUKA (Kurir Instan & Live Apoteker aktif)`,
          "success"
        );
      } else {
        showToast(
          `Status Cabang ${updated.shortName}: TUTUP (Checkout dialihkan ke Scheduled Order besok ${updated.openTime} WIB)`,
          "info"
        );
      }
    } catch {
      showToast("Terjadi kesalahan saat mengubah status cabang", "error");
    }
  }, [activeBranch, showToast]);

  const addToCart = useCallback(
    (
      item: Omit<CartItem, "qty">,
      qty = 1,
      options?: { openDrawer?: boolean }
    ): boolean => {
      if (item.stockQty <= 0) {
        showToast(`Maaf, stok ${item.name} sedang habis di cabang ini`, "error");
        return false;
      }

      let added = true;
      setCart((prev) => {
        const existing = prev.find((ci) => ci.productId === item.productId);
        if (existing) {
          if (existing.qty + qty > item.stockQty) {
            added = false;
            return prev;
          }
          return prev.map((ci) =>
            ci.productId === item.productId
              ? { ...ci, qty: ci.qty + qty, stockQty: item.stockQty }
              : ci
          );
        }
        if (qty > item.stockQty) {
          added = false;
          return prev;
        }
        return [...prev, { ...item, qty }];
      });

      if (!added) {
        showToast(`Stok maksimal cabang untuk ${item.name} hanya ${item.stockQty} unit`, "error");
        return false;
      }

      if (options?.openDrawer !== false) {
        setIsCartOpen(true);
      }
      showToast(`${item.name} ditambahkan ke keranjang`, "success");
      return true;
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    (productId: string, delta: number) => {
      setCart((prev) => {
        const target = prev.find((ci) => ci.productId === productId);
        if (!target) return prev;
        const nextQty = target.qty + delta;
        if (nextQty > target.stockQty) {
          showToast(
            `Stok maksimal cabang untuk ${target.name} hanya ${target.stockQty} unit`,
            "error"
          );
          return prev;
        }
        if (nextQty <= 0) {
          return prev.filter((ci) => ci.productId !== productId);
        }
        return prev.map((ci) =>
          ci.productId === productId ? { ...ci, qty: nextQty } : ci
        );
      });
    },
    [showToast]
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((ci) => ci.productId !== productId));
  }, []);

  const setAppliedPromoCode = useCallback((code: string | null) => {
    const normalized = code ? code.trim().toUpperCase() : null;
    setAppliedPromoCodeState(normalized);
    if (typeof window !== "undefined") {
      try {
        if (normalized) {
          window.sessionStorage.setItem(PROMO_STORAGE_KEY, normalized);
        } else {
          window.sessionStorage.removeItem(PROMO_STORAGE_KEY);
        }
      } catch {
        // ignore storage error
      }
    }
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedPromoCode(null);
  }, [setAppliedPromoCode]);

  const openChat = useCallback((mode: "chatbot" | "pharmacist_live" = "chatbot") => {
    setChatInitialMode(mode);
    setIsChatOpen(true);
  }, []);

  const closeChat = useCallback(() => {
    setIsChatOpen(false);
  }, []);

  const openRxModal = useCallback((product: CatalogProductDTO | null = null) => {
    setRxModalProduct(product);
    setIsRxModalOpen(true);
  }, []);

  const closeRxModal = useCallback(() => {
    setIsRxModalOpen(false);
    setRxModalProduct(null);
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.sellPrice * item.qty, 0);

  return (
    <HopeCareContext.Provider
      value={{
        user,
        loadingAuth,
        refreshAuth,
        setAuthenticatedUser,
        logout,
        branches,
        activeBranch,
        activeBranchId,
        loadingBranches,
        setActiveBranchId,
        toggleActiveBranchOpen,
        refreshBranches,
        products,
        loadingProducts,
        refreshProducts,
        cart,
        cartCount,
        cartSubtotal,
        appliedPromoCode,
        setAppliedPromoCode,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        isChatOpen,
        chatInitialMode,
        openChat,
        closeChat,
        isRxModalOpen,
        rxModalProduct,
        openRxModal,
        closeRxModal,
        activeConsultationId,
        setActiveConsultationId,
        toast,
        showToast,
        catalogSearch,
        setCatalogSearch,
        catalogCategory,
        setCatalogCategory,
      }}
    >
      {children}
    </HopeCareContext.Provider>
  );
}

export function useHopeCare() {
  const ctx = useContext(HopeCareContext);
  if (!ctx) {
    throw new Error("useHopeCare must be used within HopeCareProvider");
  }
  return ctx;
}
