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
  RotateCcw,
  Truck,
  Award,
  ShieldCheck,
  Sparkles,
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
    subheading: "AUTHENTIC SILK MARK HERITAGE",
    title: "Pure Handwoven Silks",
    desc: "Exquisite Kanjeevarams, traditional Banarasi weaves, and ceremonial bridal sarees hand-loomed by master artisans.",
    ctaText: "Shop Pure Silks",
    ctaHref: "/catalogue?category=sarees",
    img: heroFestiveSilksImg,
  },
  {
    id: "blazers",
    subheading: "BESPOKE CEREMONIAL SUITING",
    title: "Find Your Signature Style",
    desc: "Discover tailored bandhgalas, fine wool suiting, and royal ceremonial couture from Bidar's premier fashion house.",
    ctaText: "Explore Collection",
    ctaHref: "/catalogue?category=blazers",
    img: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=2400&q=92",
  },
  {
    id: "menswear",
    subheading: "CONTEMPORARY & FESTIVE PRET",
    title: "Royal Menswear Edit",
    desc: "Impeccably tailored suits, kurtas, and luxury ensembles for weddings, galas, and festive family celebrations.",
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

interface ClothingShowcaseItem {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  category: string;
  img: string;
  href: string;
}

const CLOTHING_SHOWCASE_ITEMS: ClothingShowcaseItem[] = [
  {
    id: "attire-1",
    badge: "SILK MARK CERTIFIED",
    title: "Pure Handwoven Kanjeevarams",
    subtitle: "Ceremonial bridal weaves with authentic zari borders & heirloom motifs.",
    category: "Silk Sarees",
    img: heroFestiveSilksImg,
    href: "/catalogue?category=sarees",
  },
  {
    id: "attire-2",
    badge: "BESPOKE MASTER TAILORING",
    title: "Italian Wool Suiting & Bandhgalas",
    subtitle: "Hand-tailored coats, tuxedos & royal bandhgalas for weddings and galas.",
    category: "Bespoke Suiting",
    img: heroBandhgalaSuitImg,
    href: "/catalogue?category=blazers",
  },
  {
    id: "attire-3",
    badge: "ROYAL WEDDING ATTIRE",
    title: "Ceremonial Sherwanis & Kurtas",
    subtitle: "Richly embellished royal ensembles for groom & celebratory festivities.",
    category: "Men's Festive Wear",
    img: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=900&q=85",
    href: "/catalogue?category=mens-wear",
  },
  {
    id: "attire-4",
    badge: "BRIDAL ATTIRE",
    title: "Designer Bridal Lehengas",
    subtitle: "Intricate resham embroidery & heritage handcrafted dupattas.",
    category: "Women's Ethnic Wear",
    img: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85",
    href: "/catalogue?category=womens-wear",
  },
  {
    id: "attire-5",
    badge: "HEIRLOOM SILK WEAVES",
    title: "Handloom Banarasi Silks",
    subtitle: "Exquisite floral jaal & gold zari palla hand-loomed by master artisans.",
    category: "Traditional Sarees",
    img: "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=900&q=85",
    href: "/catalogue?category=sarees",
  },
  {
    id: "attire-6",
    badge: "EVENING & FORMAL ATTIRE",
    title: "Executive Business Suits",
    subtitle: "Precision two-piece and three-piece slim fits crafted for discerning professionals.",
    category: "Men's Suiting",
    img: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85",
    href: "/catalogue?category=blazers",
  },
];

export const HomePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeTab, setActiveTab] = useState<"NEW" | "BEST" | "SALE">("NEW");

  // 3D Perspective Coverflow Showcase State
  const [activeCoverflowIndex, setActiveCoverflowIndex] = useState(1);
  const [isCoverflowHovered, setIsCoverflowHovered] = useState(false);
  const touchStartXRef = React.useRef<number | null>(null);
  const touchEndXRef = React.useRef<number | null>(null);

  const nextCoverflow = useCallback(() => {
    setActiveCoverflowIndex((prev) => (prev + 1) % CLOTHING_SHOWCASE_ITEMS.length);
  }, []);

  const prevCoverflow = useCallback(() => {
    setActiveCoverflowIndex(
      (prev) => (prev - 1 + CLOTHING_SHOWCASE_ITEMS.length) % CLOTHING_SHOWCASE_ITEMS.length
    );
  }, []);

  useEffect(() => {
    if (isCoverflowHovered) return;
    const interval = setInterval(() => {
      nextCoverflow();
    }, 4500);
    return () => clearInterval(interval);
  }, [isCoverflowHovered, nextCoverflow]);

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
      nextCoverflow();
    } else if (diff < -45) {
      prevCoverflow();
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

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

  // Fetch catalogue products
  const { data: catalogueData, isLoading: isCatalogueLoading } = useQuery<PaginatedResponse<Product>>({
    queryKey: ["customer-home-products"],
    queryFn: () => defaultApiClient.get<PaginatedResponse<Product>>("/products?limit=24"),
    staleTime: 60000,
  });

  const products = catalogueData?.items || [];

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
                    <p className={styles.slideDesc}>{slide.desc}</p>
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
              <span className={styles.countdownSubtitle}>LIMITED-TIME FESTIVE DEALS</span>
              <h2 className={styles.countdownTitle}>Limited-Time Deals On!</h2>
              <p className={styles.countdownDesc}>
                Enjoy up to 50% off select handcrafted silks, designer suits, and festive family apparel.
                Complimentary doorstep delivery and master alteration guarantees included.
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
                  Based on <strong>4,820+ verified Google reviews</strong> · Bidar Flagship &amp; Online Store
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
          7. 3D PERSPECTIVE COVERFLOW CLOTHING SHOWCASE
          ================================================================ */}
      <section
        className={styles.coverflowSection}
        aria-label="Signature Clothing Collection"
        onMouseEnter={() => setIsCoverflowHovered(true)}
        onMouseLeave={() => setIsCoverflowHovered(false)}
      >
        <div className={styles.container}>
          <div className={styles.coverflowHeader}>
            <div className={styles.coverflowBadge}>
              <Sparkles size={14} />
              <span>HANDCRAFTED ATTIRE &amp; APPAREL</span>
            </div>
            <h2 className={styles.coverflowTitle}>Signature Clothing Collection</h2>
            <p className={styles.coverflowSubtitle}>
              Discover authentic handwoven silks, bespoke ceremonial bandhgalas, and royal designer ensembles from Bidar's premier fashion house.
            </p>
          </div>
        </div>

        <div
          className={styles.coverflowContainer}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className={styles.coverflowStage}>
            {CLOTHING_SHOWCASE_ITEMS.map((item, idx) => {
              const totalItems = CLOTHING_SHOWCASE_ITEMS.length;
              let offset = (idx - activeCoverflowIndex + totalItems) % totalItems;
              if (offset > totalItems / 2) {
                offset -= totalItems;
              }

              let positionClass = styles.coverflowCardHidden;
              if (offset === 0) positionClass = styles.coverflowCardActive;
              else if (offset === 1) positionClass = styles.coverflowCardNext;
              else if (offset === -1) positionClass = styles.coverflowCardPrev;
              else if (offset === 2) positionClass = styles.coverflowCardNext2;
              else if (offset === -2) positionClass = styles.coverflowCardPrev2;

              const isActive = offset === 0;

              return (
                <div
                  key={item.id}
                  className={`${styles.coverflowCard} ${positionClass}`}
                  onClick={() => {
                    if (!isActive) {
                      setActiveCoverflowIndex(idx);
                    }
                  }}
                  role="button"
                  tabIndex={isActive ? 0 : -1}
                  aria-label={`${item.title} - ${item.category}`}
                >
                  <img
                    src={item.img}
                    alt={item.title}
                    className={styles.coverflowImg}
                    loading={Math.abs(offset) <= 1 ? "eager" : "lazy"}
                  />
                  <div className={styles.coverflowCardGradient} />

                  <div className={styles.coverflowTopTag}>
                    <span>{item.badge}</span>
                  </div>

                  <div className={styles.coverflowCardContent}>
                    <span className={styles.coverflowItemCategory}>{item.category}</span>
                    <h3 className={styles.coverflowItemTitle}>{item.title}</h3>
                    <p className={styles.coverflowItemSubtitle}>{item.subtitle}</p>

                    {isActive ? (
                      <Link to={item.href} className={styles.coverflowCtaBtn}>
                        <span>Explore Attire</span>
                        <ArrowRight size={15} />
                      </Link>
                    ) : (
                      <div className={styles.coverflowTapHint}>
                        <span>View Look</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Carousel Navigation Controls (Arrows & Pill Indicators) */}
        <div className={styles.coverflowControls}>
          <button
            type="button"
            className={styles.coverflowNavBtn}
            onClick={prevCoverflow}
            aria-label="Previous attire"
          >
            <ChevronLeft size={20} />
          </button>

          <div className={styles.coverflowDots}>
            {CLOTHING_SHOWCASE_ITEMS.map((item, dotIdx) => (
              <button
                key={`dot-${item.id}`}
                type="button"
                className={`${styles.coverflowDot} ${
                  dotIdx === activeCoverflowIndex ? styles.coverflowDotActive : ""
                }`}
                onClick={() => setActiveCoverflowIndex(dotIdx)}
                aria-label={`Go to ${item.title}`}
              />
            ))}
          </div>

          <button
            type="button"
            className={styles.coverflowNavBtn}
            onClick={nextCoverflow}
            aria-label="Next attire"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </section>

      {/* ================================================================
          8. TRUST & FEATURE HIGHLIGHTS (tf-sw-iconbox)
          ================================================================ */}
      <section className={styles.trustSection}>
        <div className={styles.container}>
          <div className={styles.trustGrid}>
            <div className={styles.trustItem}>
              <div className={styles.trustIconCircle}>
                <RotateCcw size={24} />
              </div>
              <h4 className={styles.trustTitle}>14-Day Alterations</h4>
              <p className={styles.trustDesc}>
                Risk-free shopping with complimentary fitting &amp; easy alterations.
              </p>
            </div>

            <div className={styles.trustItem}>
              <div className={styles.trustIconCircle}>
                <Truck size={24} />
              </div>
              <h4 className={styles.trustTitle}>Free Insured Shipping</h4>
              <p className={styles.trustDesc}>
                Fast, secure doorstep delivery across India on prepaid orders above ₹999.
              </p>
            </div>

            <div className={styles.trustItem}>
              <div className={styles.trustIconCircle}>
                <ShieldCheck size={24} />
              </div>
              <h4 className={styles.trustTitle}>100% Silk Mark Certified</h4>
              <p className={styles.trustDesc}>
                Every silk saree carries the Government of India authentic Silk Mark.
              </p>
            </div>

            <div className={styles.trustItem}>
              <div className={styles.trustIconCircle}>
                <Award size={24} />
              </div>
              <h4 className={styles.trustTitle}>Bidar Flagship Since 1968</h4>
              <p className={styles.trustDesc}>
                Serving three generations of families with uncompromising quality and trust.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
