import React, { useState, useEffect, useRef } from "react";
import styles from "./ProductGallery.module.css";
import { ProductImage } from "@bagodi/shared-types";
import { Search } from "lucide-react";

export interface ProductGalleryProps {
  images: ProductImage[];
  productName: string;
}

const LENS_SIZE = 160;
const ZOOM_SCALE = 2.4;

export const ProductGallery: React.FC<ProductGalleryProps> = ({ images, productName }) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [isZooming, setIsZooming] = useState<boolean>(false);
  const [zoomState, setZoomState] = useState<{
    bgPosX: number;
    bgPosY: number;
    lensLeft: number;
    lensTop: number;
    imgWidth: number;
    imgHeight: number;
    offsetLeft: number;
    offsetTop: number;
  }>({
    bgPosX: 50,
    bgPosY: 50,
    lensLeft: 0,
    lensTop: 0,
    imgWidth: 0,
    imgHeight: 0,
    offsetLeft: 0,
    offsetTop: 0,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setSelectedIndex(0);
    setIsZooming(false);
  }, [productName, images.length]);

  const hasMultiple = images.length > 1;
  const activeImage = images[selectedIndex] || images[0];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const stageEl = stageRef.current;
    const imgEl = imgRef.current;
    if (!stageEl || !imgEl || !activeImage?.url || !imgEl.complete || imgEl.naturalWidth === 0) {
      return;
    }

    // Disable hover flyout on touch / coarse pointer devices
    if (typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches) {
      return;
    }

    const stageRect = stageEl.getBoundingClientRect();
    const imgRect = imgEl.getBoundingClientRect();
    if (imgRect.width <= 0 || imgRect.height <= 0) return;

    // Ignore cursor outside the rendered garment image frame
    if (
      e.clientX < imgRect.left ||
      e.clientX > imgRect.right ||
      e.clientY < imgRect.top ||
      e.clientY > imgRect.bottom
    ) {
      setIsZooming(false);
      return;
    }

    const relX = e.clientX - imgRect.left;
    const relY = e.clientY - imgRect.top;

    const halfW = Math.min(LENS_SIZE / 2, imgRect.width / 2);
    const halfH = Math.min(LENS_SIZE / 2, imgRect.height / 2);

    const clampedCenterX = Math.max(halfW, Math.min(imgRect.width - halfW, relX));
    const clampedCenterY = Math.max(halfH, Math.min(imgRect.height - halfH, relY));

    const denomX = Math.max(1, imgRect.width - 2 * halfW);
    const denomY = Math.max(1, imgRect.height - 2 * halfH);

    const bgPosX = ((clampedCenterX - halfW) / denomX) * 100;
    const bgPosY = ((clampedCenterY - halfH) / denomY) * 100;

    setZoomState({
      bgPosX: Math.max(0, Math.min(100, bgPosX)),
      bgPosY: Math.max(0, Math.min(100, bgPosY)),
      lensLeft: imgRect.left - stageRect.left + clampedCenterX - halfW,
      lensTop: imgRect.top - stageRect.top + clampedCenterY - halfH,
      imgWidth: imgRect.width,
      imgHeight: imgRect.height,
      offsetLeft: imgRect.left - stageRect.left,
      offsetTop: imgRect.top - stageRect.top,
    });
    setIsZooming(true);
  };

  const handleMouseLeave = () => {
    setIsZooming(false);
  };

  return (
    <div className={`${styles.galleryRoot} ${!hasMultiple ? styles.gallerySingle : ""}`}>
      {/* Thumbnails */}
      {hasMultiple && (
        <div className={styles.thumbnailsList}>
          {images.map((img, idx) => (
            <button
              key={img.id || idx}
              type="button"
              className={`${styles.thumbButton} ${selectedIndex === idx ? styles.thumbActive : ""}`}
              onClick={() => setSelectedIndex(idx)}
              onMouseEnter={() => setSelectedIndex(idx)}
              aria-label={`View photo ${idx + 1}`}
            >
              <img src={img.url} alt={`Thumbnail ${idx + 1}`} className={styles.thumbImg} />
            </button>
          ))}
        </div>
      )}

      {/* Main Focus Viewport + Amazon-Style Fabric Hover Zoom */}
      <div className={styles.stageWrapper}>
        <div
          ref={stageRef}
          className={`${styles.mainStage} ${isZooming ? styles.mainStageZooming : ""}`}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          data-testid="product-main-stage"
        >
          {activeImage?.url ? (
            <>
              <img
                ref={imgRef}
                src={activeImage.url}
                alt={activeImage.altText || productName}
                className={styles.mainImage}
                style={
                  isZooming
                    ? {
                        transformOrigin: `${zoomState.bgPosX}% ${zoomState.bgPosY}%`,
                      }
                    : undefined
                }
              />

              {!isZooming && (
                <span className={styles.zoomHintBadge} aria-hidden="true">
                  <Search size={12} /> Hover to inspect fabric
                </span>
              )}

              {isZooming && (
                <div
                  className={styles.zoomLens}
                  aria-hidden="true"
                  style={{
                    width: Math.min(LENS_SIZE, zoomState.imgWidth),
                    height: Math.min(LENS_SIZE, zoomState.imgHeight),
                    left: zoomState.lensLeft,
                    top: zoomState.lensTop,
                  }}
                />
              )}
            </>
          ) : (
            <div className={styles.placeholderStage}>BAGODI COUTURE</div>
          )}
        </div>

        {/* Amazon-style Desktop Flyout Zoom Preview Pane */}
        {isZooming && activeImage?.url && (
          <div
            className={styles.zoomFlyoutPane}
            data-testid="product-zoom-flyout"
            aria-hidden="true"
            style={{
              backgroundImage: `url("${activeImage.url}")`,
              backgroundSize: `${zoomState.imgWidth * ZOOM_SCALE}px ${zoomState.imgHeight * ZOOM_SCALE}px`,
              backgroundPosition: `${zoomState.bgPosX}% ${zoomState.bgPosY}%`,
            }}
          >
            <span className={styles.zoomFlyoutLabel}>Fabric &amp; Weave Zoom ({ZOOM_SCALE}x)</span>
          </div>
        )}
      </div>
    </div>
  );
};
