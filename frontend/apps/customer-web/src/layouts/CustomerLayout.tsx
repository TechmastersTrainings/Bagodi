import React, { ReactNode, useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { defaultApiClient } from "@bagodi/api-client";
import styles from "./CustomerLayout.module.css";
import {
  ShoppingBag,
  Heart,
  User,
  Search,
  Menu,
  X,
  ChevronRight,
  Instagram,
  Facebook,
  Youtube,
  Home,
  LayoutGrid,
} from "lucide-react";
import { useAuth } from "@bagodi/authentication";
import bagodiLogoDark from "../assets/bagodi-logo-dark.svg";
import bagodiLogoLight from "../assets/bagodi-logo-light.svg";

export interface CustomerLayoutProps {
  children: ReactNode;
  cartCount?: number;
  wishlistCount?: number;
}

export const CustomerLayout: React.FC<CustomerLayoutProps> = ({
  children,
  cartCount: cartCountProp,
  wishlistCount: wishlistCountProp,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: liveCart } = useQuery<{ total_items?: number; itemCount?: number }>({
    queryKey: ["customer-cart"],
    queryFn: () => defaultApiClient.get("/cart"),
    retry: false,
    staleTime: 15000,
  });

  const { data: liveWishlist = [] } = useQuery<any[]>({
    queryKey: ["customer-wishlist"],
    queryFn: () => defaultApiClient.get("/wishlist"),
    enabled: Boolean(user),
    retry: false,
    staleTime: 15000,
  });

  const cartCount = cartCountProp ?? (liveCart?.itemCount ?? liveCart?.total_items ?? 0);
  const wishlistCount = wishlistCountProp ?? (Array.isArray(liveWishlist) ? liveWishlist.length : 0);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);
  const [isScrollingDown, setIsScrollingDown] = useState(false);
  const lastScrollYRef = useRef<number>(0);
  const [isBagBumping, setIsBagBumping] = useState(false);
  const prevCartCountRef = useRef<number>(cartCount);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);

  // Cart badge pop animation
  useEffect(() => {
    if (cartCount > prevCartCountRef.current) {
      setIsBagBumping(true);
      const timer = setTimeout(() => setIsBagBumping(false), 350);
      return () => clearTimeout(timer);
    }
    prevCartCountRef.current = cartCount;
  }, [cartCount]);

  // Scroll listener: center-only logo when scrolling down, full navbar when scrolling up
  useEffect(() => {
    lastScrollYRef.current = window.scrollY || 0;
    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      setIsScrolled(currentY > 40);

      if (currentY <= 50) {
        setIsScrollingDown(false);
      } else if (currentY > lastScrollYRef.current + 6) {
        setIsScrollingDown(true);
      } else if (currentY < lastScrollYRef.current - 6) {
        setIsScrollingDown(false);
      }
      lastScrollYRef.current = currentY;
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menus and scroll cleanly to top on route change
  useEffect(() => {
    setIsMenuOpen(false);
    setIsSearchOpen(false);
    setIsScrollingDown(false);
    setIsScrolled(false);
    lastScrollYRef.current = 0;
    window.scrollTo(0, 0);
  }, [location.pathname, location.search]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/catalogue?search=${encodeURIComponent(searchQuery.trim())}`);
    setIsSearchOpen(false);
  };

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterEmail.trim()) {
      setNewsletterSubscribed(true);
      setNewsletterEmail("");
    }
  };

  const NAV_LINKS = [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/catalogue" },
    { label: "Men's Wear", href: "/catalogue?category=mens-wear" },
    { label: "Women's Wear", href: "/catalogue?category=womens-wear" },
    { label: "Silk Sarees", href: "/catalogue?category=sarees" },
    { label: "Kidswear", href: "/catalogue?category=kids-wear" },
    { label: "Blazers & Suits", href: "/catalogue?category=blazers" },
    { label: "Festive Offers", href: "/catalogue?offers=true" },
  ];

  return (
    <div className={styles.layoutRoot}>
      {/* ================================================================
          1. TOP ANNOUNCEMENT STRIP
          ================================================================ */}
      <div className={styles.announcementStrip}>
        <div className={styles.announcementInner}>
          <p className={styles.announcementItem}>
            EST. 1968 · BIDAR FLAGSHIP STORE
          </p>
        </div>
      </div>

      {/* ================================================================
          2. MODAVE HEADER
          Desktop: Left Logo, Center Nav, Right (Search, Account, Wishlist, Cart)
          Mobile: Left (Menu + Logo), Right (ONLY Search)
          ================================================================ */}
      <header
        className={`${styles.header} ${isScrolled ? styles.headerScrolled : ""} ${
          isScrollingDown && !isMenuOpen && !isSearchOpen ? styles.headerCompactMode : ""
        }`}
      >
        <div className={styles.headerContainer}>
          <div className={styles.scrollCenterSpacer} aria-hidden="true" />
          {/* Header Left: Menu hamburger on mobile + Logo */}
          <div className={styles.headerLeft}>
            <button
              type="button"
              className={styles.mobileMenuBtn}
              onClick={() => setIsMenuOpen(true)}
              aria-label="Open Mobile Menu"
            >
              <Menu size={24} />
            </button>
            <Link to="/" className={styles.logoLink} aria-label="Bagodi Home">
              <img src={bagodiLogoLight} alt="Bagodi" className={styles.logoImg} />
            </Link>
          </div>

          {/* Header Center: Navigation links (Desktop only) */}
          <nav className={styles.navCenter} aria-label="Main Navigation">
            <ul className={styles.navList}>
              {NAV_LINKS.map((item) => {
                const isActive =
                  item.href === "/"
                    ? location.pathname === "/"
                    : location.pathname + location.search === item.href;
                return (
                  <li key={item.label} className={styles.navItem}>
                    <Link
                      to={item.href}
                      className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Header Right:
              Mobile: ONLY Search
              Desktop: Search + Account + Wishlist + Cart */}
          <div className={styles.headerRight}>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setIsSearchOpen((prev) => !prev)}
              aria-label="Search catalogue"
              title="Search"
            >
              <Search size={21} />
            </button>

            <Link
              to={user ? "/account" : "/auth"}
              className={`${styles.iconBtn} ${styles.desktopOnlyIcon}`}
              aria-label={user ? "Customer Account" : "Sign In"}
              title="Account"
            >
              <User size={21} />
            </Link>

            <Link
              to={user ? "/account/wishlist" : "/auth"}
              className={`${styles.iconBtn} ${styles.desktopOnlyIcon}`}
              aria-label="Wishlist"
              title="Wishlist"
            >
              <Heart size={21} />
              {wishlistCount > 0 && <span className={styles.badgeCount}>{wishlistCount}</span>}
            </Link>

            <Link
              to="/cart"
              className={`${styles.iconBtn} ${styles.desktopOnlyIcon}`}
              aria-label="Shopping Cart"
              title="Cart"
            >
              <ShoppingBag size={21} />
              {cartCount > 0 && (
                <span className={`${styles.badgeCount} ${isBagBumping ? styles.bump : ""}`}>
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Search Overlay */}
        {isSearchOpen && (
          <div className={styles.searchOverlay}>
            <form onSubmit={handleSearchSubmit} className={styles.searchFormInner}>
              <Search size={18} className={styles.searchIconInput} />
              <input
                type="text"
                placeholder="Search products, brands and collections..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={styles.searchInput}
                autoFocus
              />
              <button
                type="button"
                className={styles.searchCloseBtn}
                onClick={() => setIsSearchOpen(false)}
                aria-label="Close search"
              >
                <X size={18} />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* ================================================================
          3. MOBILE OFFCANVAS DRAWER (Left Menu)
          ================================================================ */}
      {isMenuOpen && (
        <div className={styles.drawerBackdrop} onClick={() => setIsMenuOpen(false)}>
          <div className={styles.drawerContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <Link to="/" onClick={() => setIsMenuOpen(false)}>
                <img src={bagodiLogoLight} alt="Bagodi" className={styles.logoImg} />
              </Link>
              <button
                type="button"
                className={styles.drawerCloseBtn}
                onClick={() => setIsMenuOpen(false)}
                aria-label="Close menu"
              >
                <X size={22} />
              </button>
            </div>

            <div className={styles.drawerNav}>
              <div className={styles.drawerSectionTitle}>Store Departments</div>
              <ul className={styles.drawerLinksList}>
                {NAV_LINKS.map((item) => (
                  <li key={item.label}>
                    <Link to={item.href} onClick={() => setIsMenuOpen(false)}>
                      <span>{item.label}</span>
                      <ChevronRight size={16} color="#999" />
                    </Link>
                  </li>
                ))}
              </ul>

              <div className={styles.drawerStoreCard}>
                <div className={styles.drawerStoreTitle}>Bagodi Shopping Mall</div>
                <div>
                  Meenakshi Tower, Udgir Road,<br />
                  Opp. Reliance Petrol Pump, Near Raymond Shop,<br />
                  Bidar, Karnataka - 585401
                </div>
                <div style={{ marginTop: "8px", fontWeight: 500 }}>
                  Open 7 Days: 10:00 AM – 9:30 PM
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================
          4. MAIN CONTENT
          ================================================================ */}
      <main className={styles.mainContent}>{children}</main>

      {/* ================================================================
          5. MODAVE FOOTER
          ================================================================ */}
      <footer className={styles.footer}>
        <div className={styles.footerContainer}>
          <div className={styles.footerGrid}>
            {/* Col 1: Brand & Contact Info */}
            <div className={styles.footerBrandCol}>
              <Link to="/" aria-label="Bagodi">
                <img src={bagodiLogoDark} alt="Bagodi" className={styles.footerLogo} />
              </Link>
              <p className={styles.footerAddress}>
                Bagodi Shopping Mall, Meenakshi Tower, Udgir Road,<br />
                Opp. Reliance Petrol Pump, Near Raymond Shop,<br />
                Bidar, Karnataka - 585401
              </p>
              <p className={styles.footerContact}>
                <strong>Phone:</strong> <a href="tel:8088093140" style={{ color: "inherit", textDecoration: "none" }}>+91 8088093140</a><br />
                <strong>Email:</strong> contact@bagodi.in
              </p>
              <div className={styles.footerSocialRow}>
                <a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.socialIconBtn}
                  aria-label="Instagram"
                >
                  <Instagram size={16} />
                </a>
                <a
                  href="https://facebook.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.socialIconBtn}
                  aria-label="Facebook"
                >
                  <Facebook size={16} />
                </a>
                <a
                  href="https://youtube.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.socialIconBtn}
                  aria-label="YouTube"
                >
                  <Youtube size={16} />
                </a>
              </div>
            </div>

            {/* Col 2: Information */}
            <div>
              <h6 className={styles.footerColHeading}>Information</h6>
              <ul className={styles.footerLinksList}>
                <li>
                  <Link to="/about">About Bagodi</Link>
                </li>
                <li>
                  <Link to="/catalogue">Our Collections</Link>
                </li>
                <li>
                  <Link to="/contact">Bidar Flagship Mall</Link>
                </li>
                <li>
                  <Link to="/catalogue?category=blazers">Bespoke Suiting</Link>
                </li>
                <li>
                  <Link to="/catalogue?category=sarees">Silk Mark Certified</Link>
                </li>
              </ul>
            </div>

            {/* Col 3: Customer Services */}
            <div>
              <h6 className={styles.footerColHeading}>Customer Services</h6>
              <ul className={styles.footerLinksList}>
                <li>
                  <Link to="/policies/shipping">Shipping &amp; Delivery</Link>
                </li>
                <li>
                  <Link to="/policies/returns">Return &amp; Alterations</Link>
                </li>
                <li>
                  <Link to="/policies/privacy">Privacy Policy</Link>
                </li>
                <li>
                  <Link to="/policies/terms">Terms &amp; Conditions</Link>
                </li>
                <li>
                  <Link to="/account/orders">Track Your Order</Link>
                </li>
              </ul>
            </div>

            {/* Col 4: Newsletter */}
            <div>
              <h6 className={styles.footerColHeading}>Newsletter</h6>
              <p className={styles.footerDesc}>
                Get new arrival &amp; festive offer updates.
              </p>
              {newsletterSubscribed ? (
                <p style={{ color: "#2E7D32", fontWeight: 600, fontSize: "14px" }}>
                  Thank you for subscribing to Bagodi updates!
                </p>
              ) : (
                <form onSubmit={handleNewsletterSubmit} className={styles.newsletterForm}>
                  <input
                    type="email"
                    placeholder="Enter your email"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    required
                    className={styles.newsletterInput}
                  />
                  <button type="submit" className={styles.newsletterBtn}>
                    Subscribe
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Footer Bottom */}
          <div className={styles.footerBottom}>
            <div className={styles.footerBottomInner}>
              <p className={styles.copyrightText}>
                © 2026 BAGODI. All Rights Reserved. Developed by Techmasters Innovations Private Limited.
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* ================================================================
          6. MOBILE DOCKED BOTTOM NAVIGATION
          4 Tabs: Home, Collections, Add to Bag (with cart count), Account
          ================================================================ */}
      <nav className={styles.mobileBottomNav} aria-label="Mobile Bottom Navigation">
        <Link
          to="/"
          className={`${styles.bottomNavItem} ${location.pathname === "/" ? styles.bottomNavItemActive : ""}`}
        >
          <Home size={20} strokeWidth={location.pathname === "/" ? 2.3 : 1.8} />
          <span>Home</span>
        </Link>

        <Link
          to="/catalogue"
          className={`${styles.bottomNavItem} ${
            location.pathname.startsWith("/catalogue") || location.pathname.startsWith("/product")
              ? styles.bottomNavItemActive
              : ""
          }`}
        >
          <LayoutGrid
            size={20}
            strokeWidth={
              location.pathname.startsWith("/catalogue") || location.pathname.startsWith("/product")
                ? 2.3
                : 1.8
            }
          />
          <span>Collections</span>
        </Link>

        <Link
          to="/cart"
          className={`${styles.bottomNavItem} ${
            location.pathname.startsWith("/cart") || location.pathname.startsWith("/checkout")
              ? styles.bottomNavItemActive
              : ""
          }`}
        >
          <div className={styles.bottomNavIconWrapper}>
            <ShoppingBag
              size={20}
              strokeWidth={location.pathname.startsWith("/cart") ? 2.3 : 1.8}
            />
            {cartCount > 0 && (
              <span className={`${styles.bottomNavBadge} ${isBagBumping ? styles.bump : ""}`}>
                {cartCount}
              </span>
            )}
          </div>
          <span>Add to Bag</span>
        </Link>

        <Link
          to={user ? "/account" : "/auth"}
          className={`${styles.bottomNavItem} ${
            location.pathname.startsWith("/account") || location.pathname.startsWith("/auth")
              ? styles.bottomNavItemActive
              : ""
          }`}
        >
          <User
            size={20}
            strokeWidth={
              location.pathname.startsWith("/account") || location.pathname.startsWith("/auth")
                ? 2.3
                : 1.8
            }
          />
          <span>Account</span>
        </Link>
      </nav>
    </div>
  );
};
