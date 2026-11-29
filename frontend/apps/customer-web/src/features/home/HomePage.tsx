import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import styles from "./HomePage.module.css";
import { Button, SkeletonCard, EmptyState, ApiErrorCard } from "@bagodi/shared-components";
import { defaultApiClient } from "@bagodi/api-client";
import { useAuth } from "@bagodi/authentication";
import { Product, PaginatedResponse } from "@bagodi/shared-types";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ShieldCheck,
  Award,
  RotateCcw,
  Headphones,
  ShoppingBag,
  Heart,
  Star,
  Sparkles,
  MapPin,
  Clock,
  Phone,
  CheckCircle2,
} from "lucide-react";
import { formatPriceINR } from "@bagodi/utilities";
import heroBandhgalaSuitImg from "../../assets/hero-bandhgala-suit.jpg";
import heroFestiveSilksImg from "../../assets/hero-festive-silks.jpg";

const HERO_SLIDES = [
  {
    id: "blazers",
    superTitle: "BESPOKE CEREMONIAL ATELIER",
    title: "Raymond Royal Blazers",
    subtitle: "Bespoke Suiting & Fine Unstitched Fabrics",
    ctaText: "Discover Blazers",
    ctaHref: "/catalogue?category=blazers",
    img: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=2400&q=92",
    imgPosition: "center 24%",
    alt: "Bagodi Royal Blazers and Suiting",
  },
  {
    id: "festive-silks",
    superTitle: "THE NEW SEASON",
    title: "Festive Silk Couture",
    subtitle: "Handwoven Kanjeevaram & Banarasi Weaves",
    ctaText: "Shop The Collection",
    ctaHref: "/catalogue?category=sarees",
    img: heroFestiveSilksImg,
    imgPosition: "center 35%",
    alt: "Bagodi Festive Silk Sarees Boutique Display",
  },
  {
    id: "mens-wear",
    superTitle: "CONTEMPORARY FORMAL PRET",
    title: "Royal Menswear Edit",
    subtitle: "Tailored Suits, Waistcoats & Ceremonial Wear",
    ctaText: "Shop Menswear",
    ctaHref: "/catalogue?category=mens-wear",
    img: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=2400&q=92",
    imgPosition: "center 28%",
    alt: "Bagodi Royal Menswear Edit",
  },
  {
    id: "bandhgala-atelier",
    superTitle: "HERITAGE CEREMONIAL ATELIER",
    title: "Royal Bandhgala Edit",
    subtitle: "Handcrafted Silk Suiting & Regal Tailoring",
    ctaText: "Explore Ethnic Suiting",
    ctaHref: "/catalogue?offers=true",
    img: heroBandhgalaSuitImg,
    imgPosition: "center 22%",
    alt: "Bagodi Tailored Emerald Bandhgala Suit",
  },
];

interface StorefrontReview {
  id: string;
  customerName: string;
  comment: string;
  rating: number;
  sourceLabel?: string;
  sourceUrl?: string;
}

const BRAND_LETTERS = ["B", "A", "G", "O", "D", "I"];
const WELCOMES_LETTERS = ["W", "E", "L", "C", "O", "M", "E", "S"];
const YOU_LETTERS = ["Y", "O", "U"];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const homeRootRef = useRef<HTMLDivElement>(null);
  const [loadedImgIds, setLoadedImgIds] = useState<Record<string, boolean>>({});
  const [heartBumpId, setHeartBumpId] = useState<string | null>(null);
  const { data: wishlistItems = [] } = useQuery<{ productId: string }[]>({
    queryKey: ["customer-wishlist"],
    queryFn: () => defaultApiClient.get<{ productId: string }[]>("/wishlist"),
    enabled: isAuthenticated,
    retry: false,
  });
  const { data: customerReviews = [] } = useQuery<StorefrontReview[]>({
    queryKey: ["storefront-reviews"],
    queryFn: async () => {
      try {
        const res = await defaultApiClient.get<StorefrontReview[] | { items?: StorefrontReview[] }>("/reviews");
        if (Array.isArray(res)) return res;
        if (res && Array.isArray((res as any).items)) return (res as any).items;
        return [];
      } catch {
        return [];
      }
    },
    retry: false,
    staleTime: 300_000,
  });
  const wishlistedIds = new Set(wishlistItems.map((item) => item.productId));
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
  const [activeEditTab, setActiveEditTab] = useState<"TRENDING" | "NEW" | "BESTSELLERS" | "OFFERS">("TRENDING");
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);
  const [activeHeroSlide, setActiveHeroSlide] = useState(0);
  const [isAutoPlayPaused, setIsAutoPlayPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  // Auto-advancing hero slideshow (8s zoom / 6.5s dwell)
  useEffect(() => {
    if (isAutoPlayPaused) return;
    const interval = setInterval(() => {
      setActiveHeroSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => clearInterval(interval);
  }, [isAutoPlayPaused, activeHeroSlide]);

  const handlePrevSlide = useCallback(() => {
    setActiveHeroSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  const handleNextSlide = useCallback(() => {
    setActiveHeroSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const diff = touchStartX.current - touchEndX.current;
    if (diff > 45) {
      handleNextSlide();
    } else if (diff < -45) {
      handlePrevSlide();
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  // 1. Query Real Products from Backend API
  const {
    data: rawProductsData,
    isLoading: isProductsLoading,
    error: productsError,
    refetch: refetchProducts,
  } = useQuery<PaginatedResponse<Product> | Product[]>({
    queryKey: ["home-featured-products"],
    queryFn: () =>
      defaultApiClient.get<PaginatedResponse<Product> | Product[]>("/products", {
        params: { pageSize: 12 },
      }),
    retry: 1,
  });

  const rawList: any[] = Array.isArray(rawProductsData)
    ? rawProductsData
    : Array.isArray(rawProductsData?.items)
    ? rawProductsData.items
    : [];

  const featuredProducts: Product[] = rawList.map((p) => ({
    ...p,
    isActive: Boolean(p.isActive ?? (p.status === "active" && p.is_published !== false)),
    isArchived: Boolean(p.isArchived ?? (p.status === "archived")),
    currency: p.currency || "INR",
    basePrice: Number(p.basePrice) || (p.variants?.[0]?.base_price ? Number(p.variants[0].base_price) : 0),
  }));

  // Subtle one-shot fade-up reveal via IntersectionObserver (respects prefers-reduced-motion)
  useEffect(() => {
    const root = homeRootRef.current;
    if (!root || typeof window === "undefined") return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      targets.forEach((el) => el.setAttribute("data-revealed", "true"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-revealed", "true");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [activeEditTab, featuredProducts.length, customerReviews.length]);

  // 2. Add to Bag Mutation
  const addToBagMutation = useMutation({
    mutationFn: async (product: Product) => {
      const variant = product.variants?.[0];
      const variantId = variant?.id || "default_variant";
      return await defaultApiClient.post("/cart/items", {
        productId: product.id,
        product_id: product.id,
        variantId,
        variant_id: variantId,
        quantity: 1,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-cart"] });
    },
  });

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterEmail.trim()) {
      setNewsletterSubscribed(true);
      setNewsletterEmail("");
    }
  };

  // Curated World Categories
  const worldCategories = [
    {
      name: "Men's Wear",
      href: "/catalogue?category=mens-wear",
      img: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=90",
    },
    {
      name: "Women's Wear",
      href: "/catalogue?category=womens-wear",
      img: "https://pub-03ae4e5c962b409a94ad6b59adcef912.r2.dev/products/27487cc39d0b4ec780a7c09f5f17e5f0.webp",
    },
    {
      name: "Kidswear",
      href: "/catalogue?category=kids-wear",
      img: "https://images.unsplash.com/photo-1519457431-44ccd64a579b?auto=format&fit=crop&w=1200&q=90",
    },
    {
      name: "Sarees",
      href: "/catalogue?category=sarees",
      img: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=90",
    },
    {
      name: "Blazers",
      href: "/catalogue?category=blazers",
      img: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1200&q=90",
    },
    {
      name: "Festive Collection",
      href: "/catalogue?offers=true",
      img: "https://pub-03ae4e5c962b409a94ad6b59adcef912.r2.dev/products/14ead1c2d388489794c70e945413f7df.jpg",
    },
  ];

  return (
    <div ref={homeRootRef} className={styles.homeContainer}>
      {/* ================================================================
          1. LARGE EDITORIAL CAMPAIGN HERO CAROUSEL WITH MOVING MARQUEE
          ================================================================ */}
      <section className={styles.heroSection}>
        <div
          className={styles.heroBanner}
          onMouseEnter={() => setIsAutoPlayPaused(true)}
          onMouseLeave={() => setIsAutoPlayPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* Crossfade Hero Slides with 8s Slow Zoom */}
          <div className={styles.heroSliderTrack}>
            {HERO_SLIDES.map((slide, idx) => (
              <div
                key={slide.id}
                className={`${styles.heroSlide} ${activeHeroSlide === idx ? styles.heroSlideActive : ""}`}
                aria-hidden={activeHeroSlide !== idx}
              >
                <img
                  src={slide.img}
                  alt={slide.alt}
                  className={styles.heroBgImg}
                  style={{ objectPosition: slide.imgPosition }}
                  loading={idx === 0 ? "eager" : "lazy"}
                />
                <div className={styles.heroGradientOverlay} />

                <div className={styles.heroContentWrapper}>
                  <div className={styles.heroContent}>
                    <div className={styles.heroEyebrowRow}>
                      <span className={styles.heroHeritageBadge}>Est. 1968</span>
                      <span className={styles.heroSuperTitle}>{slide.superTitle}</span>
                    </div>
                    <h1 className={styles.heroTitle}>{slide.title}</h1>
                    <p className={styles.heroSubtitle}>{slide.subtitle}</p>
                    <Link to={slide.ctaHref} className={styles.heroCtaBtn}>
                      <span>{slide.ctaText}</span>
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Fixed Carousel Indicators */}
          <div className={styles.heroDots} role="tablist" aria-label="Hero Carousel Slides">
            {HERO_SLIDES.map((s, dotIdx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={activeHeroSlide === dotIdx}
                aria-label={`Go to slide ${dotIdx + 1}: ${s.title}`}
                className={`${styles.dot} ${activeHeroSlide === dotIdx ? styles.dotActive : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveHeroSlide(dotIdx);
                }}
              />
            ))}
          </div>

          {/* Static Architectural Heritage Strip */}
          <div className={styles.heroMarqueeStrip}>
            <div className={styles.heroHeritageBar}>
              <span>EST. 1968</span>
              <span className={styles.marqueeSeparator}>·</span>
              <span>BIDAR FLAGSHIP STORE</span>
              <span className={styles.marqueeSeparator}>·</span>
              <span>SILK MARK PURE SILKS</span>
              <span className={styles.marqueeSeparator}>·</span>
              <span>BESPOKE TAILORING &amp; ALTERATIONS</span>
              <span className={styles.marqueeSeparator}>·</span>
              <span>CURATED FAMILY APPAREL</span>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          2. GRAND WELCOME ARCH ("BAGODI WELCOMES YOU" CALLIGRAPHY INK)
          ================================================================ */}
      <section className={styles.welcomeArchSection} aria-label="Bagodi Welcomes You" data-reveal="">
        <div className={styles.welcomeArchCard}>
          <div className={styles.heroWelcomeArch} aria-hidden="true">
            {/* Word 1: BAGODI */}
            <div className={styles.archGroup}>
              {BRAND_LETTERS.map((char, idx) => (
                <span
                  key={`b-${char}-${idx}`}
                  className={`${styles.watermarkLetter} ${styles.primaryBrandLetter}`}
                  style={{ "--char-i": idx } as React.CSSProperties}
                >
                  {char}
                </span>
              ))}
            </div>

            <span
              className={styles.archDot}
              style={{ "--char-i": 6 } as React.CSSProperties}
            />

            {/* Word 2: WELCOMES */}
            <div className={styles.archGroup}>
              {WELCOMES_LETTERS.map((char, idx) => (
                <span
                  key={`w-${char}-${idx}`}
                  className={styles.watermarkLetter}
                  style={{ "--char-i": 7 + idx } as React.CSSProperties}
                >
                  {char}
                </span>
              ))}
            </div>

            <span
              className={styles.archDot}
              style={{ "--char-i": 15 } as React.CSSProperties}
            />

            {/* Word 3: YOU */}
            <div className={styles.archGroup}>
              {YOU_LETTERS.map((char, idx) => (
                <span
                  key={`y-${char}-${idx}`}
                  className={styles.watermarkLetter}
                  style={{ "--char-i": 16 + idx } as React.CSSProperties}
                >
                  {char}
                </span>
              ))}
            </div>
          </div>

          {/* Archival Book Ruled Underline */}
          <div className={styles.bookArchivalRule} aria-hidden="true">
            <span className={styles.bookRuleLineLeft} />
            <span className={styles.bookRuleFlourish}>❖</span>
            <span className={styles.bookRuleLineRight} />
          </div>

          <p className={styles.welcomeSubtitle}>
            Bidar Flagship Atelier &bull; Established 1968 &bull; Heritage Fashion Landmark
          </p>
        </div>
      </section>

      {/* ================================================================
          3. EXPLORE THE BAGODI WORLD (CATEGORY SHOWCASE)
          ================================================================ */}
      <section className={styles.worldSection}>
        <div className={styles.sectionHeadingWrapper} data-reveal="">
          <div className={styles.ornamentLineLeft} />
          <h2 className={styles.sectionHeading}>Explore the Bagodi World</h2>
          <div className={styles.ornamentLineRight} />
        </div>
        <p className={styles.sectionSubtext} data-reveal="">Shop from a wide range of premium collections</p>

        <div className={styles.worldGrid}>
          {worldCategories.map((cat, idx) => (
            <Link
              key={idx}
              to={cat.href}
              className={styles.worldCard}
              data-reveal=""
              style={{ transitionDelay: `${idx * 85}ms` }}
            >
              <div className={styles.worldCardImageWrapper}>
                <img src={cat.img} alt={cat.name} className={styles.worldCardImg} loading="lazy" />
                <div className={styles.worldCardOverlay} />
                <div className={styles.worldCardPill}>{cat.name}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ================================================================
          4. THE BAGODI EDIT (CURATED STYLES GRID)
          ================================================================ */}
      <section className={styles.editSection}>
        <div className={styles.editHeaderRow} data-reveal="">
          <div className={styles.editHeaderLeft}>
            <h2 className={styles.editTitle}>The Bagodi Edit</h2>
            <p className={styles.editSubtitle}>Handpicked styles for every occasion</p>
          </div>
          <div className={styles.editHeaderRight}>
            <Link to="/catalogue" className={styles.viewAllLink}>
              <span>View All</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* Edit Category Tabs */}
        <div className={styles.editTabsRow}>
          <button
            type="button"
            className={`${styles.editTabBtn} ${activeEditTab === "TRENDING" ? styles.editTabActive : ""}`}
            onClick={() => setActiveEditTab("TRENDING")}
          >
            Trending Now
          </button>
          <button
            type="button"
            className={`${styles.editTabBtn} ${activeEditTab === "NEW" ? styles.editTabActive : ""}`}
            onClick={() => setActiveEditTab("NEW")}
          >
            New Arrivals
          </button>
          <button
            type="button"
            className={`${styles.editTabBtn} ${activeEditTab === "BESTSELLERS" ? styles.editTabActive : ""}`}
            onClick={() => setActiveEditTab("BESTSELLERS")}
          >
            Bestsellers
          </button>
          <button
            type="button"
            className={`${styles.editTabBtn} ${activeEditTab === "OFFERS" ? styles.editTabActive : ""}`}
            onClick={() => setActiveEditTab("OFFERS")}
          >
            Exclusive Offers
          </button>
        </div>

        {/* Product Grid */}
        {isProductsLoading ? (
          <div className={styles.productsGrid}>
            {[...Array(5)].map((_, i) => (
              <SkeletonCard key={i} height="360px" />
            ))}
          </div>
        ) : productsError ? (
          <ApiErrorCard
            title="Catalogue Offline"
            message="Could not load curated garments. Please refresh."
            onRetry={() => refetchProducts()}
          />
        ) : !featuredProducts || featuredProducts.length === 0 ? (
          <EmptyState
            title="Garments Refreshing"
            description="Our retail merchandising team in Bidar is updating seasonal apparel."
            action={
              <Link to="/catalogue">
                <Button size="md">Browse Complete Catalogue</Button>
              </Link>
            }
          />
        ) : (
          <div className={styles.productsGrid}>
            {(featuredProducts.length >= 8
              ? featuredProducts.slice(0, 8)
              : featuredProducts.length >= 4
                ? featuredProducts.slice(0, 4)
                : featuredProducts
            ).map((prod, idx) => {
              const primaryImage =
                prod.images?.[0]?.url ||
                "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=85";
              const secondaryImage = prod.images?.[1]?.url || "";
              const firstVariant = prod.variants?.[0];
              const sellingPrice = Number(firstVariant?.sellingPrice || prod.basePrice || 0);
              const mrp = firstVariant?.mrp != null ? Number(firstVariant.mrp) : 0;
              const reviewCount = Number(prod.reviewCount || 0);
              const averageRating = Number(prod.averageRating || 0);
              const hasRealRating = reviewCount > 0 && averageRating > 0;
              const productHref = `/product/${prod.slug || prod.id}`;
              const isWishlisted = wishlistedIds.has(prod.id);
              const isImgLoaded = Boolean(loadedImgIds[prod.id]);

              return (
                <article
                  key={prod.id}
                  className={styles.productCard}
                  data-reveal=""
                  style={{ transitionDelay: `${(idx % 4) * 85}ms` }}
                >
                  <div
                    className={`${styles.productImgWrapper} ${
                      secondaryImage ? styles.hasSecondImage : styles.zoomOnlyHover
                    } ${!isImgLoaded ? styles.imgLoading : ""}`}
                  >
                    <Link to={productHref} className={styles.productImgLink} aria-label={prod.name}>
                      <img
                        src={primaryImage}
                        alt={prod.name}
                        className={`${styles.productImg} ${isImgLoaded ? styles.imgReady : ""}`}
                        loading="lazy"
                        onLoad={() => setLoadedImgIds((prev) => ({ ...prev, [prod.id]: true }))}
                        onError={() => setLoadedImgIds((prev) => ({ ...prev, [prod.id]: true }))}
                      />
                      {secondaryImage && (
                        <img
                          src={secondaryImage}
                          alt=""
                          aria-hidden="true"
                          className={styles.productImgSecondary}
                          loading="lazy"
                        />
                      )}
                    </Link>

                    <button
                      type="button"
                      className={`${styles.wishlistBtn} ${
                        heartBumpId === prod.id ? styles.wishlistHeartBump : ""
                      }`}
                      aria-label={isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!isAuthenticated) {
                          navigate("/login");
                          return;
                        }
                        setHeartBumpId(prod.id);
                        window.setTimeout(() => setHeartBumpId((cur) => (cur === prod.id ? null : cur)), 380);
                        toggleWishlistMutation.mutate(prod.id);
                      }}
                    >
                      <Heart
                        size={15}
                        fill={isWishlisted ? "#6B1E2B" : "none"}
                        color={isWishlisted ? "#6B1E2B" : "#1C1714"}
                      />
                    </button>

                    {/* Desktop Quick Add on hover */}
                    <button
                      type="button"
                      className={styles.quickAddDesktopBtn}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        addToBagMutation.mutate(prod);
                      }}
                      disabled={addToBagMutation.isPending}
                    >
                      <ShoppingBag size={13} />
                      <span>Quick Add</span>
                    </button>

                    {/* Mobile compact Bag Icon Button */}
                    <button
                      type="button"
                      className={styles.quickAddMobileBtn}
                      aria-label={`Add ${prod.name} to bag`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        addToBagMutation.mutate(prod);
                      }}
                      disabled={addToBagMutation.isPending}
                    >
                      <ShoppingBag size={15} />
                    </button>
                  </div>

                  {/* Minimal Calm Details */}
                  <div className={styles.productInfo}>
                    <Link to={productHref} className={styles.productTitleLink}>
                      <h3 className={styles.productTitle}>{prod.name}</h3>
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
                      {mrp > sellingPrice && (
                        <span className={styles.mrpPrice}>{formatPriceINR(mrp)}</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ================================================================
          5. OCCASION-LED SHOPPING COLLECTIONS (EDITORIAL BANNERS)
          ================================================================ */}
      <section className={styles.occasionsSection}>
        <div className={styles.occasionsGrid}>
          {/* Card 1: Wedding & Festive Promo (Emerald #0F3D33 accent) */}
          <div className={`${styles.occasionCard} ${styles.weddingCard}`} data-reveal="">
            <div className={styles.occasionTextContent}>
              <span className={styles.occasionEyebrow}>Bridal &amp; Festive</span>
              <h3 className={styles.occasionTitle}>Wedding Essentials</h3>
              <p className={styles.occasionDesc}>Timeless silks and heirloom craftsmanship</p>
              <Link to="/catalogue?category=wedding" className={styles.occasionBtn}>
                <span>Shop Wedding</span>
                <ArrowRight size={13} />
              </Link>
            </div>
            <div className={styles.occasionImageWrapper}>
              <img
                src="https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=85"
                alt="Wedding Essentials"
                className={styles.occasionImg}
                loading="lazy"
              />
            </div>
          </div>

          {/* Card 2: Blazers & Raymond Suiting Promo (Navy #141B2D accent) */}
          <div
            className={`${styles.occasionCard} ${styles.everydayCard}`}
            data-reveal=""
            style={{ transitionDelay: "90ms" }}
          >
            <div className={styles.occasionTextContent}>
              <span className={styles.occasionEyebrow}>Blazers &amp; Suiting</span>
              <h3 className={styles.occasionTitle}>Tailored Distinction</h3>
              <p className={styles.occasionDesc}>Fine wool suiting and bespoke formalwear</p>
              <Link to="/catalogue?category=blazers" className={styles.occasionBtn}>
                <span>Explore Blazers</span>
                <ArrowRight size={13} />
              </Link>
            </div>
            <div className={styles.occasionImageWrapper}>
              <img
                src="https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=85"
                alt="Tailored Suiting and Blazers"
                className={styles.occasionImg}
                loading="lazy"
              />
            </div>
          </div>

          {/* Card 3: Seasonal Offers (Espresso / Maroon subtle accent) */}
          <div
            className={`${styles.occasionCard} ${styles.offersCard}`}
            data-reveal=""
            style={{ transitionDelay: "180ms" }}
          >
            <div className={styles.occasionTextContent}>
              <span className={styles.occasionEyebrow}>Limited Edit</span>
              <h3 className={styles.occasionTitle}>Festive Offers</h3>
              <p className={styles.occasionDesc}>Select festive silhouettes &amp; family wardrobes</p>
              <Link to="/catalogue?offers=true" className={styles.occasionBtn}>
                <span>View Offers</span>
                <ArrowRight size={13} />
              </Link>
            </div>
            <div className={styles.occasionImageWrapper}>
              <img
                src="https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=600&q=85"
                alt="Festive Offers"
                className={styles.occasionImg}
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          6. REAL CUSTOMER REVIEWS (HIDDEN AUTOMATICALLY WHEN EMPTY)
          ================================================================ */}
      {customerReviews.length > 0 && (
        <section className={styles.testimonialsSection} data-reveal="">
          <div className={styles.sectionHeadingWrapper}>
            <div className={styles.ornamentLineLeft} />
            <h2 className={styles.sectionHeading}>What Our Customers Say</h2>
            <div className={styles.ornamentLineRight} />
          </div>

          <div className={styles.testimonialsGrid}>
            {customerReviews.slice(0, 3).map((review) => (
              <div key={review.id} className={styles.testimonialCard}>
                <div className={styles.quoteMark}>“</div>
                <p className={styles.testimonialText}>{review.comment}</p>
                <div className={styles.customerMeta}>
                  <strong className={styles.customerName}>{review.customerName}</strong>
                  <div className={styles.starRating} aria-label={`${review.rating} out of 5 stars`}>
                    {[...Array(Math.max(1, Math.min(5, Math.round(review.rating || 5))))].map((_, i) => (
                      <Star key={i} size={13} fill="#8A6A2F" color="#8A6A2F" />
                    ))}
                  </div>
                  {review.sourceUrl && (
                    <a
                      href={review.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.reviewSourceLink}
                    >
                      {review.sourceLabel || "Verified Review"}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ================================================================
          7. STAY IN THE BAGODI CIRCLE (NEWSLETTER STRIP)
          ================================================================ */}
      <section className={styles.newsletterSection} data-reveal="">
        <div className={styles.newsletterInner}>
          <div className={styles.newsletterLeft}>
            <div className={styles.envelopeIconCircle}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="4" width="20" height="16" rx="2"/>
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
              </svg>
            </div>
            <div>
              <h3 className={styles.newsletterTitle}>Stay in the Bagodi Circle</h3>
              <p className={styles.newsletterSubtitle}>Get the latest collections, exclusive offers and festive updates.</p>
            </div>
          </div>

          <div className={styles.newsletterRight}>
            {newsletterSubscribed ? (
              <div className={styles.newsletterSuccessBadge}>
                <CheckCircle2 size={16} />
                <span>Thank you for subscribing to the Bagodi Circle!</span>
              </div>
            ) : (
              <form onSubmit={handleNewsletterSubmit} className={styles.newsletterForm}>
                <input
                  type="email"
                  placeholder="Enter your email address"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  className={styles.newsletterInput}
                  required
                />
                <button type="submit" className={styles.subscribeBtn}>
                  Subscribe
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* ================================================================
          8. STORE EXPERIENCE & HERITAGE
          ================================================================ */}
      <section id="store-experience" className={styles.storeExperienceSection} data-reveal="">
        <div className={styles.storeExperienceInner}>
          <div className={styles.storeExperienceText}>
            <span className={styles.storeSuperTitle}>Bidar&apos;s Premier Fashion House · Est. 1968</span>
            <h2 className={styles.storeTitle}>Experience Bagodi Shopping Mall</h2>
            <p className={styles.storeParagraph}>
              Rising with its distinctive architectural presence in Bidar, Karnataka, Bagodi Shopping Mall houses multiple floors of curated fashion: Raymond bespoke suiting, handpicked bridal silks, designer sarees, and celebration wear for the entire family.
            </p>
            <div className={styles.storeBadgeGroup}>
              <span className={styles.storeBadge}>EST. 1968 · BIDAR</span>
              <span className={styles.storeBadge}>AUTHENTIC SILK MARK</span>
              <span className={styles.storeBadge}>RAYMOND AUTHORISED</span>
            </div>
          </div>

          <div className={styles.storeInfoCard}>
            <h3 className={styles.storeCardTitle}>Store Information & Timings</h3>
            <div className={styles.storeCardRow}>
              <MapPin size={18} className={styles.storeCardIcon} />
              <div>
                <strong>Flagship Location:</strong>
                <p>Meenakshi Tower, Udgir Road, Opp. Reliance Petrol Pump, Bidar, Karnataka - 585401</p>
              </div>
            </div>
            <div className={styles.storeCardRow}>
              <Clock size={18} className={styles.storeCardIcon} />
              <div>
                <strong>Opening Hours:</strong>
                <p>Monday – Sunday: 10:00 AM – 9:30 PM (Open all 7 days)</p>
              </div>
            </div>
            <div className={styles.storeCardRow}>
              <Phone size={18} className={styles.storeCardIcon} />
              <div>
                <strong>Concierge Helpline:</strong>
                <p>+91 99720 00805 • Tailoring & Alteration services available in-store</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
