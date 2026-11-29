import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { defaultApiClient } from "@bagodi/api-client";
import styles from "./ProductCard.module.css";
import { Product } from "@bagodi/shared-types";
import { Heart, ShoppingBag, Star } from "lucide-react";
import { formatPriceINR } from "@bagodi/utilities";

export interface ProductCardProps {
  product: Product;
  onWishlistToggle?: (productId: string) => void;
  isWishlisted?: boolean;
  onAddToBag?: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onWishlistToggle,
  isWishlisted = false,
  onAddToBag,
}) => {
  const queryClient = useQueryClient();
  const [isImgLoaded, setIsImgLoaded] = useState(false);
  const [isHeartBumping, setIsHeartBumping] = useState(false);

  const images = product.images || [];
  const primaryImage = images.find((img) => img.isPrimary) || images[0];
  const alternateImage = images.find((img) => img.url && img.url !== primaryImage?.url) || null;

  const firstVariant = product.variants?.[0];
  const sellingPrice = Number(firstVariant ? firstVariant.sellingPrice : product.basePrice || 0);
  const mrp = firstVariant?.mrp != null ? Number(firstVariant.mrp) : 0;
  const hasDiscount = mrp > sellingPrice;

  const reviewCount = Number(product.reviewCount || 0);
  const averageRating = Number(product.averageRating || 0);
  const hasRealRating = reviewCount > 0 && averageRating > 0;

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
    },
  });

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onAddToBag) {
      onAddToBag(product);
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

  return (
    <article className={styles.cardRoot}>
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
              aria-hidden="true"
              className={styles.secondaryImg}
              loading="lazy"
            />
          )}
        </Link>

        {hasDiscount && <span className={styles.saleTag}>Sale</span>}

        {onWishlistToggle && (
          <button
            type="button"
            className={`${styles.wishlistBtn} ${isHeartBumping ? styles.heartBump : ""}`}
            onClick={handleWishlistClick}
            aria-label={isWishlisted ? "Remove from Wishlist" : "Save to Wishlist"}
          >
            <Heart
              size={15}
              fill={isWishlisted ? "#6B1E2B" : "none"}
              color={isWishlisted ? "#6B1E2B" : "#1C1714"}
            />
          </button>
        )}

        <button
          type="button"
          className={styles.quickAddDesktopBtn}
          onClick={handleQuickAdd}
          disabled={internalAddToBagMutation.isPending}
        >
          <ShoppingBag size={13} />
          <span>Quick Add</span>
        </button>

        <button
          type="button"
          className={styles.quickAddMobileBtn}
          onClick={handleQuickAdd}
          disabled={internalAddToBagMutation.isPending}
          aria-label={`Add ${product.name} to bag`}
        >
          <ShoppingBag size={15} />
        </button>
      </div>

      <div className={styles.cardBody}>
        <Link to={productHref} className={styles.titleLink}>
          <h3 className={styles.productName}>{product.name}</h3>
        </Link>

        {hasRealRating && (
          <div className={styles.ratingRow}>
            <Star size={12} fill="#8A6A2F" color="#8A6A2F" />
            <span className={styles.ratingScore}>{averageRating.toFixed(1)}</span>
            <span className={styles.ratingCount}>({reviewCount})</span>
          </div>
        )}

        <div className={styles.priceRow}>
          <span className={styles.sellingPrice}>{formatPriceINR(sellingPrice)}</span>
          {hasDiscount && <span className={styles.mrp}>{formatPriceINR(mrp)}</span>}
        </div>
      </div>
    </article>
  );
};
