import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import styles from "./ProductDetailPage.module.css";
import { defaultApiClient } from "@bagodi/api-client";
import { Product, ProductVariant, PaginatedResponse } from "@bagodi/shared-types";
import { useAuth } from "@bagodi/authentication";
import { ProductGallery } from "./components/ProductGallery";
import { ProductCard } from "../catalogue/components/ProductCard";
import {
  Button,
  SkeletonCard,
  EmptyState,
  ApiErrorCard,
} from "@bagodi/shared-components";
import {
  Heart,
  ShieldCheck,
  RefreshCw,
  Truck,
  ChevronRight,
  ChevronLeft,
  LayoutGrid,
  Minus,
  Plus,
  Star,
  ShoppingBag,
  Zap,
} from "lucide-react";
import { formatPriceINR } from "@bagodi/utilities";

type DetailTab = "description" | "shipping" | "care";

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { isAuthenticated } = useAuth();
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<DetailTab>("description");
  const [cartSuccessNotice, setCartSuccessNotice] = useState<boolean>(false);
  const [isBuyingNow, setIsBuyingNow] = useState<boolean>(false);

  const { data: wishlistItems = [] } = useQuery<{ productId: string }[]>({
    queryKey: ["customer-wishlist"],
    queryFn: () => defaultApiClient.get<{ productId: string }[]>("/wishlist"),
    enabled: isAuthenticated,
    retry: false,
  });

  const wishlistToggleMutation = useMutation({
    mutationFn: async ({ productId, currentlyWishlisted }: { productId: string; currentlyWishlisted: boolean }) => {
      if (currentlyWishlisted) {
        await defaultApiClient.delete(`/wishlist/items/${productId}`);
      } else {
        await defaultApiClient.post(`/wishlist/items/${productId}`, {});
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-wishlist"] });
    },
  });

  // 1. Fetch Authoritative Product & Variant Data
  const {
    data: productData,
    isLoading,
    error,
    refetch,
  } = useQuery<Product>({
    queryKey: ["product-detail", id],
    queryFn: () => defaultApiClient.get<Product>(`/products/${id}`),
    enabled: !!id,
    retry: 1,
  });

  const product = productData;
  const isWishlisted = Boolean(
    product?.id && wishlistItems.some((item) => item.productId === product.id)
  );

  // Related products in same category
  const { data: relatedData } = useQuery<PaginatedResponse<Product>>({
    queryKey: ["related-products", product?.category?.id],
    queryFn: () =>
      defaultApiClient.get<PaginatedResponse<Product>>("/products", {
        params: { categoryId: product?.category?.id, pageSize: 5 },
      }),
    enabled: Boolean(product?.category?.id),
    retry: false,
  });

  const relatedProducts = (relatedData?.items || [])
    .filter((p) => p.id !== product?.id)
    .slice(0, 4);

  // Extract clean apparel sizes (S, M, L, XL, XXL) without numeric clutter or XS/3XL
  const variants = product?.variants || [];
  const displaySizeEntries = React.useMemo(() => {
    const standardOrder = ["S", "M", "L", "XL", "XXL"];
    const numericMap: Record<string, string> = {
      "36": "S",
      "38": "S",
      "39": "M",
      "40": "M",
      "42": "L",
      "44": "XL",
      "46": "XXL",
    };

    const standardEntries: Array<{ label: string; rawSize: string }> = [];
    for (const std of standardOrder) {
      const match = variants.find((v) => v.size?.trim().toUpperCase() === std);
      if (match) {
        standardEntries.push({ label: std, rawSize: match.size });
      }
    }
    if (standardEntries.length > 0) {
      return standardEntries;
    }

    const seen = new Set<string>();
    const fallback: Array<{ label: string; rawSize: string }> = [];
    for (const v of variants) {
      const raw = (v.size || "").trim();
      const upper = raw.toUpperCase();
      if (upper === "XS" || upper === "3XL") continue;
      const label =
        upper === "FREE" || upper === "FREE SIZE"
          ? "Free Size"
          : numericMap[upper] || (/^\d+$/.test(upper) ? "Standard" : raw);
      if (label && !seen.has(label)) {
        seen.add(label);
        fallback.push({ label, rawSize: raw });
      }
    }
    return fallback;
  }, [variants]);

  const uniqueColors = Array.from(
    new Set(variants.map((v) => JSON.stringify({ name: v.colorName, hex: v.colorHex })))
  ).map((str) => JSON.parse(str) as { name: string; hex?: string });

  useEffect(() => {
    if (variants.length > 0) {
      const preferredEntry =
        displaySizeEntries.find((entry) => {
          const v = variants.find((item) => item.size === entry.rawSize && item.availableStock > 0);
          return Boolean(v);
        }) || displaySizeEntries[0];

      const initialVariant =
        (preferredEntry && variants.find((v) => v.size === preferredEntry.rawSize)) ||
        variants.find((v) => v.availableStock > 0) ||
        variants[0];

      setSelectedSize(initialVariant.size);
      setSelectedColor(initialVariant.colorName);
      setQuantity(1);
    }
  }, [product, displaySizeEntries]);

  const selectedSizeLabel =
    displaySizeEntries.find((e) => e.rawSize === selectedSize)?.label || selectedSize;

  const activeVariant: ProductVariant | undefined = variants.find(
    (v) => v.size === selectedSize && (v.colorName === selectedColor || uniqueColors.length <= 1)
  ) || variants[0];

  const addToCartMutation = useMutation({
    mutationFn: (payload: { variantId: string; variant_id: string; quantity: number }) =>
      defaultApiClient.post("/cart/items", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-cart"] });
      setCartSuccessNotice(true);
      setTimeout(() => setCartSuccessNotice(false), 4000);
    },
  });

  const handleBuyNow = async () => {
    if (!activeVariant) return;
    setIsBuyingNow(true);
    try {
      await addToCartMutation.mutateAsync({
        variantId: activeVariant.id,
        variant_id: activeVariant.id,
        quantity,
      });
      navigate("/checkout");
    } catch (err) {
      console.error("Buy now failed:", err);
    } finally {
      setIsBuyingNow(false);
    }
  };

  const handleAddToBag = () => {
    if (!activeVariant) return;
    addToCartMutation.mutate({
      variantId: activeVariant.id,
      variant_id: activeVariant.id,
      quantity,
    });
  };

  const handleWishlist = () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/product/${id}` } });
      return;
    }
    if (product?.id) {
      wishlistToggleMutation.mutate({
        productId: product.id,
        currentlyWishlisted: isWishlisted,
      });
    }
  };

  if (isLoading) {
    return (
      <div className={styles.modavePdpRoot}>
        <div className={styles.container}>
          <div className={styles.pdpGrid}>
            <SkeletonCard height="560px" />
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <SkeletonCard height="36px" />
              <SkeletonCard height="72px" />
              <SkeletonCard height="180px" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.modavePdpRoot}>
        <div className={styles.container}>
          <ApiErrorCard
            title="Could not load garment details"
            message="Failed to retrieve product information from the backend service."
            onRetry={() => refetch()}
          />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className={styles.modavePdpRoot}>
        <div className={styles.container}>
          <EmptyState
            title="Garment Not Found"
            description="The requested garment is not available or has been discontinued."
            action={
              <Link to="/catalogue">
                <Button size="sm">Browse Full Catalogue</Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const sellingPrice = activeVariant ? activeVariant.sellingPrice : product.basePrice;
  const mrp = activeVariant?.mrp;
  const discountPercent = mrp && mrp > sellingPrice ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;
  const isOutOfStock = !activeVariant || activeVariant.availableStock <= 0;
  const isLowStock = activeVariant && activeVariant.availableStock > 0 && activeVariant.availableStock <= 3;
  const hasRealRating = Number(product.reviewCount || 0) > 0 && Number(product.averageRating || 0) > 0;

  return (
    <div className={styles.modavePdpRoot}>
      <div className={styles.container}>
        {/* 1. Modave Top Breadcrumb + Quick Grid Navigation */}
        <div className={styles.topNavRow}>
          <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
            <Link to="/" className={styles.breadcrumbLink}>Homepage</Link>
            <ChevronRight size={13} className={styles.breadcrumbSep} />
            <Link
              to={`/catalogue?categoryId=${product.category?.id || ""}`}
              className={styles.breadcrumbLink}
            >
              {product.category?.name || "Apparel"}
            </Link>
            <ChevronRight size={13} className={styles.breadcrumbSep} />
            <span className={styles.breadcrumbCurrent}>{product.name}</span>
          </nav>

          <div className={styles.prevNextIcons}>
            <button
              type="button"
              className={styles.navIconBtn}
              onClick={() => navigate(-1)}
              aria-label="Go back"
            >
              <ChevronLeft size={16} />
            </button>
            <Link to="/catalogue" className={styles.navIconBtn} aria-label="Back to catalogue grid">
              <LayoutGrid size={16} />
            </Link>
          </div>
        </div>

        {/* 2. Two-Column Product Main */}
        <div className={styles.pdpGrid}>
          {/* Left: Vertical Thumbnails + 3:4 Portrait Gallery */}
          <ProductGallery images={product.images || []} productName={product.name} />

          {/* Right: Compact Atelier Product Info Stack */}
          <div className={styles.detailsArea}>
            <div className={styles.headerMetaGroup}>
              <div className={styles.kickerStatusRow}>
                <span className={styles.categoryKicker}>
                  {product.brand?.name || product.category?.name || "BAGODI COLLECTION"}
                </span>
                <span
                  className={`${styles.stockStatusPill} ${
                    isOutOfStock ? styles.stockStatusOut : styles.stockStatusIn
                  }`}
                >
                  {isOutOfStock ? "Out of stock" : "In stock"}
                </span>
              </div>

              <h1 className={styles.productTitle}>{product.name}</h1>

              {hasRealRating && (
                <div className={styles.ratingRow}>
                  <div className={styles.starsRow}>
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        size={13}
                        fill={i < Math.round(Number(product.averageRating)) ? "#181818" : "none"}
                        color="#181818"
                      />
                    ))}
                  </div>
                  <span className={styles.reviewCountText}>({product.reviewCount} reviews)</span>
                </div>
              )}

              <div className={styles.priceDescRow}>
                <div className={styles.priceBlock}>
                  <span className={styles.sellingPrice}>{formatPriceINR(sellingPrice)}</span>
                  {mrp && mrp > sellingPrice && (
                    <span className={styles.mrp}>{formatPriceINR(mrp)}</span>
                  )}
                  {discountPercent > 0 && (
                    <span className={styles.discountPill}>-{discountPercent}%</span>
                  )}
                </div>
                <p className={styles.shortDesc}>
                  {product.description && !product.description.startsWith("http")
                    ? product.description
                    : "Authentic garment tailored with premium handpicked fabric at Bagodi Flagship Boutique, Bidar."}
                </p>
              </div>
            </div>

            {/* Color Swatches */}
            {uniqueColors.length > 1 && (
              <div className={styles.variantBlock}>
                <span className={styles.variantLabel}>
                  Color: <strong>{selectedColor}</strong>
                </span>
                <div className={styles.colorSwatches}>
                  {uniqueColors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      title={c.name}
                      className={`${styles.colorSwatchBtn} ${
                        selectedColor === c.name ? styles.colorSwatchActive : ""
                      }`}
                      style={{ backgroundColor: c.hex || "#E5E5E5" }}
                      onClick={() => setSelectedColor(c.name)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Size Selector — clean S / M / L / XL / XXL */}
            {displaySizeEntries.length > 0 && (
              <div className={styles.variantBlock}>
                <span className={styles.variantLabel}>
                  Size: <strong>{selectedSizeLabel}</strong>
                </span>

                <div className={styles.sizeGrid}>
                  {displaySizeEntries.map((entry) => {
                    const variantForSize = variants.find(
                      (v) => v.size === entry.rawSize && (v.colorName === selectedColor || uniqueColors.length <= 1)
                    );
                    const hasStock = variantForSize && variantForSize.availableStock > 0;
                    const isSelected = selectedSize === entry.rawSize;

                    return (
                      <button
                        key={entry.rawSize}
                        type="button"
                        disabled={!hasStock}
                        className={[
                          styles.sizePillBtn,
                          isSelected ? styles.sizePillActive : "",
                          !hasStock ? styles.sizePillDisabled : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={() => setSelectedSize(entry.rawSize)}
                      >
                        {entry.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Stock Status Line */}
            {isOutOfStock ? (
              <p className={styles.stockOutText}>Out of stock in this variant.</p>
            ) : isLowStock ? (
              <p className={styles.stockLowText}>
                Only {activeVariant.availableStock} left in stock at Bidar Flagship Store.
              </p>
            ) : null}

            {/* Quantity & Wishlist Compact Row */}
            <div className={styles.qtyWishlistRow}>
              <div className={styles.qtyInlineWrap}>
                <span className={styles.variantLabel}>Quantity:</span>
                <div className={styles.qtyStepper} aria-label="Quantity selector">
                  <button
                    type="button"
                    className={styles.qtyBtn}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={13} />
                  </button>
                  <span className={styles.qtyValue}>{quantity}</span>
                  <button
                    type="button"
                    className={styles.qtyBtn}
                    onClick={() =>
                      setQuantity((q) =>
                        Math.min(activeVariant?.availableStock || 10, q + 1)
                      )
                    }
                    aria-label="Increase quantity"
                  >
                    <Plus size={13} />
                  </button>
                </div>
              </div>

              <button
                type="button"
                className={`${styles.wishlistPillBtn} ${isWishlisted ? styles.wishlistActive : ""}`}
                aria-label="Save to Wishlist"
                onClick={handleWishlist}
              >
                <Heart
                  size={15}
                  fill={isWishlisted ? "#6B1E2B" : "none"}
                  color={isWishlisted ? "#6B1E2B" : "#4A443C"}
                />
                <span>{isWishlisted ? "Saved" : "Save"}</span>
              </button>
            </div>

            {/* Aligned Equal-Sized Action Buttons (One After Another) */}
            <div className={styles.ctaButtonsGrid}>
              <button
                type="button"
                className={styles.addToCartBtn}
                disabled={isOutOfStock || !activeVariant || addToCartMutation.isPending}
                onClick={handleAddToBag}
              >
                <ShoppingBag size={15} />
                <span>
                  {addToCartMutation.isPending
                    ? "ADDING..."
                    : isOutOfStock
                    ? "SOLD OUT"
                    : `ADD TO BAG — ${formatPriceINR(sellingPrice * quantity)}`}
                </span>
              </button>

              <button
                type="button"
                className={styles.buyNowBtn}
                disabled={isOutOfStock || !activeVariant || isBuyingNow}
                onClick={handleBuyNow}
              >
                <Zap size={15} />
                <span>{isBuyingNow ? "PROCESSING..." : "BUY IT NOW"}</span>
              </button>
            </div>

            {cartSuccessNotice && (
              <div className={styles.cartNotice}>
                <span>Added to your shopping bag.</span>
                <Link to="/cart" className={styles.cartNoticeLink}>
                  View Bag &amp; Checkout
                </Link>
              </div>
            )}

            {/* Compact Delivery, Exchange & Heritage Assurance Card */}
            <div className={styles.assuranceCard}>
              <div className={styles.assuranceItem}>
                <Truck size={15} strokeWidth={1.7} />
                <span>
                  Estimated Delivery: <strong>2–5 days</strong> across Karnataka &amp; pan-India.
                </span>
              </div>
              <div className={styles.assuranceItem}>
                <RefreshCw size={15} strokeWidth={1.7} />
                <span>
                  <strong>24-Hour Exchange Available</strong> — No return or refund; size &amp; style exchange only.
                </span>
              </div>
              <div className={styles.assuranceItem}>
                <ShieldCheck size={15} strokeWidth={1.7} />
                <span>100% Authentic BAGODI Heritage • In-store alteration available in Bidar.</span>
              </div>
            </div>

            {/* Compact Meta & Accepted Payment Strip (UPI & COD Only, Zero SKU) */}
            <div className={styles.compactMetaFooter}>
              <div className={styles.metaChipRow}>
                <span className={styles.metaCompactItem}>
                  Brand: <strong>{product.brand?.name || "Bagodi Atelier"}</strong>
                </span>
                {product.category?.name && (
                  <span className={styles.metaCompactItem}>
                    Category: <strong>{product.category.name}</strong>
                  </span>
                )}
              </div>

              <div className={styles.safeCheckoutRow}>
                <span className={styles.safeCheckoutLabel}>Accepted Payment Options:</span>
                <div className={styles.paymentBadges}>
                  <span className={styles.payBadge}>UPI (GPay / PhonePe / Paytm)</span>
                  <span className={styles.payBadge}>Cash on Delivery (COD)</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Modave Centered Tabbed Details Section */}
        <section className={styles.tabsSection}>
          <div className={styles.tabHeaders} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "description"}
              className={`${styles.tabBtn} ${activeTab === "description" ? styles.tabBtnActive : ""}`}
              onClick={() => setActiveTab("description")}
            >
              Description
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "shipping"}
              className={`${styles.tabBtn} ${activeTab === "shipping" ? styles.tabBtnActive : ""}`}
              onClick={() => setActiveTab("shipping")}
            >
              Shipping &amp; Exchange
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "care"}
              className={`${styles.tabBtn} ${activeTab === "care" ? styles.tabBtnActive : ""}`}
              onClick={() => setActiveTab("care")}
            >
              Care &amp; Tailoring
            </button>
          </div>

          <div className={styles.tabContentBox}>
            {activeTab === "description" && (
              <div className={styles.tabTwoCol}>
                <div>
                  <h3 className={styles.tabSubHeading}>{product.name.toUpperCase()}</h3>
                  <p className={styles.tabParagraph}>
                    {product.description && !product.description.startsWith("http")
                      ? product.description
                      : "Curated at Bagodi Flagship Boutique, Bidar. Crafted with authentic materials, balanced proportions, and enduring comfort for celebratory and everyday occasions."}
                  </p>
                </div>
                <div>
                  <h3 className={styles.tabSubHeading}>FABRIC &amp; SPECIFICATIONS</h3>
                  <ul className={styles.tabList}>
                    {product.fabricDetails && <li>Fabric &amp; Weave: {product.fabricDetails}</li>}
                    <li>Inclusive of all applicable GST taxes</li>
                    <li>Quality inspected at Bagodi Flagship Store, Bidar</li>
                  </ul>
                </div>
              </div>
            )}

            {activeTab === "shipping" && (
              <div className={styles.tabTwoCol}>
                <div>
                  <h3 className={styles.tabSubHeading}>DISPATCH &amp; DELIVERY</h3>
                  <p className={styles.tabParagraph}>
                    Orders are dispatched directly from Bagodi Shopping Mall, Meenakshi Tower, Udgir Road, Bidar. Standard delivery takes 2–5 business days across Karnataka and pan-India.
                  </p>
                </div>
                <div>
                  <h3 className={styles.tabSubHeading}>EXCHANGE POLICY</h3>
                  <p className={styles.tabParagraph}>
                    Bagodi offers hassle-free size or style exchanges within 24 hours of delivery in unused condition with original tags. Please note there are no cash refunds or returns—exchange only.
                  </p>
                </div>
              </div>
            )}

            {activeTab === "care" && (
              <div>
                <h3 className={styles.tabSubHeading}>GARMENT CARE &amp; ALTERATIONS</h3>
                <p className={styles.tabParagraph}>
                  {product.careInstructions ||
                    "Dry clean recommended for pure silks, embroidered ethnic wear, and tailored wool suiting. Complimentary in-store tailoring and alterations are available at our Bidar flagship store."}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 4. Related Products Section */}
        {relatedProducts.length > 0 && (
          <section className={styles.relatedSection}>
            <h2 className={styles.relatedHeading}>Related Products</h2>
            <div className={styles.relatedGrid}>
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
