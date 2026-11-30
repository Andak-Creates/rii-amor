"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ShoppingBag, Eye, Heart, Check, Sparkles } from "lucide-react";
import { Product, CartItem } from "@/data/products";
import { formatNaira } from "@/lib/currency";
import { resolveColorNameToHex } from "@/lib/colors";
import CartDrawer from "@/components/CartDrawer";
import QuickViewModal from "@/components/QuickViewModal";
import Footer from "@/components/Footer";

export default function SalePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/products", { cache: "no-store" });
      if (res.ok) {
        const data: Product[] = await res.json();
        setProducts(
          data.filter((p) => p.originalPrice && p.originalPrice > p.price)
        );
      }
    } catch (err) {
      console.error("Failed to fetch sale items:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
    try {
      const savedCart = localStorage.getItem("rii_amor_cart");
      if (savedCart) setCart(JSON.parse(savedCart));
      const savedWishlist = localStorage.getItem("rii_amor_wishlist");
      if (savedWishlist) setWishlistIds(JSON.parse(savedWishlist));
    } catch {
      // ignore storage errors
    }
  }, [loadProducts]);

  useEffect(() => {
    try {
      localStorage.setItem("rii_amor_cart", JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const handleAddToCart = (product: Product, size: string, color?: string) => {
    setCart((prev) => {
      const existing = prev.find(
        (item) =>
          item.product.id === product.id &&
          item.selectedSize === size &&
          item.selectedColor === color
      );
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id &&
          item.selectedSize === size &&
          item.selectedColor === color
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, selectedSize: size, selectedColor: color, quantity: 1 }];
    });
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1800);
  };

  const handleUpdateQuantity = (
    productId: string,
    size: string,
    delta: number,
    color?: string
  ) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (
            item.product.id === productId &&
            item.selectedSize === size &&
            item.selectedColor === color
          ) {
            const nextQty = item.quantity + delta;
            return nextQty > 0 ? { ...item, quantity: nextQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const handleRemoveItem = (productId: string, size: string, color?: string) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            item.selectedSize === size &&
            item.selectedColor === color
          )
      )
    );
  };

  const handleToggleWishlist = (product: Product) => {
    setWishlistIds((prev) => {
      const next = prev.includes(product.id)
        ? prev.filter((id) => id !== product.id)
        : [...prev, product.id];
      try {
        localStorage.setItem("rii_amor_wishlist", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const cartCount = cart.reduce((n, item) => n + item.quantity, 0);

  return (
    <div className="min-h-screen bg-[#F4EFEA] text-[#1E1B18] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#F4EFEA]/95 backdrop-blur-md border-b border-[#2C2621]/15">
        <div className="bg-[#1E1B18] text-[#EAE2D7] text-[9px] sm:text-[11px] tracking-[0.2em] uppercase py-1.5 sm:py-2 px-4 text-center">
          <span className="font-medium">
            LIMITED ARCHIVE &amp; SEASONAL SALE · WHILE PIECES LAST
          </span>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-[10px] sm:text-xs tracking-[0.2em] uppercase font-semibold text-[#5C4D3C] hover:text-[#1E1B18] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Shop</span>
          </Link>

          <Link href="/" className="relative w-12 h-12 sm:w-14 sm:h-14">
            <Image
              src="/images/logo-transparent.png"
              alt="Rii Amor"
              fill
              sizes="56px"
              className="object-contain"
              priority
            />
          </Link>

          <button
            onClick={() => setCartOpen(true)}
            className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-full border border-[#2C2621]/30 bg-[#EDE5DC]/80 hover:bg-[#1E1B18] hover:text-[#FAF7F2] text-[#1E1B18] transition-all group"
            aria-label="Open shopping bag"
          >
            <div className="relative">
              <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
              <span className="absolute -top-1.5 -right-2 bg-[#8C6D46] group-hover:bg-[#C99742] text-white text-[9px] w-3.5 h-3.5 rounded-full flex items-center justify-center font-medium">
                {cartCount}
              </span>
            </div>
            <span className="hidden sm:inline-block text-[10px] tracking-[0.2em] uppercase font-semibold">
              BAG
            </span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {/* Editorial Sale Banner */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14 pb-8 border-b border-[#2C2621]/15">
          <span className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.3em] uppercase text-[#8C6D46] font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            PRIVATE ARCHIVE SALE
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl uppercase tracking-wide text-[#1E1B18] font-light">
            The Sale Edit
          </h1>
          <p className="text-xs sm:text-sm text-[#5C4D3C] mt-3 leading-relaxed">
            Selected Rii Amor pieces at privileged seasonal pricing. Apply any valid promo code in your shopping bag for additional savings.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="bg-[#FAF7F2] rounded-xl p-4 border border-[#2C2621]/10 animate-pulse"
              >
                <div className="aspect-[3/4] bg-[#EDE5DC] rounded-lg mb-3" />
                <div className="h-4 bg-[#EDE5DC] rounded w-2/3 mb-2" />
                <div className="h-3 bg-[#EDE5DC] rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="py-20 text-center rounded-2xl bg-[#FAF7F2] border border-[#2C2621]/15 p-8 max-w-lg mx-auto">
            <Sparkles className="w-8 h-8 text-[#8C6D46] mx-auto mb-3 opacity-60" />
            <h2 className="font-serif text-xl uppercase text-[#1E1B18] mb-2">
              No Pieces Currently On Sale
            </h2>
            <p className="text-xs text-[#5C4D3C] mb-6 leading-relaxed">
              Our seasonal archive sale has ended or is being curated. Explore our full collection in the meantime.
            </p>
            <Link
              href="/"
              className="inline-block px-6 py-2.5 bg-[#1E1B18] hover:bg-[#8C6D46] text-[#FAF7F2] rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold transition-all"
            >
              Explore Full Collection
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
            {products.map((product) => {
              const isWishlisted = wishlistIds.includes(product.id);
              const isJustAdded = addedId === product.id;
              const isSoldOut =
                !product.inStock ||
                (product.quantity !== undefined && product.quantity <= 0);
              const discountPercent = product.originalPrice
                ? Math.round(
                    ((product.originalPrice - product.price) /
                      product.originalPrice) *
                      100
                  )
                : 0;

              return (
                <div
                  key={product.id}
                  onClick={() => setQuickViewProduct(product)}
                  className={`bg-[#FAF7F2] rounded-xl p-3.5 sm:p-4 border border-[#2C2621]/15 hover:border-[#2C2621]/35 hover:shadow-md transition-all flex flex-col justify-between group shadow-xs cursor-pointer ${
                    isSoldOut ? "opacity-85" : ""
                  }`}
                >
                  <div>
                    <div className="relative aspect-[3/4] rounded-lg overflow-hidden bg-[#EDE5DC] mb-3 border border-[#2C2621]/10">
                      {product.image ? (
                        <Image
                          src={product.image}
                          alt={product.name}
                          fill
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                          className="object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-[#8C7A6B] uppercase">
                          No photo
                        </div>
                      )}

                      {!isSoldOut && (
                        <div className="absolute top-2 left-2 z-10 bg-[#8C6D46] text-[#FAF7F2] text-[8px] tracking-[0.18em] uppercase px-2 py-0.5 rounded-full font-bold shadow-sm">
                          SALE {discountPercent > 0 ? `· -${discountPercent}%` : ""}
                        </div>
                      )}

                      {isSoldOut && (
                        <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center">
                          <span className="bg-[#1E1B18] text-white text-[8px] tracking-[0.2em] uppercase px-2.5 py-0.5 rounded-full font-semibold">
                            SOLD OUT
                          </span>
                        </div>
                      )}

                      <div className="absolute top-2 right-2 flex flex-col gap-1.5 z-10">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleWishlist(product);
                          }}
                          className={`p-1.5 rounded-full backdrop-blur-sm transition-all ${
                            isWishlisted
                              ? "bg-[#8C6D46] text-white"
                              : "bg-[#FAF7F2]/90 hover:bg-[#FAF7F2] text-[#1E1B18]"
                          }`}
                          aria-label="Wishlist"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              isWishlisted ? "fill-current" : ""
                            }`}
                          />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setQuickViewProduct(product);
                          }}
                          className="p-1.5 rounded-full bg-[#FAF7F2]/90 hover:bg-[#FAF7F2] text-[#1E1B18] backdrop-blur-sm"
                          aria-label="Inspect details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="absolute bottom-2 left-2 flex items-center gap-1">
                        <div className="bg-[#1E1B18]/70 text-[#FAF7F2] text-[8px] tracking-[0.16em] uppercase px-2 py-0.5 rounded">
                          {product.category}
                        </div>
                      </div>
                    </div>

                    <h3 className="font-serif text-sm sm:text-base uppercase font-semibold text-[#1E1B18] group-hover:text-[#8C6D46] transition-colors truncate">
                      {product.name}
                    </h3>

                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="font-serif text-sm font-semibold text-[#8C6D46]">
                        {formatNaira(product.price)}
                      </span>
                      {product.originalPrice && (
                        <span className="font-serif text-xs text-[#8C7A6B] line-through">
                          {formatNaira(product.originalPrice)}
                        </span>
                      )}
                    </div>

                    {product.colorVariants && product.colorVariants.length > 0 && (
                      <div className="flex items-center gap-1.5 mt-1.5">
                        {product.colorVariants.slice(0, 6).map((cv) => (
                          <span
                            key={cv.name}
                            className="w-2.5 h-2.5 rounded-full border border-black/20"
                            style={{
                              backgroundColor:
                                resolveColorNameToHex(cv.name) ||
                                cv.hex ||
                                "#1E1B18",
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isSoldOut) return;
                      handleAddToCart(
                        product,
                        product.sizes[0] || "Standard",
                        product.colorVariants?.[0]?.name
                      );
                    }}
                    disabled={isSoldOut}
                    className={`mt-3 w-full py-2 rounded-full text-[9px] sm:text-[10px] tracking-[0.18em] uppercase font-semibold transition-all flex items-center justify-center gap-1.5 ${
                      isSoldOut
                        ? "bg-[#EDE5DC] text-[#8C7A6B] cursor-not-allowed"
                        : isJustAdded
                        ? "bg-[#2A4D33] text-white"
                        : "bg-[#1E1B18] hover:bg-[#8C6D46] text-[#FAF7F2]"
                    }`}
                  >
                    {isJustAdded ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>ADDED TO BAG</span>
                      </>
                    ) : isSoldOut ? (
                      <span>SOLD OUT</span>
                    ) : (
                      <>
                        <ShoppingBag className="w-3 h-3" />
                        <span>ADD TO BAG</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <Footer />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOrderSuccess={loadProducts}
      />

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={handleAddToCart}
        onToggleWishlist={handleToggleWishlist}
        isWishlisted={
          quickViewProduct ? wishlistIds.includes(quickViewProduct.id) : false
        }
        onOpenCart={() => {
          setQuickViewProduct(null);
          setCartOpen(true);
        }}
      />
    </div>
  );
}
