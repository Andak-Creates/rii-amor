"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Check, ShoppingBag, X } from "lucide-react";
import Header from "@/components/Header";
import HeroLookbook from "@/components/HeroLookbook";
import ProductShowcase from "@/components/ProductShowcase";
import CartDrawer from "@/components/CartDrawer";
import QuickViewModal from "@/components/QuickViewModal";
import Footer from "@/components/Footer";
import { CartItem, Product } from "@/data/products";
import { formatNaira } from "@/lib/currency";
import { supabase } from "@/lib/supabaseBrowser";

const CART_STORAGE_KEY = "rii_amor_cart_items";

interface AddedNotice {
  product: Product;
  size: string;
  color?: string;
  image: string;
  price: number;
}

export default function Home() {
  // Dynamic products list — starts empty, always loaded from API
  const [productsList, setProductsList] = useState<Product[]>([]);

  // Cart state persisted via localStorage
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartLoaded, setIsCartLoaded] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Wishlist state — starts empty
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  // Modals state
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  // Toast & Added-to-bag notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [addedNotice, setAddedNotice] = useState<AddedNotice | null>(null);

  // 1. Load cart from localStorage on initial client mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCart(parsed);
        }
      }
    } catch (e) {
      console.warn("Could not load cart from localStorage", e);
    } finally {
      setIsCartLoaded(true);
    }
  }, []);

  // 2. Persist cart changes to localStorage (only after initial load has finished)
  useEffect(() => {
    if (!isCartLoaded) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (e) {
      console.warn("Could not save cart to localStorage", e);
    }
  }, [cart, isCartLoaded]);

  // Load products from API on mount & on window focus (so admin changes reflect immediately!)
  const loadProducts = async () => {
    try {
      const res = await fetch("/api/products");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setProductsList(data);
        }
      }
    } catch (err) {
      console.error("Failed to fetch products:", err);
    }
  };

  useEffect(() => {
    loadProducts();
    const handleFocus = () => loadProducts();
    window.addEventListener("focus", handleFocus);

    // Supabase Realtime subscription for instant product updates & stock decrement
    const channel = supabase
      .channel("storefront-products-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          loadProducts();
        }
      )
      .subscribe();

    // Fallback polling every 12 seconds in case WebSockets are interrupted
    const interval = setInterval(loadProducts, 12000);

    return () => {
      window.removeEventListener("focus", handleFocus);
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, []);

  // Auto-dismiss added-to-bag notification after 7 seconds
  useEffect(() => {
    if (!addedNotice) return;
    const timer = setTimeout(() => {
      setAddedNotice(null);
    }, 7000);
    return () => clearTimeout(timer);
  }, [addedNotice]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  // Cart operations
  const handleAddToCart = (product: Product, size: string, color?: string) => {
    const cv = color
      ? product.colorVariants?.find(
          (c) => c.name.toLowerCase() === color.toLowerCase()
        )
      : null;
    const maxStock = cv?.quantity !== undefined ? cv.quantity : product.quantity;

    if (maxStock !== undefined && maxStock <= 0) {
      showToast(`${color || product.name} is currently out of stock`);
      return;
    }

    let reachedMax = false;

    setCart((prev) => {
      const existing = prev.find(
        (item) =>
          item.product.id === product.id &&
          item.selectedSize === size &&
          (item.selectedColor || "") === (color || "")
      );
      if (existing) {
        if (maxStock !== undefined && existing.quantity >= maxStock) {
          reachedMax = true;
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id &&
          item.selectedSize === size &&
          (item.selectedColor || "") === (color || "")
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        { product, selectedSize: size, selectedColor: color, quantity: 1 },
      ];
    });

    if (reachedMax) {
      showToast(`Only ${maxStock} pieces available in ${color || "stock"}`);
      return;
    }

    const displayImage = cv?.images?.[0] || product.image;
    const displayPrice = cv?.price || product.price;

    setAddedNotice({
      product,
      size,
      color,
      image: displayImage,
      price: displayPrice,
    });
  };

  const handleUpdateQuantity = (
    productId: string,
    size: string,
    delta: number,
    color?: string
  ) => {
    let maxNotice = "";
    setCart((prev) =>
      prev
        .map((item) => {
          if (
            item.product.id === productId &&
            item.selectedSize === size &&
            (item.selectedColor || "") === (color || "")
          ) {
            const cv = color
              ? item.product.colorVariants?.find(
                  (c) => c.name.toLowerCase() === color.toLowerCase()
                )
              : null;
            const maxStock =
              cv?.quantity !== undefined ? cv.quantity : item.product.quantity;

            if (delta > 0 && maxStock !== undefined && item.quantity >= maxStock) {
              maxNotice = `Maximum stock reached (${maxStock} pieces in ${color || "stock"})`;
              return item;
            }

            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
    if (maxNotice) {
      showToast(maxNotice);
    }
  };

  const handleRemoveFromCart = (productId: string, size: string, color?: string) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            item.selectedSize === size &&
            (item.selectedColor || "") === (color || "")
          )
      )
    );
    showToast("Item removed from bag");
  };

  const handleClearCart = () => {
    setCart([]);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch (e) {
      console.warn("Could not clear cart localStorage", e);
    }
  };

  // Wishlist operations
  const handleToggleWishlist = (product: Product) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(product.id);
      if (exists) {
        showToast(`Removed from saved pieces`);
        return prev.filter((id) => id !== product.id);
      } else {
        showToast(`Saved ${product.name} to wishlist`);
        return [...prev, product.id];
      }
    });
  };

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const openCart = () => {
    setQuickViewProduct(null);
    setAddedNotice(null);
    setIsCartOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F4EFEA] text-[#1E1B18] flex flex-col font-sans selection:bg-[#C99742]/30 selection:text-[#1E1B18]">
      {/* Main Header */}
      <Header
        cartCount={totalCartCount}
        wishlistCount={wishlistIds.length}
        onOpenCart={openCart}
      />

      <main className="flex-1">
        {/* Hero Section */}
        <HeroLookbook
          products={productsList}
          onOpenQuickView={(p) => setQuickViewProduct(p)}
        />

        {/* Real Collection Grid & Category Filter */}
        <ProductShowcase
          products={productsList}
          onAddToCart={handleAddToCart}
          onOpenQuickView={(p) => setQuickViewProduct(p)}
          onToggleWishlist={handleToggleWishlist}
          wishlistIds={wishlistIds}
        />
      </main>

      {/* Clean Store Footer */}
      <Footer />

      {/* Interactive Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveFromCart}
        onClearCart={handleClearCart}
        onOrderSuccess={loadProducts}
      />

      {/* Product Quick View Modal */}
      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={handleAddToCart}
        onToggleWishlist={handleToggleWishlist}
        isWishlisted={
          quickViewProduct ? wishlistIds.includes(quickViewProduct.id) : false
        }
        onOpenCart={openCart}
      />

      {/* Generic Toast Notification (for wishlist, errors, warnings) */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[90] bg-[#1E1B18] text-[#FAF7F2] px-5 py-3 rounded-full text-xs tracking-wider uppercase font-medium shadow-2xl border border-[#FAF7F2]/10 animate-bounce">
          {toastMessage}
        </div>
      )}

      {/* Interactive "Added to Bag" Notification with Direct Cart Access */}
      {addedNotice && (
        <aside
          role="status"
          aria-live="polite"
          aria-label="Added to bag notification"
          className="fixed bottom-5 right-5 left-5 sm:left-auto sm:w-96 z-[100] bg-[#1E1B18] text-[#FAF7F2] rounded-2xl shadow-2xl border border-[#FAF7F2]/15 p-4 animate-in fade-in slide-in-from-bottom-5 duration-300"
        >
          <div className="flex items-start justify-between gap-3 mb-3 pb-3 border-b border-[#FAF7F2]/10">
            <div className="flex items-center gap-2 text-emerald-400">
              <Check className="w-4 h-4 stroke-[3]" />
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#FAF7F2]">Added to Bag</span>
            </div>
            <button
              onClick={() => setAddedNotice(null)}
              className="text-[#FAF7F2]/50 hover:text-[#FAF7F2] p-1 transition-colors"
              aria-label="Close notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-3 mb-4">
            <div className="relative w-14 h-18 rounded-lg overflow-hidden bg-[#2C2621]/40 border border-[#FAF7F2]/10 shrink-0">
              {addedNotice.image ? (
                <Image
                  src={addedNotice.image}
                  alt={addedNotice.product.name}
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[9px] text-[#8C7A6B]">
                  No photo
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-serif text-sm font-semibold truncate text-[#FAF7F2]">
                {addedNotice.product.name}
              </p>
              <p className="text-[11px] text-[#FAF7F2]/70 tracking-wider uppercase mt-0.5">
                Size {addedNotice.size} {addedNotice.color ? `· ${addedNotice.color}` : ""}
              </p>
              <p className="text-xs font-semibold text-[#C99742] mt-1">
                {formatNaira(addedNotice.price)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={openCart}
              className="w-full py-2.5 px-3 bg-[#FAF7F2] text-[#1E1B18] hover:bg-white rounded-xl text-[11px] font-bold tracking-[0.18em] uppercase transition-all shadow flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#8C6D46]" />
              <span>Go to Bag</span>
            </button>
            <button
              onClick={() => setAddedNotice(null)}
              className="w-full py-2.5 px-3 bg-[#FAF7F2]/10 hover:bg-[#FAF7F2]/20 text-[#FAF7F2] rounded-xl text-[11px] font-semibold tracking-[0.14em] uppercase transition-all border border-[#FAF7F2]/15 text-center cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
