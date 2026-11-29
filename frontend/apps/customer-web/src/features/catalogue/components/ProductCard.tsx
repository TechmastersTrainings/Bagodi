import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { defaultApiClient } from "@bagodi/api-client";
import styles from "./ProductCard.module.css";
import { Product } from "@bagodi/shared-types";
import { Eye, Heart } from "lucide-react";
import { formatPriceINR } from "@bagodi/utilities";

export interface ProductCardProps {
  product: Product;
  onWishlistToggle?: (productId: string) => void;
  isWishlisted?: boolean;
  onAddToBag?: (product: Product) => void;
  layout?: "grid" | "list";
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onWishlistToggle,
  isWishlisted = false,
  onAddToBag,
  layout = "grid",
}) => {
  const queryClient = useQueryClient();
  const [isImgLoaded, setIsImgLoaded] = useState(false);
  const [isHeartBumping, setIsHeartBumping] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const images = product.images || [];
  const primaryImage = images.find((img) => img.isPrimary) || images[0];
  const alternateImage = images.find((img) => img.url && img.url !== primaryImage?.url) || null;

  const variants = product.variants || [];
  const firstVariant = variants[0];
  const sellingPrice = Number(firstVariant ? firstVariant.sellingPrice : product.basePrice || 0);
  const mrp = firstVariant?.mrp != null ? Number(firstVariant.mrp) : 0;
  const hasDiscount = mrp > sellingPrice;
  const discountPercent = hasDiscount ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;

  const colorSwatches = Array.from(
    new Map(
      variants
        .filter((v) => v.colorHex || v.colorName)
        .map((v) => [v.colorName || v.colorHex || "", { name: v.colorName, hex: v.colorHex || "#181818" }])
    ).values()
  ).slice(0, 4);

  const productHref = `/product/${product.slug || product.id}`;

  const internalAddToBagMutation = useMutation({
    mutationFn: async (target: Product) => {
      const variant = target.variants?.[0];
      const variantId = variant?.id || "default_variant";
      return await defaultApiClient.post("/cart/items", {
        productId: target.id,
        product_id: target.id,
        variantId,
        variant_id: variantId,
        quantity: 1,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-cart"] });
      setAddedFeedback(true);
      window.setTimeout(() => setAddedFeedback(false), 1800);
    },
  });

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onAddToBag) {
      onAddToBag(product);
      setAddedFeedback(true);
      window.setTimeout(() => setAddedFeedback(false), 1800);
      return;
    }
    internalAddToBagMutation.mutate(product);
  };

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsHeartBumping(true);
    window.setTimeout(() => setIsHeartBumping(false), 380);
    onWishlistToggle?.(product.id);
  };

  const isAdding = internalAddToBagMutation.isPending;

  return (
    <article className={`${styles.cardRoot} ${layout === "list" ? styles.cardList : ""}`}>
      <div
        className={`${styles.imageStage} ${
          alternateImage ? styles.hasSecondImage : styles.zoomOnlyHover
        } ${!isImgLoaded ? styles.imgLoading : ""}`}
      >
        <Link to={productHref} className={styles.imageLink} aria-label={product.name}>
          {primaryImage?.url ? (
            <img
              src={primaryImage.url}
              alt={product.name}
              className={`${styles.primaryImg} ${isImgLoaded ? styles.imgReady : ""}`}
              loading="lazy"
              onLoad={() => setIsImgLoaded(true)}
              onError={() => setIsImgLoaded(true)}
            />
          ) : (
            <div className={styles.fallbackImgPlaceholder} />
          )}

          {alternateImage?.url && (
            <img
              src={alternateImage.url}
              alt=""
              className={styles.secondaryImg}
              loading="lazy"
            />
          )}
        </Link>

        {/* Top-left Discount Pill (-25%) */}
        {discountPercent > 0 && (
          <span className={styles.saleBadge}>-{discountPercent}%</span>
        )}

        {/* Top-right Circular Action Icons (Wishlist + Quick View) */}
        <div className={styles.listProductBtn}>
          <button
            type="button"
            className={`${styles.circleActionBtn} ${isWishlisted ? styles.circleActionActive : ""} ${
              isHeartBumping ? styles.heartBump : ""
            }`}
            onClick={handleWishlistClick}
            aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
            title={isWishlisted ? "Saved in wishlist" : "Save to wishlist"}
          >
            <Heart
              size={16}
              strokeWidth={1.7}
              fill={isWishlisted ? "#E43131" : "none"}
              color={isWishlisted ? "#E43131" : "#181818"}
            />
          </button>
          <Link
            to={productHref}
            className={styles.circleActionBtn}
            aria-label={`View ${product.name}`}
            title="View Product"
          >
            <Eye size={16} strokeWidth={1.7} color="#181818" />
          </Link>
        </div>

        {/* Bottom-inside-image Pill ADD TO CART Button */}
        <div className={styles.listBtnMain}>
          <button
            type="button"
            className={styles.addToCartPill}
            onClick={handleQuickAdd}
            disabled={isAdding}
          >
            {isAdding ? "ADDING..." : addedFeedback ? "ADDED TO CART" : "ADD TO CART"}
          </button>
        </div>
      </div>

      <div className={styles.cardInfo}>
        <Link to={productHref} className={styles.productTitle}>
          {product.name}
        </Link>

        <div className={styles.priceRow}>
          {hasDiscount && <span className={styles.oldPrice}>{formatPriceINR(mrp)}</span>}
          <span className={styles.currentPrice}>{formatPriceINR(sellingPrice)}</span>
        </div>

        {layout === "list" && product.description && !product.description.startsWith("http") && (
          <p className={styles.listDesc}>{product.description}</p>
        )}

        {colorSwatches.length > 1 && (
          <div className={styles.swatchRow} aria-label="Available colors">
            {colorSwatches.map((swatch, idx) => (
              <span
                key={`${swatch.name}-${idx}`}
                className={`${styles.swatchDot} ${idx === 0 ? styles.swatchDotActive : ""}`}
                style={{ backgroundColor: swatch.hex }}
                title={swatch.name}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
};
