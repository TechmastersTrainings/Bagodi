import React, { useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import styles from "./LiquidGlassNavbar.module.css";

export interface NavItemConfig {
  id: string;
  label: string;
  href: string;
  isFeatured?: boolean;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    id: "mens-wear",
    label: "Men's Wear",
    href: "/catalogue?category=mens-wear",
  },
  {
    id: "womens-wear",
    label: "Women's Wear",
    href: "/catalogue?category=womens-wear",
  },
  {
    id: "kids-wear",
    label: "Kidswear",
    href: "/catalogue?category=kids-wear",
  },
  {
    id: "sarees",
    label: "Sarees",
    href: "/catalogue?category=sarees",
  },
  {
    id: "blazers",
    label: "Blazers",
    href: "/catalogue?category=blazers",
  },
  {
    id: "brands",
    label: "Brands",
    href: "/catalogue",
  },
  {
    id: "offers",
    label: "Festive Offers",
    href: "/catalogue?offers=true",
    isFeatured: true,
  },
];

export const LiquidGlassNavbar: React.FC<{
  items?: NavItemConfig[];
  onItemSelect?: (id: string) => void;
}> = ({ items = NAV_ITEMS, onItemSelect }) => {
  const location = useLocation();

  const activeItemId = useMemo(() => {
    const currentPath = `${location.pathname}${location.search}`;
    const exactMatch = items.find((item) => {
      if (item.href === currentPath) return true;
      if (item.href.includes("?category=") && location.search.includes(item.id)) return true;
      if (item.id === "offers" && location.search.includes("offers=true")) return true;
      return false;
    });
    if (exactMatch) return exactMatch.id;
    if (location.pathname === "/catalogue" && !location.search) return "brands";
    return null;
  }, [items, location.pathname, location.search]);

  return (
    <div className={styles.navOuterWrapper}>
      <nav className={styles.navBar} aria-label="Primary categories">
        <div className={styles.navList}>
          {items.map((item) => {
            const isActive = activeItemId === item.id;
            return (
              <Link
                key={item.id}
                to={item.href}
                onClick={() => onItemSelect?.(item.id)}
                className={[
                  styles.navLink,
                  isActive ? styles.navLinkActive : "",
                  item.isFeatured ? styles.navLinkFeatured : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-current={isActive ? "page" : undefined}
              >
                <span className={styles.navLabelText}>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
