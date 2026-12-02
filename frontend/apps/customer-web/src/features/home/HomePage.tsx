import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import styles from "./HomePage.module.css";
import { ProductCard } from "../catalogue/components/ProductCard";
import { defaultApiClient } from "@bagodi/api-client";
import { useAuth } from "@bagodi/authentication";
import { Product, PaginatedResponse } from "@bagodi/shared-types";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Star,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";
import heroBandhgalaSuitImg from "../../assets/hero-bandhgala-suit.jpg";
import heroFestiveSilksImg from "../../assets/hero-festive-silks.jpg";

const GoogleIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: "inline-block", verticalAlign: "middle" }}>
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.16 0 9.97 0 12c0 2.03.45 3.84 1.25 5.42l4.03-3.15z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
    />
  </svg>
);

interface SlideData {
  id: string;
  subheading: string;
  title: string;
  desc: string;
  ctaText: string;
  ctaHref: string;
  img: string;
}

const HERO_SLIDES: SlideData[] = [
  {
    id: "silks",
    subheading: "SILK MARK CERTIFIED",
    title: "Pure Handwoven Silks",
    desc: "",
    ctaText: "Shop Silks",
    ctaHref: "/catalogue?category=sarees",
    img: heroFestiveSilksImg,
  },
  {
    id: "blazers",
    subheading: "BESPOKE SUITING",
    title: "Tailored Suits & Bandhgalas",
    desc: "",
    ctaText: "Explore Collection",
    ctaHref: "/catalogue?category=blazers",
    img: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=2400&q=92",
  },
  {
    id: "menswear",
    subheading: "FESTIVE MENSWEAR",
    title: "Royal Menswear Edit",
    desc: "",
    ctaText: "Shop Menswear",
    ctaHref: "/catalogue?category=mens-wear",
    img: heroBandhgalaSuitImg,
  },
];

const CIRCLE_CATEGORIES = [
  {
    name: "Men's Wear",
    href: "/catalogue?category=mens-wear",
    img: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "Women's Wear",
    href: "/catalogue?category=womens-wear",
    img: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "Silk Sarees",
    href: "/catalogue?category=sarees",
    img: heroFestiveSilksImg,
  },
  {
    name: "Kidswear",
    href: "/catalogue?category=kids-wear",
    img: "https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "Blazers & Suits",
    href: "/catalogue?category=blazers",
    img: heroBandhgalaSuitImg,
  },
  {
    name: "Festive Deals",
    href: "/catalogue?offers=true",
    img: "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=600&q=80",
  },
];

interface GoogleReview {
  id: string;
  authorName: string;
  authorCity: string;
  avatarBg: string;
  avatarInitial: string;
  rating: number;
  relativeTime: string;
  reviewText: string;
  serviceType: string;
}

const GOOGLE_REVIEWS: GoogleReview[] = [
  {
    id: "gr-1",
    authorName: "Dr. Savitri Patil",
    authorCity: "Bidar Flagship Patron",
    avatarBg: "#8E24AA",
    avatarInitial: "S",
    rating: 5,
    relativeTime: "1 week ago",
    reviewText:
      "Visited the Bagodi Flagship Mall in Bidar for my daughter's wedding bridal shopping. The authentic Silk Mark certified Kanjeevarams and Banarasi weaves are truly unmatched in Karnataka. Exceptional staff patience and royal hospitality!",
    serviceType: "Pure Silk Sarees & Bridal",
  },
  {
    id: "gr-2",
    authorName: "Rajeshwari Hegde",
    authorCity: "Bengaluru Customer",
    avatarBg: "#0288D1",
    avatarInitial: "R",
    rating: 5,
    relativeTime: "2 weeks ago",
    reviewText:
      "Ordered online to Bangalore and received insured doorstep delivery in 48 hours. Pristine packaging with tamper-proof seal and authentic Silk Mark hologram. The fabric quality and zari work exceeded expectations.",
    serviceType: "Online Store Delivery",
  },
  {
    id: "gr-3",
    authorName: "Adv. Siddharth Biradar",
    authorCity: "Hyderabad Patron",
    avatarBg: "#2E7D32",
    avatarInitial: "S",
    rating: 5,
    relativeTime: "3 weeks ago",
    reviewText:
      "Got custom bandhgala suiting and ceremonial Nehru jackets tailored for a family wedding reception. Flawless shoulder drape and bespoke armhole fitting that rivals Savile Row. Bagodi continues to be Karnataka's finest fashion landmark.",
    serviceType: "Bespoke Suiting & Tailoring",
  },
];

interface HangerRackItem {
  id: string;
  title: string;
  category: string;
  price: number;
  mrp?: number;
  img: string;
  href: string;
}

export const HomePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeTab, setActiveTab] = useState<"NEW" | "BEST" | "SALE">("NEW");

  // Hanger Rail Collection State (hover-to-center navigation)
  const [activeHangerIndex, setActiveHangerIndex] = useState(0);
  const [arrowHoverDir, setArrowHoverDir] = useState<"prev" | "next" | null>(null);
  const lastHoverShiftAtRef = React.useRef<number>(0);
  const lastHoverPointRef = React.useRef<{ x: number; y: number } | null>(null);
  const touchStartXRef = React.useRef<number | null>(null);
  const touchEndXRef = React.useRef<number | null>(null);

  // Auto advance hero slideshow every 6s
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  // Countdown timer calculation
  const [timeLeft, setTimeLeft] = useState({
    days: "08",
    hours: "14",
    mins: "32",
    secs: "45",
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      const diff = Math.max(0, endOfDay.getTime() - now.getTime());

      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / 1000 / 60) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      setTimeLeft({
        days: "05",
        hours: String(hours).padStart(2, "0"),
        mins: String(mins).padStart(2, "0"),
        secs: String(secs).padStart(2, "0"),
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch catalogue products (used across tabs & live hanger collection)
  const { data: catalogueData, isLoading: isCatalogueLoading } = useQuery<PaginatedResponse<Product> | Product[]>({
    queryKey: ["customer-home-products"],
    queryFn: () => defaultApiClient.get<PaginatedResponse<Product> | Product[]>("/products?limit=24"),
    staleTime: 60000,
  });

  const products: Product[] = useMemo(() => {
    if (Array.isArray(catalogueData)) return catalogueData;
    if (Array.isArray(catalogueData?.items)) return catalogueData.items;
    return [];
  }, [catalogueData]);

  // Live products for "Signature Clothing Collection" Hanger Rack
  const hangerItems: HangerRackItem[] = useMemo(() => {
    const withPhotos = [...products]
      .filter((p) => Boolean(p.images?.[0]?.url || (p as any).imageUrl))
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      )
      .slice(0, 8);

    return withPhotos.map((p) => {
      const v = p.variants?.[0];
      const price = Number(v?.sellingPrice ?? p.basePrice ?? 0);
      const mrp = v?.mrp != null ? Number(v.mrp) : undefined;
      return {
        id: p.id,
        title: p.name,
        category: p.category?.name || p.brand?.name || "Bagodi Collection",
        price,
        mrp: mrp && mrp > price ? mrp : undefined,
        img: p.images?.[0]?.url || (p as any).imageUrl || "",
        href: `/product/${p.slug || p.id}`,
      };
    });
  }, [products]);

  const hangerCount = hangerItems.length;
  const safeActiveHangerIndex = hangerCount > 0 ? activeHangerIndex % hangerCount : 0;

  const nextHanger = useCallback(() => {
    if (hangerCount <= 1) return;
    lastHoverShiftAtRef.current = Date.now();
    setActiveHangerIndex((prev) => (prev + 1) % hangerCount);
  }, [hangerCount]);

  const prevHanger = useCallback(() => {
    if (hangerCount <= 1) return;
    lastHoverShiftAtRef.current = Date.now();
    setActiveHangerIndex((prev) => (prev - 1 + hangerCount) % hangerCount);
  }, [hangerCount]);

  const handleHangerHover = useCallback(
    (idx: number, clientX?: number, clientY?: number) => {
      if (idx === safeActiveHangerIndex) return;
      const now = Date.now();
      if (now - lastHoverShiftAtRef.current < 460) return;

      if (clientX !== undefined && clientY !== undefined && lastHoverPointRef.current) {
        const dist = Math.hypot(clientX - lastHoverPointRef.current.x, clientY - lastHoverPointRef.current.y);
        if (dist < 10) return;
      }

      lastHoverShiftAtRef.current = now;
      if (clientX !== undefined && clientY !== undefined) {
        lastHoverPointRef.current = { x: clientX, y: clientY };
      }
      setActiveHangerIndex(idx);
    },
    [safeActiveHangerIndex]
  );

  // Continuous gentle slide while hovering Left / Right arrow buttons
  useEffect(() => {
    if (!arrowHoverDir || hangerCount <= 1) return;
    const timer = setInterval(() => {
      if (arrowHoverDir === "next") nextHanger();
      else prevHanger();
    }, 700);
    return () => clearInterval(timer);
  }, [arrowHoverDir, hangerCount, nextHanger, prevHanger]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current === null || touchEndXRef.current === null) return;
    const diff = touchStartXRef.current - touchEndXRef.current;
    if (diff > 45) {
      nextHanger();
    } else if (diff < -45) {
      prevHanger();
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  // Fetch wishlist
  const { data: wishlistItems = [] } = useQuery<{ productId: string }[]>({
    queryKey: ["customer-wishlist"],
    queryFn: () => defaultApiClient.get<{ productId: string }[]>("/wishlist"),
    enabled: isAuthenticated,
    retry: false,
  });
  const wishlistedIds = useMemo(() => new Set(wishlistItems.map((item) => item.productId)), [wishlistItems]);

  const toggleWishlistMutation = useMutation({
    mutationFn: async (productId: string) => {
      if (wishlistedIds.has(productId)) {
        await defaultApiClient.delete(`/wishlist/items/${productId}`);
      } else {
        await defaultApiClient.post(`/wishlist/items/${productId}`, {});
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-wishlist"] });
    },
  });

  // Filtered products for active tab
  const displayedProducts = useMemo(() => {
    if (!products.length) return [];
    if (activeTab === "NEW") {
      return [...products].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()).slice(0, 8);
    }
    if (activeTab === "BEST") {
      return products.slice(0, 8);
    }
    // SALE / Deals
    const discounted = products.filter((p) => {
      const v = p.variants?.[0];
      return v && v.mrp && Number(v.mrp) > Number(v.sellingPrice);
    });
    return (discounted.length >= 4 ? discounted : products).slice(0, 8);
  }, [products, activeTab]);

  return (
    <div className={styles.homePage}>
      {/* ================================================================
          1. HERO SLIDESHOW (tf-slideshow slider-default)
          ================================================================ */}
      <section className={styles.slideshowSection} aria-label="Hero Slideshow">
        <div className={styles.slidesWrapper}>
          {HERO_SLIDES.map((slide, idx) => (
            <div
              key={slide.id}
              className={`${styles.slideItem} ${idx === activeSlide ? styles.slideItemActive : ""}`}
            >
              <img src={slide.img} alt={slide.title} className={styles.slideImage} />
              <div className={styles.slideOverlay} />
              <div className={styles.container}>
                <div className={styles.slideContentContainer}>
                  <div className={styles.slideContent}>
                    <span className={styles.slideSubheading}>{slide.subheading}</span>
                    <h1 className={styles.slideTitle}>{slide.title}</h1>
                    {slide.desc && <p className={styles.slideDesc}>{slide.desc}</p>}
                    <Link to={slide.ctaHref} className={styles.slideCtaBtn}>
                      <span>{slide.ctaText}</span>
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Slideshow Controls */}
        <div className={styles.sliderControls}>
          <div className={styles.container}>
            <div className={styles.controlsInner}>
              <div className={styles.dotsWrapper}>
                {HERO_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    className={`${styles.dotBtn} ${idx === activeSlide ? styles.dotBtnActive : ""}`}
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Slide ${idx + 1}`}
                  />
                ))}
              </div>
              <div className={styles.arrowsWrapper}>
                <button
                  type="button"
                  className={styles.arrowBtn}
                  onClick={() => setActiveSlide((prev) => (prev === 0 ? HERO_SLIDES.length - 1 : prev - 1))}
                  aria-label="Previous Slide"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  className={styles.arrowBtn}
                  onClick={() => setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)}
                  aria-label="Next Slide"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          2. CIRCLE CATEGORIES (flat-spacing-2 pb_0)
          ================================================================ */}
      <section className={styles.categoriesSection}>
        <div className={styles.container}>
          <div className={styles.sectionHeaderRow}>
            <h2 className={styles.sectionHeading}>Categories you might like</h2>
            <Link to="/catalogue" className={styles.viewAllLink}>
              View All Collection
            </Link>
          </div>
          <div className={styles.circlesTrack}>
            {CIRCLE_CATEGORIES.map((cat) => (
              <Link key={cat.name} to={cat.href} className={styles.circleCard}>
                <div className={styles.circleImgWrap}>
                  <img src={cat.img} alt={cat.name} className={styles.circleImg} />
                </div>
                <h3 className={styles.circleTitle}>{cat.name}</h3>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================
          3. TABBED PRODUCTS (flat-spacing-3)
          ================================================================ */}
      <section className={styles.tabbedSection}>
        <div className={styles.container}>
          <div className={styles.tabsNav} role="tablist">
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === "NEW" ? styles.tabBtnActive : ""}`}
              onClick={() => setActiveTab("NEW")}
              role="tab"
              aria-selected={activeTab === "NEW"}
            >
              New Arrivals
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === "BEST" ? styles.tabBtnActive : ""}`}
              onClick={() => setActiveTab("BEST")}
              role="tab"
              aria-selected={activeTab === "BEST"}
            >
              Best Seller
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === "SALE" ? styles.tabBtnActive : ""}`}
              onClick={() => setActiveTab("SALE")}
              role="tab"
              aria-selected={activeTab === "SALE"}
            >
              On Sale
            </button>
          </div>

          {isCatalogueLoading ? (
            <div className={styles.skeletonGrid}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className={styles.skeletonCardItem}>
                  <div className={styles.skeletonImg} />
                  <div className={styles.skeletonText}>
                    <div className={styles.skeletonLine} style={{ width: "60%" }} />
                    <div className={styles.skeletonLine} style={{ width: "85%" }} />
                    <div className={styles.skeletonLine} style={{ width: "40%" }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.productsGrid}>
              {displayedProducts.map((prod) => (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  isWishlisted={wishlistedIds.has(prod.id)}
                  onWishlistToggle={(id) => toggleWishlistMutation.mutate(id)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ================================================================
          4. TWO-COLUMN EDITORIAL PROMO BANNERS (tf-grid-layout md-col-2)
          ================================================================ */}
      <section className={styles.promoSection}>
        <div className={styles.container}>
          <div className={styles.promoGrid}>
            <div className={styles.promoCard}>
              <img
                src={heroBandhgalaSuitImg}
                alt="Bespoke Suiting"
                className={styles.promoImage}
              />
              <div className={styles.promoOverlay}>
                <h3 className={styles.promoTitle}>Bespoke Suiting</h3>
                <Link to="/catalogue?category=blazers" className={styles.promoLink}>
                  <span>Shop Now</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>

            <div className={styles.promoCard}>
              <img
                src={heroFestiveSilksImg}
                alt="Handwoven Silks"
                className={styles.promoImage}
              />
              <div className={styles.promoOverlay}>
                <h3 className={styles.promoTitle}>Handwoven Silks</h3>
                <Link to="/catalogue?category=sarees" className={styles.promoLink}>
                  <span>Shop Now</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          5. COUNTDOWN DEALS BANNER (flat-countdown-banner)
          ================================================================ */}
      <section className={styles.countdownSection}>
        <div className={styles.container}>
          <div className={styles.countdownGrid}>
            <div className={styles.countdownLeft}>
              <h2 className={styles.countdownTitle}>Festive Offers</h2>
              <p className={styles.countdownDesc}>
                Up to 50% off selected collections.
              </p>
              <div className={styles.countdownBoxes}>
                <div className={styles.timeBox}>
                  <span className={styles.timeNumber}>{timeLeft.days}</span>
                  <span className={styles.timeLabel}>Days</span>
                </div>
                <div className={styles.timeBox}>
                  <span className={styles.timeNumber}>{timeLeft.hours}</span>
                  <span className={styles.timeLabel}>Hours</span>
                </div>
                <div className={styles.timeBox}>
                  <span className={styles.timeNumber}>{timeLeft.mins}</span>
                  <span className={styles.timeLabel}>Mins</span>
                </div>
                <div className={styles.timeBox}>
                  <span className={styles.timeNumber}>{timeLeft.secs}</span>
                  <span className={styles.timeLabel}>Secs</span>
                </div>
              </div>
              <Link to="/catalogue?offers=true" className={styles.countdownBtn}>
                <span>Shop The Sale</span>
                <ArrowRight size={16} />
              </Link>
            </div>

            <div className={styles.countdownRight}>
              <div className={styles.countdownImgCard}>
                <img
                  src={heroFestiveSilksImg}
                  alt="Special Festive Offer"
                  className={styles.countdownImg}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          6. GOOGLE REVIEWS (Google Verified Customer Feedback)
          ================================================================ */}
      <section className={styles.googleReviewsSection} aria-label="Google Customer Reviews">
        <div className={styles.container}>
          <div className={styles.googleHeaderRow}>
            <div className={styles.googleBadgeGroup}>
              <div className={styles.googleIconCircle}>
                <GoogleIcon size={26} />
              </div>
              <div>
                <div className={styles.googleRatingRow}>
                  <span className={styles.googleRatingNum}>4.9</span>
                  <div className={styles.googleStars}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={18} fill="#FBBC05" stroke="#FBBC05" />
                    ))}
                  </div>
                </div>
                <p className={styles.googleRatingMeta}>
                  <strong>4,820+ verified Google reviews</strong>
                </p>
              </div>
            </div>
            <a
              href="https://maps.google.com/?q=Bagodi+Bidar"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.googleWriteReviewBtn}
            >
              <span>View Google Reviews</span>
              <ArrowUpRight size={16} />
            </a>
          </div>

          <div className={styles.googleReviewsGrid}>
            {GOOGLE_REVIEWS.map((rev) => (
              <div key={rev.id} className={styles.googleReviewCard}>
                <div className={styles.googleCardTop}>
                  <div className={styles.googleAvatar} style={{ backgroundColor: rev.avatarBg }}>
                    {rev.avatarInitial}
                  </div>
                  <div className={styles.googleReviewerInfo}>
                    <div className={styles.googleReviewerNameRow}>
                      <h4 className={styles.googleReviewerName}>{rev.authorName}</h4>
                      <span title="Verified Customer on Google" className={styles.googleVerifiedIconWrap}>
                        <CheckCircle2 size={15} className={styles.googleVerifiedIcon} />
                      </span>
                    </div>
                    <span className={styles.googleAuthorCity}>{rev.authorCity}</span>
                  </div>
                  <div className={styles.googleCardLogo}>
                    <GoogleIcon size={18} />
                  </div>
                </div>

                <div className={styles.googleCardStarsRow}>
                  <div className={styles.googleCardStars}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={15} fill="#FBBC05" stroke="#FBBC05" />
                    ))}
                  </div>
                  <span className={styles.googleReviewTime}>{rev.relativeTime}</span>
                </div>

                <p className={styles.googleReviewText}>"{rev.reviewText}"</p>

                <div className={styles.googleServiceTag}>
                  <span>Verified Purchase: </span>
                  <strong>{rev.serviceType}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================
          7. SIGNATURE CLOTHING COLLECTION — LIVE PRODUCT HANGER RACK
          ================================================================ */}
      {(isCatalogueLoading || hangerItems.length > 0) && (
        <section
          className={styles.coverflowSection}
          aria-label="Signature Clothing Collection"
        >
          <div className={styles.container}>
            <div className={styles.coverflowHeader}>
              <h2 className={styles.coverflowTitle}>Signature Clothing Collection</h2>
            </div>
          </div>

          <div
            className={styles.hangerShowcaseWrap}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {/* Overhead Brass / Gunmetal Garment Rail */}
            <div className={styles.hangerRailBar} aria-hidden="true">
              <span className={styles.railMountLeft} />
              <span className={styles.railMountRight} />
            </div>

            {isCatalogueLoading && hangerItems.length === 0 ? (
              <div className={styles.hangerStage}>
                <div className={`${styles.hangerUnit} ${styles.hangerUnitActive}`}>
                  <div className={styles.hangerHookSkeleton} />
                  <div className={styles.skeletonImg} style={{ width: "100%", height: "440px", borderRadius: "14px" }} />
                </div>
              </div>
            ) : (
              <div className={styles.hangerStage}>
                {hangerItems.map((item, idx) => {
                  let offset = (idx - safeActiveHangerIndex + hangerCount) % hangerCount;
                  if (offset > hangerCount / 2) {
                    offset -= hangerCount;
                  }

                  let positionClass = styles.hangerUnitHidden;
                  if (offset === 0) positionClass = styles.hangerUnitActive;
                  else if (offset === 1 && hangerCount >= 2) positionClass = styles.hangerUnitNext;
                  else if (offset === -1 && hangerCount >= 3) positionClass = styles.hangerUnitPrev;
                  else if (offset === 2 && hangerCount >= 4) positionClass = styles.hangerUnitNext2;
                  else if (offset === -2 && hangerCount >= 5) positionClass = styles.hangerUnitPrev2;

                  const isActive = offset === 0;

                  return (
                    <div
                      key={item.id}
                      className={`${styles.hangerUnit} ${positionClass}`}
                      onMouseEnter={() => {
                        lastHoverPointRef.current = null;
                        handleHangerHover(idx);
                      }}
                      onMouseMove={(e) => handleHangerHover(idx, e.clientX, e.clientY)}
                      onClick={() => {
                        if (!isActive) {
                          lastHoverShiftAtRef.current = Date.now();
                          setActiveHangerIndex(idx);
                        }
                      }}
                      role="button"
                      tabIndex={isActive ? 0 : -1}
                      aria-label={`${item.title} - ${item.category}`}
                    >
                      {/* Sculpted Brass Hook + Wood Boutique Coat Hanger */}
                      <div className={styles.hangerFixture} aria-hidden="true">
                        <svg viewBox="0 0 260 66" className={styles.hangerSvg} fill="none">
                          {/* Metal hook gripping the overhead rail */}
                          <path
                            d="M130 2 C121 2 117 9 122 15 C126 19 130 22 130 28"
                            stroke="#B8925A"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                          />
                          <circle cx="130" cy="29" r="3.5" fill="#D4B483" stroke="#7A5B28" strokeWidth="1.2" />
                          {/* Contoured walnut/brass coat hanger body */}
                          <path
                            d="M130 30 C108 32 52 50 18 59 C11 61 12 65 20 65 L240 65 C248 65 249 61 242 59 C208 50 152 32 130 30 Z"
                            fill="url(#bagodiHangerWood)"
                            stroke="#7A5B28"
                            strokeWidth="1.5"
                          />
                          {/* Brass garment clips connecting to top corners */}
                          <rect x="44" y="61" width="12" height="5" rx="1.5" fill="#C5A15B" />
                          <rect x="204" y="61" width="12" height="5" rx="1.5" fill="#C5A15B" />
                          <defs>
                            <linearGradient id="bagodiHangerWood" x1="18" y1="30" x2="242" y2="65" gradientUnits="userSpaceOnUse">
                              <stop offset="0%" stopColor="#4A3525" />
                              <stop offset="50%" stopColor="#7C593C" />
                              <stop offset="100%" stopColor="#3B291C" />
                            </linearGradient>
                          </defs>
                        </svg>
                      </div>

                      {/* Hanging Apparel Display Card */}
                      <div className={styles.hangerGarmentCard}>
                        <img
                          src={item.img}
                          alt={item.title}
                          className={styles.hangerGarmentImg}
                          loading="eager"
                        />
                        <div className={styles.coverflowCardGradient} />

                        <div className={styles.hangerPriceTag}>
                          <span>₹{item.price.toLocaleString("en-IN")}</span>
                          {item.mrp && (
                            <span className={styles.hangerMrpStrike}>
                              ₹{item.mrp.toLocaleString("en-IN")}
                            </span>
                          )}
                        </div>

                        <div className={styles.coverflowCardContent}>
                          <span className={styles.coverflowItemCategory}>{item.category}</span>
                          <h3 className={styles.coverflowItemTitle}>{item.title}</h3>

                          {isActive ? (
                            <Link to={item.href} className={styles.coverflowCtaBtn}>
                              <span>Shop Now</span>
                              <ArrowRight size={15} />
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {hangerCount > 1 && (
            <div className={styles.coverflowControls}>
              <button
                type="button"
                className={styles.coverflowNavBtn}
                onMouseEnter={() => {
                  prevHanger();
                  setArrowHoverDir("prev");
                }}
                onMouseLeave={() => setArrowHoverDir(null)}
                onClick={prevHanger}
                aria-label="Previous garment"
              >
                <ChevronLeft size={20} />
              </button>

              <div className={styles.coverflowDots}>
                {hangerItems.map((item, dotIdx) => (
                  <button
                    key={`dot-${item.id}`}
                    type="button"
                    className={`${styles.coverflowDot} ${
                      dotIdx === safeActiveHangerIndex ? styles.coverflowDotActive : ""
                    }`}
                    onMouseEnter={() => {
                      lastHoverShiftAtRef.current = Date.now();
                      setActiveHangerIndex(dotIdx);
                    }}
                    onClick={() => {
                      lastHoverShiftAtRef.current = Date.now();
                      setActiveHangerIndex(dotIdx);
                    }}
                    aria-label={`Select ${item.title}`}
                  />
                ))}
              </div>

              <button
                type="button"
                className={styles.coverflowNavBtn}
                onMouseEnter={() => {
                  nextHanger();
                  setArrowHoverDir("next");
                }}
                onMouseLeave={() => setArrowHoverDir(null)}
                onClick={nextHanger}
                aria-label="Next garment"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
