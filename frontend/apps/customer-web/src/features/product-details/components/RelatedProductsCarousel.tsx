import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Product } from "@bagodi/shared-types";
import { formatPriceINR } from "@bagodi/utilities";
import styles from "./RelatedProductsCarousel.module.css";

export interface RelatedProductsCarouselProps {
  products: Product[];
  heading?: string;
}

function getItemsPerPage(width: number): number {
  if (width >= 1200) return 6;
  if (width >= 900) return 4;
  if (width >= 600) return 3;
  return 2;
}

function resolveCardImage(product: Product): string | null {
  const images = [...(product.images || [])].sort(
    (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
  );
  // Prefer clean Studio Front thumbnail when available, otherwise Primary / first image
  const studioFront = images.find((img) =>
    (img.altText || "").toLowerCase().includes("studio front")
  );
  const primary = images.find((img) => img.isPrimary);
  return studioFront?.url || primary?.url || images[0]?.url || null;
}

export const RelatedProductsCarousel: React.FC<RelatedProductsCarouselProps> = ({
  products,
  heading = "Products related to this item",
}) => {
  const [itemsPerPage, setItemsPerPage] = useState<number>(() =>
    typeof window !== "undefined" ? getItemsPerPage(window.innerWidth) : 6
  );
  const [pageIndex, setPageIndex] = useState<number>(0);

  useEffect(() => {
    const onResize = () => {
      setItemsPerPage(getItemsPerPage(window.innerWidth));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const totalPages = Math.max(1, Math.ceil(products.length / itemsPerPage));

  useEffect(() => {
    setPageIndex((prev) => Math.min(prev, totalPages - 1));
  }, [totalPages]);

  // Reset to page 1 when product list changes across PDP navigations
  useEffect(() => {
    setPageIndex(0);
  }, [products]);

  const visibleProducts = useMemo(() => {
    const start = pageIndex * itemsPerPage;
    return products.slice(start, start + itemsPerPage);
  }, [products, pageIndex, itemsPerPage]);

  if (products.length === 0) return null;

  const handlePrev = () => {
    setPageIndex((prev) => (prev <= 0 ? totalPages - 1 : prev - 1));
  };

  const handleNext = () => {
    setPageIndex((prev) => (prev >= totalPages - 1 ? 0 : prev + 1));
  };

  return (
    <section
      className={styles.carouselSection}
      aria-label={heading}
      data-testid="related-products-carousel"
    >
      <div className={styles.headerRow}>
        <h2 className={styles.heading}>{heading}</h2>
        <span className={styles.pageIndicator} data-testid="related-page-indicator">
          Page {pageIndex + 1} of {totalPages}
        </span>
      </div>

      <div className={styles.carouselFrame}>
        <button
          type="button"
          className={styles.navBtn}
          onClick={handlePrev}
          disabled={totalPages <= 1}
          aria-label="Previous related products"
        >
          <ChevronLeft size={18} strokeWidth={2} />
        </button>

        <div className={styles.gridTrack}>
          {visibleProducts.map((rel) => {
            const imgUrl = resolveCardImage(rel);
            const variants = rel.variants || [];
            const firstVariant = variants[0];
            const sellingPrice = Number(
              firstVariant?.sellingPrice ?? rel.basePrice ?? 0
            );
            const mrp = firstVariant?.mrp != null ? Number(firstVariant.mrp) : 0;
            const hasDiscount = mrp > sellingPrice && sellingPrice > 0;
            const discountPct = hasDiscount
              ? Math.round(((mrp - sellingPrice) / mrp) * 100)
              : 0;
            const totalStock = variants.reduce(
              (sum, v) => sum + Number(v.availableStock || 0),
              0
            );

            return (
              <Link
                key={rel.id}
                to={`/product/${rel.slug || rel.id}`}
                className={styles.card}
              >
                <div className={styles.thumbWrap}>
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={rel.name}
                      className={styles.thumbImg}
                      loading="lazy"
                    />
                  ) : (
                    <span className={styles.thumbPlaceholder}>No Photo</span>
                  )}
                </div>

                {rel.brand?.name && (
                  <div className={styles.brandLabel}>{rel.brand.name}</div>
                )}

                <h3 className={styles.titleLink}>{rel.name}</h3>

                <div className={styles.priceLine}>
                  {discountPct > 0 && (
                    <span className={styles.discountText}>-{discountPct}%</span>
                  )}
                  <span className={styles.sellingPrice}>
                    {formatPriceINR(sellingPrice)}
                  </span>
                </div>

                {hasDiscount && (
                  <div className={styles.mrpLine}>
                    M.R.P.:{" "}
                    <span className={styles.mrpValue}>{formatPriceINR(mrp)}</span>
                  </div>
                )}

                <div className={styles.deliveryLine}>
                  Delivery <strong>2–5 days</strong> · Bidar
                </div>

                {variants.length > 0 && totalStock === 0 && (
                  <div className={styles.lowStockNote}>Out of stock</div>
                )}
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          className={styles.navBtn}
          onClick={handleNext}
          disabled={totalPages <= 1}
          aria-label="Next related products"
        >
          <ChevronRight size={18} strokeWidth={2} />
        </button>
      </div>
    </section>
  );
};
