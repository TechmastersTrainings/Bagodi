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
  Instagram,
  Clock,
} from "lucide-react";
import heroBandhgalaSuitImg from "../../assets/hero-bandhgala-suit.jpg";
import heroFestiveSilksImg from "../../assets/hero-festive-silks.jpg";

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
    id: "blazers",
    subheading: "BESPOKE CEREMONIAL SUITING",
    title: "Find Your Signature Style",
    desc: "Discover tailored bandhgalas, fine wool suiting, and royal ceremonial couture from Bidar's premier fashion house.",
    ctaText: "Explore Collection",
    ctaHref: "/catalogue?category=blazers",
    img: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=2400&q=92",
  },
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
    count: "24+ Styles",
    href: "/catalogue?category=mens-wear",
    img: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "Women's Wear",
    count: "36+ Styles",
    href: "/catalogue?category=womens-wear",
    img: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "Silk Sarees",
    count: "18+ Weaves",
    href: "/catalogue?category=sarees",
    img: heroFestiveSilksImg,
  },
  {
    name: "Kidswear",
    count: "16+ Styles",
    href: "/catalogue?category=kids-wear",
    img: "https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "Blazers & Suits",
    count: "12+ Fits",
    href: "/catalogue?category=blazers",
    img: heroBandhgalaSuitImg,
  },
  {
    name: "Festive Deals",
    count: "Up to 40% Off",
    href: "/catalogue?offers=true",
    img: "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=600&q=80",
  },
];

const TESTIMONIALS = [
  {
    quote:
      "The handwoven Kanjivaram silk saree I purchased for my daughter's wedding was breathtaking. The Silk Mark certification gave us 100% confidence. Truly Bidar's proudest fashion landmark.",
    name: "Savitri Kulkarni",
    city: "Bidar Flagship Patron",
  },
  {
    quote:
      "The master tailoring for my bandhgala suit was flawless. Perfect armhole, clean drape, and premium fabric. It rivals bespoke Savile Row tailoring right here in Karnataka.",
    name: "Dr. Rajesh Patil",
    city: "Verified Customer",
  },
  {
    quote:
      "Ordered festive family apparel online and received insured delivery in 48 hours. Pristine packaging with complimentary alteration guarantees. Exceptional service!",
    name: "Pooja Hegde",
    city: "Bengaluru Customer",
  },
];

const INSTAGRAM_POSTS = [
  {
    id: "1",
    img: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=80",
    href: "/catalogue?category=blazers",
  },
  {
    id: "2",
    img: heroFestiveSilksImg,
    href: "/catalogue?category=sarees",
  },
  {
    id: "3",
    img: heroBandhgalaSuitImg,
    href: "/catalogue?category=mens-wear",
  },
  {
    id: "4",
    img: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80",
    href: "/catalogue?category=womens-wear",
  },
  {
    id: "5",
    img: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80",
    href: "/catalogue",
  },
];

export const HomePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeTab, setActiveTab] = useState<"NEW" | "BEST" | "SALE">("NEW");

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
                      <ArrowRight size={18} />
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
                <p className={styles.circleCount}>{cat.count}</p>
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
                alt="Bespoke Suiting & Tailoring"
                className={styles.promoImage}
              />
              <div className={styles.promoOverlay}>
                <span className={styles.promoSubtitle}>MASTER TAILORING SINCE 1968</span>
                <h3 className={styles.promoTitle}>Bespoke Suiting &amp; Blazers</h3>
                <p className={styles.promoDesc}>
                  From boardroom to wedding celebrations: impeccable fits crafted for the modern gentleman.
                </p>
                <Link to="/catalogue?category=blazers" className={styles.promoLink}>
                  <span>Shop Suiting</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>

            <div className={styles.promoCard}>
              <img
                src={heroFestiveSilksImg}
                alt="Pure Silk Mark Sarees"
                className={styles.promoImage}
              />
              <div className={styles.promoOverlay}>
                <span className={styles.promoSubtitle}>AUTHENTIC SILK MARK CERTIFIED</span>
                <h3 className={styles.promoTitle}>Pure Handwoven Sarees</h3>
                <p className={styles.promoDesc}>
                  Handcrafted Kanjeevarams, traditional Banarasi weaves, and bridal silks direct from weavers.
                </p>
                <Link to="/catalogue?category=sarees" className={styles.promoLink}>
                  <span>Shop Sarees</span>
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
                <div className={styles.hotspotBadge}>
                  <div>
                    <div className={styles.hotspotName}>Pure Silk Bridal Weave</div>
                    <div className={styles.hotspotPrice}>₹18,999 · 35% OFF</div>
                  </div>
                  <Link to="/catalogue?offers=true" className={styles.promoLink} style={{ color: "#181818" }}>
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          6. CUSTOMER TESTIMONIALS (Customer Say!)
          ================================================================ */}
      <section className={styles.testimonialsSection}>
        <div className={styles.container}>
          <div className={styles.centerHeadingWrap}>
            <h2 className={styles.sectionHeading}>Customer Say!</h2>
            <p className={styles.centerSubtitle}>
              Our customers adore our products, and we constantly aim to delight them.
            </p>
          </div>
          <div className={styles.testimonialsGrid}>
            {TESTIMONIALS.map((t, idx) => (
              <div key={idx} className={styles.testimonialCard}>
                <div>
                  <div className={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={16} fill="#B8925A" stroke="#B8925A" />
                    ))}
                  </div>
                  <p className={styles.testimonialQuote}>"{t.quote}"</p>
                </div>
                <div className={styles.reviewerMeta}>
                  <div>
                    <h4 className={styles.reviewerName}>{t.name}</h4>
                    <p className={styles.reviewerCity}>{t.city}</p>
                  </div>
                  <span className={styles.verifiedBadge}>Verified Buyer</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================
          7. SHOP INSTAGRAM / LOOKBOOK GALLERY
          ================================================================ */}
      <section className={styles.instagramSection}>
        <div className={styles.container}>
          <div className={styles.centerHeadingWrap}>
            <h2 className={styles.sectionHeading}>Shop Instagram</h2>
            <p className={styles.centerSubtitle}>
              Elevate your wardrobe with fresh finds today! Follow @bagodistore
            </p>
          </div>
          <div className={styles.instaGrid}>
            {INSTAGRAM_POSTS.map((post) => (
              <Link key={post.id} to={post.href} className={styles.instaItem}>
                <img src={post.img} alt="Bagodi Fashion Gallery" className={styles.instaImg} />
                <div className={styles.instaOverlay}>
                  <Instagram size={28} />
                </div>
              </Link>
            ))}
          </div>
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
