import React, { useState, useMemo, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { defaultApiClient } from "@bagodi/api-client";
import { CartResponse } from "@bagodi/shared-types";
import { EmptyState, ApiErrorCard, SkeletonLine } from "@bagodi/shared-components";
import {
  ShoppingBag,
  ArrowRight,
  Plus,
  Minus,
  Tag,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  X,
  Check,
  MapPin,
  Trash2,
} from "lucide-react";
import { formatPriceINR } from "@bagodi/utilities";
import styles from "./CartPage.module.css";

function getDeliveryWindow(): string {
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  const start = new Date();
  start.setDate(start.getDate() + 2);
  const end = new Date();
  end.setDate(end.getDate() + 5);
  return `${start.toLocaleDateString("en-IN", opts)} – ${end.toLocaleDateString("en-IN", opts)}`;
}

function formatCleanSize(rawSize: string): string {
  const trimmed = (rawSize || "Standard").trim();
  const upper = trimmed.toUpperCase();
  const numericMap: Record<string, string> = {
    "36": "S",
    "38": "S",
    "39": "M",
    "40": "M",
    "42": "L",
    "44": "XL",
    "46": "XXL",
  };
  if (upper === "FREE" || upper === "FREE SIZE") return "Free Size";
  return numericMap[upper] || trimmed;
}

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [pincode, setPincode] = useState("");
  const [checkedPincode, setCheckedPincode] = useState<string | null>(null);
  const [pincodeError, setPincodeError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const couponInputRef = React.useRef<HTMLInputElement>(null);

  const { data: cart, isLoading, error, refetch } = useQuery<CartResponse>({
    queryKey: ["customer-cart"],
    queryFn: () => defaultApiClient.get<CartResponse>("/cart"),
    retry: 1,
  });

  // Sync selected IDs when cart loads or items change
  useEffect(() => {
    if (cart?.items) {
      setSelectedIds(cart.items.map((item) => item.id));
    }
  }, [cart?.items?.length]);

  const updateQuantityMutation = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
      defaultApiClient.patch<CartResponse>(`/cart/items/${itemId}`, { quantity }),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(["customer-cart"], updatedCart);
    },
    onError: () => {
      refetch();
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: (itemId: string) => defaultApiClient.delete<CartResponse>(`/cart/items/${itemId}`),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(["customer-cart"], updatedCart);
    },
    onError: () => {
      refetch();
    },
  });

  const applyCouponMutation = useMutation({
    mutationFn: (couponCode: string) =>
      defaultApiClient.post<CartResponse>("/cart/apply-coupon", { couponCode }),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(["customer-cart"], updatedCart);
      setCouponInput("");
      setCouponError(null);
    },
    onError: (err: any) => {
      setCouponError(err?.response?.data?.message || err?.message || "Invalid or expired coupon code");
    },
  });

  const removeCouponMutation = useMutation({
    mutationFn: () => defaultApiClient.delete<CartResponse>("/cart/coupon"),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(["customer-cart"], updatedCart);
      setCouponError(null);
    },
    onError: () => {
      refetch();
    },
  });

  const handleCheckPincode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pincode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setPincodeError("Please enter a valid 6-digit Indian pincode");
      setCheckedPincode(null);
      return;
    }
    setPincodeError(null);
    setCheckedPincode(cleaned);
  };

  const handleToggleItemSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (!cart?.items) return;
    if (selectedIds.length === cart.items.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(cart.items.map((item) => item.id));
    }
  };

  const handleRemoveSelected = async () => {
    if (selectedIds.length === 0) return;
    for (const id of selectedIds) {
      await removeItemMutation.mutateAsync(id);
    }
  };

  const deliveryWindow = useMemo(() => getDeliveryWindow(), []);

  if (isLoading) {
    return (
      <div className={styles.bagPageRoot}>
        <div className={styles.cartContainer}>
          <div style={{ marginBottom: "24px" }}>
            <SkeletonLine height="36px" width="240px" />
          </div>
          <div className={styles.cartGrid}>
            <div className={styles.itemsColumn}>
              <SkeletonLine height="76px" width="100%" />
              <SkeletonLine height="180px" width="100%" />
              <SkeletonLine height="180px" width="100%" />
            </div>
            <div>
              <SkeletonLine height="380px" width="100%" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.bagPageRoot}>
        <div className={styles.cartContainer}>
          <ApiErrorCard
            title="Shopping Bag Unavailable"
            message="Could not load your shopping bag. Please check your network connection and retry."
            onRetry={() => refetch()}
          />
        </div>
      </div>
    );
  }

  if (!cart || !cart.items || cart.items.length === 0) {
    return (
      <div className={styles.bagPageRoot}>
        <div className={styles.cartContainer}>
          <div className={styles.emptyBagWrap}>
            <EmptyState
              title="Your Bagodi Shopping Bag is Empty"
              description="Discover handwoven silks, tailored suiting, and celebratory ethnic ensembles crafted at our Bidar flagship store."
              icon={<ShoppingBag size={44} strokeWidth={1.5} color="#6B1E2B" />}
              action={
                <Link to="/catalogue" style={{ textDecoration: "none" }}>
                  <button type="button" className={styles.emptyExploreBtn}>
                    <span>Explore Collections</span>
                    <ArrowRight size={17} />
                  </button>
                </Link>
              }
            />
          </div>
        </div>
      </div>
    );
  }

  // Price Calculations
  const items = cart.items;
  const totalItemUnits =
    (cart as any).itemCount ??
    (cart as any).total_items ??
    items.reduce((acc, it) => acc + it.quantity, 0);

  const serverSubtotal = Number(
    (cart as any).pricing?.subtotal ?? (cart as any).subtotal ?? 0
  );

  const totalMrp = items.reduce((sum: number, item: any) => {
    const unitPrice = Number(item.unitPrice ?? item.unit_price ?? 0);
    const mrp = Number(item.variant?.mrp ?? unitPrice);
    const effectiveMrp = mrp > unitPrice ? mrp : unitPrice;
    return sum + effectiveMrp * item.quantity;
  }, 0);

  const mrpDiscount = Math.max(0, totalMrp - serverSubtotal);
  const couponDiscount = Number(
    (cart as any).pricing?.discountTotal ?? (cart as any).discount_amount ?? 0
  );
  const deliveryCharge = Number((cart as any).pricing?.deliveryCharge ?? 0);
  const payableTotal = Number(
    (cart as any).pricing?.finalTotal ??
      (cart as any).total_amount ??
      Math.max(0, serverSubtotal - couponDiscount + deliveryCharge)
  );

  const allSelected = items.length > 0 && selectedIds.length === items.length;
  const outOfStockCount = items.filter(
    (it: any) =>
      (it.variant?.availableStock ?? it.available_qty ?? 1) <= 0 ||
      it.is_in_stock === false
  ).length;

  return (
    <div className={styles.bagPageRoot}>
      {/* Editorial 3-Step Bag Progress Bar */}
      <div className={styles.progressHeader}>
        <div className={styles.progressTrack}>
          <div className={`${styles.progressStep} ${styles.progressStepActive}`}>
            <span className={styles.stepDot}>1</span>
            <span>BAG</span>
          </div>
          <span className={styles.progressConnector} />
          <div className={styles.progressStep}>
            <span className={styles.stepDot}>2</span>
            <span>ADDRESS</span>
          </div>
          <span className={styles.progressConnector} />
          <div className={styles.progressStep}>
            <span className={styles.stepDot}>3</span>
            <span>UPI / COD</span>
          </div>
        </div>
      </div>

      <div className={styles.cartContainer}>
        <header className={styles.cartHeader}>
          <div className={styles.cartTitleGroup}>
            <h1 className={styles.cartTitle}>Shopping Bag</h1>
            <span className={styles.cartCountPill}>
              {totalItemUnits} {totalItemUnits === 1 ? "Garment" : "Garments"}
            </span>
          </div>
          <Link to="/catalogue" className={styles.continueShoppingLink}>
            <span>+ Add More Apparel</span>
          </Link>
        </header>

        <div className={styles.cartGrid}>
          {/* ================================================================
              LEFT COLUMN: DELIVERY CHECK, SELECTION BAR & GARMENT CARDS
              ================================================================ */}
          <div className={styles.itemsColumn}>
            {/* 1. Delivery Time & Pincode Serviceability Card */}
            <section className={styles.deliveryCheckCard} aria-label="Check delivery time and services">
              <div className={styles.deliveryCardLeft}>
                <div className={styles.deliveryIconWrap}>
                  <MapPin size={18} color="#6B1E2B" />
                </div>
                <div>
                  <h2 className={styles.deliveryHeading}>Check delivery time &amp; services</h2>
                  {checkedPincode ? (
                    <p className={styles.deliverySuccessMsg}>
                      <CheckCircle2 size={14} color="#15803D" />
                      <span>
                        Dispatches to <strong>{checkedPincode}</strong> between{" "}
                        <strong>{deliveryWindow}</strong> • COD &amp; UPI available
                      </span>
                    </p>
                  ) : (
                    <p className={styles.deliverySubtext}>
                      Dispatched directly from Bagodi Flagship Store, Bidar
                    </p>
                  )}
                  {pincodeError && <p className={styles.pincodeErrorText}>{pincodeError}</p>}
                </div>
              </div>

              <form onSubmit={handleCheckPincode} className={styles.pincodeForm}>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="ENTER PIN CODE"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
                  className={styles.pincodeInput}
                  aria-label="Enter 6-digit delivery pincode"
                />
                <button type="submit" className={styles.pincodeCheckBtn}>
                  CHECK
                </button>
              </form>
            </section>

            {/* Out of stock notice ONLY if genuine unavailable item exists */}
            {outOfStockCount > 0 && (
              <div className={styles.stockAlertBanner}>
                <AlertCircle size={16} />
                <span>
                  {outOfStockCount} {outOfStockCount === 1 ? "garment is" : "garments are"} currently out of stock. Please adjust or remove before checkout.
                </span>
              </div>
            )}

            {/* 2. Selection & Actions Strip */}
            <div className={styles.selectionBar}>
              <button
                type="button"
                className={styles.selectAllBtn}
                onClick={handleToggleSelectAll}
                aria-pressed={allSelected}
              >
                <span className={`${styles.customCheckbox} ${allSelected ? styles.checkboxChecked : ""}`}>
                  {allSelected && <Check size={12} strokeWidth={3} />}
                </span>
                <span className={styles.selectionCountText}>
                  {selectedIds.length}/{items.length} GARMENTS SELECTED
                </span>
              </button>

              <div className={styles.selectionActions}>
                <button
                  type="button"
                  className={styles.bulkActionBtn}
                  disabled={selectedIds.length === 0 || removeItemMutation.isPending}
                  onClick={handleRemoveSelected}
                >
                  <Trash2 size={13} />
                  <span>REMOVE</span>
                </button>
              </div>
            </div>

            {/* 3. Garment Cards List (No SKU or Barcode anywhere!) */}
            <div className={styles.itemsList}>
              {items.map((item: any) => {
                const rawSize = item.variant?.size || item.variantName || item.variant_name || "Standard";
                const displaySize = formatCleanSize(rawSize);
                const colorName = item.variant?.colorName || item.colorName;
                const showColor = colorName && colorName.toLowerCase() !== "standard";
                const availableStock = item.variant?.availableStock ?? item.available_qty;
                const productName = item.productName || item.product_name || "Signature Bagodi Garment";
                const brandName = item.brandName || item.brand?.name || "BAGODI ATELIER";
                const imageUrl = item.imageUrl || item.image_url;
                const unitPrice = Number(item.unitPrice ?? item.unit_price ?? 0);
                const mrp = Number(item.variant?.mrp ?? unitPrice);
                const totalPrice = Number(
                  item.totalPrice ?? item.total_price ?? unitPrice * item.quantity
                );
                const totalItemMrp = (mrp > unitPrice ? mrp : unitPrice) * item.quantity;
                const savingsAmt = Math.max(0, totalItemMrp - totalPrice);
                const isSelected = selectedIds.includes(item.id);

                return (
                  <article key={item.id} className={styles.cartItemCard}>
                    {/* Thumbnail with Selection Checkbox */}
                    <div className={styles.itemMediaCol}>
                      <button
                        type="button"
                        className={`${styles.itemSelectOverlay} ${
                          isSelected ? styles.checkboxChecked : ""
                        }`}
                        onClick={() => handleToggleItemSelect(item.id)}
                        aria-label={`Select ${productName}`}
                      >
                        {isSelected && <Check size={11} strokeWidth={3} />}
                      </button>

                      <div className={styles.itemImageWrapper}>
                        {imageUrl ? (
                          <img src={imageUrl} alt={productName} className={styles.itemImage} />
                        ) : (
                          <ShoppingBag size={30} color="#9E9589" />
                        )}
                      </div>
                    </div>

                    {/* Product Details */}
                    <div className={styles.itemContentCol}>
                      <div className={styles.itemTopRow}>
                        <div>
                          <span className={styles.itemBrandKicker}>{brandName}</span>
                          <h3 className={styles.itemName}>{productName}</h3>
                          <p className={styles.soldByText}>
                            Sold by: Bagodi Flagship Store, Bidar
                          </p>
                        </div>

                        <button
                          type="button"
                          className={styles.removeButton}
                          onClick={() => removeItemMutation.mutate(item.id)}
                          disabled={removeItemMutation.isPending}
                          aria-label={`Remove ${productName} from bag`}
                          title="Remove from bag"
                        >
                          <X size={18} />
                        </button>
                      </div>

                      {/* Clean Size, Color & Qty Controls Row — Zero SKU or Barcode */}
                      <div className={styles.controlsMetaRow}>
                        <span className={styles.attributePill}>
                          Size: <strong>{displaySize}</strong>
                        </span>

                        {showColor && (
                          <span className={styles.attributePill}>
                            Color: <strong>{colorName}</strong>
                          </span>
                        )}

                        <div className={styles.quantityControl} aria-label="Adjust quantity">
                          <span className={styles.qtyPrefix}>Qty:</span>
                          <button
                            type="button"
                            className={styles.qtyButton}
                            onClick={() => {
                              if (item.quantity > 1) {
                                updateQuantityMutation.mutate({
                                  itemId: item.id,
                                  quantity: item.quantity - 1,
                                });
                              } else {
                                removeItemMutation.mutate(item.id);
                              }
                            }}
                            disabled={updateQuantityMutation.isPending}
                            aria-label="Decrease quantity"
                          >
                            <Minus size={12} />
                          </button>
                          <span className={styles.qtyValue}>{item.quantity}</span>
                          <button
                            type="button"
                            className={styles.qtyButton}
                            onClick={() =>
                              updateQuantityMutation.mutate({
                                itemId: item.id,
                                quantity: item.quantity + 1,
                              })
                            }
                            disabled={
                              updateQuantityMutation.isPending ||
                              (availableStock !== undefined && item.quantity >= availableStock)
                            }
                            aria-label="Increase quantity"
                          >
                            <Plus size={12} />
                          </button>
                        </div>

                        {availableStock !== undefined && availableStock > 0 && availableStock <= 5 && (
                          <span className={styles.urgencyBadge}>{availableStock} left</span>
                        )}
                      </div>

                      {/* Price Display Row */}
                      <div className={styles.itemPriceRow}>
                        <span className={styles.itemTotal}>{formatPriceINR(totalPrice)}</span>
                        {savingsAmt > 0 && (
                          <>
                            <span className={styles.itemMrpStrike}>
                              {formatPriceINR(totalItemMrp)}
                            </span>
                            <span className={styles.itemSavingsText}>
                              {formatPriceINR(savingsAmt)} OFF
                            </span>
                          </>
                        )}
                        {item.quantity > 1 && (
                          <span className={styles.itemUnit}>
                            ({formatPriceINR(unitPrice)} each)
                          </span>
                        )}
                      </div>

                      {/* Exchange-Only Policy & Delivery Window */}
                      <div className={styles.itemAssuranceStack}>
                        <div className={styles.exchangePolicyLine}>
                          <RefreshCw size={13} className={styles.exchangeIcon} />
                          <span>
                            <strong>24-hour exchange available</strong>{" "}
                            <span className={styles.exchangeOnlySub}>
                              (Exchange only • No return or refund)
                            </span>
                          </span>
                        </div>
                        <div className={styles.deliveryEstimateLine}>
                          <Check size={14} strokeWidth={2.5} className={styles.deliveryCheckIcon} />
                          <span>
                            Delivery between <strong>{deliveryWindow}</strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* ================================================================
              RIGHT COLUMN: COUPONS, PRICE DETAILS & PLACE ORDER (NO DONATIONS / NO BANK OFFERS)
              ================================================================ */}
          <aside className={styles.summaryColumn} aria-label="Order Summary and Price Details">
            <div className={styles.summaryCard}>
              {/* 1. Coupons Section */}
              <div className={styles.couponSection}>
                <div className={styles.sectionKicker}>COUPONS</div>

                {cart.couponCode ? (
                  <div className={styles.appliedCouponTag}>
                    <div className={styles.appliedCouponLeft}>
                      <Tag size={15} />
                      <span>
                        Coupon <strong>{cart.couponCode}</strong> applied
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.removeCouponBtn}
                      onClick={() => removeCouponMutation.mutate()}
                      disabled={removeCouponMutation.isPending}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className={styles.couponPromptRow}>
                      <div className={styles.couponPromptLabel}>
                        <Tag size={16} color="#4A443C" />
                        <span>Apply Coupons</span>
                      </div>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (couponInput.trim()) {
                          applyCouponMutation.mutate(couponInput.trim());
                        }
                      }}
                      className={styles.couponInputGroup}
                    >
                      <input
                        ref={couponInputRef}
                        type="text"
                        className={styles.couponInput}
                        placeholder="ENTER PROMO CODE"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      />
                      <button
                        type="submit"
                        className={styles.couponApplyOutlineBtn}
                        disabled={applyCouponMutation.isPending || !couponInput.trim()}
                      >
                        {applyCouponMutation.isPending ? "..." : "APPLY"}
                      </button>
                    </form>
                    {couponError && <p className={styles.couponErrorText}>{couponError}</p>}
                  </div>
                )}
              </div>

              {/* 2. Price Details Breakdown */}
              <div className={styles.priceDetailsSection}>
                <div className={styles.sectionKicker}>
                  PRICE DETAILS ({totalItemUnits} {totalItemUnits === 1 ? "Item" : "Items"})
                </div>

                <div className={styles.breakdownList}>
                  <div className={styles.breakdownRow}>
                    <span>Total MRP</span>
                    <span>{formatPriceINR(totalMrp)}</span>
                  </div>

                  {mrpDiscount > 0 && (
                    <div className={styles.breakdownRow}>
                      <span>Discount on MRP</span>
                      <span className={styles.savingsGreen}>
                        -{formatPriceINR(mrpDiscount)}
                      </span>
                    </div>
                  )}

                  <div className={styles.breakdownRow}>
                    <span>Coupon Discount</span>
                    {couponDiscount > 0 ? (
                      <span className={styles.savingsGreen}>
                        -{formatPriceINR(couponDiscount)}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={styles.inlineApplyCouponLink}
                        onClick={() => couponInputRef.current?.focus()}
                      >
                        Apply Coupon
                      </button>
                    )}
                  </div>

                  <div className={styles.breakdownRow}>
                    <span>Delivery Fee</span>
                    <span>
                      {deliveryCharge === 0 ? (
                        <span className={styles.freeDeliveryTag}>FREE</span>
                      ) : (
                        formatPriceINR(deliveryCharge)
                      )}
                    </span>
                  </div>
                </div>

                <div className={styles.breakdownTotal}>
                  <span>Total Amount</span>
                  <span className={styles.totalAmountVal}>{formatPriceINR(payableTotal)}</span>
                </div>

                <div className={styles.taxNotice}>Inclusive of all applicable GST taxes</div>
              </div>

              {/* 3. Accepted Payment Modes — Strictly COD & UPI Only */}
              <div className={styles.paymentModesBox}>
                <span className={styles.paymentModesLabel}>Payment Modes Accepted:</span>
                <div className={styles.paymentModesPills}>
                  <span className={styles.paymentModePill}>UPI (GPay / PhonePe)</span>
                  <span className={styles.paymentModePill}>Cash on Delivery (COD)</span>
                </div>
              </div>

              {/* 4. Place Order Primary CTA (Dark Maroon with White Font) */}
              <button
                type="button"
                className={styles.placeOrderBtn}
                disabled={outOfStockCount > 0}
                onClick={() => navigate("/checkout")}
              >
                <span>PLACE ORDER</span>
                <ArrowRight size={17} />
              </button>

              <p className={styles.legalAgreement}>
                By placing the order, you agree to Bagodi&apos;s{" "}
                <Link to="/policies/terms">Terms of Use</Link> and{" "}
                <Link to="/policies/returns">Exchange Policy</Link> (Exchange only • No returns or refunds).
              </p>

              <div className={styles.trustFoot}>
                <ShieldCheck size={14} color="#003C54" />
                <span>100% Authentic Apparel • Insured Bidar Dispatch</span>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Sticky Bottom Checkout Bar */}
      <div className={styles.mobileStickyBar}>
        <div className={styles.mobileStickyTotal}>
          <span className={styles.mobileStickyAmount}>{formatPriceINR(payableTotal)}</span>
          <span className={styles.mobileStickySub}>
            {totalItemUnits} {totalItemUnits === 1 ? "Garment" : "Garments"} • UPI / COD
          </span>
        </div>
        <button
          type="button"
          className={styles.mobileStickyBtn}
          disabled={outOfStockCount > 0}
          onClick={() => navigate("/checkout")}
        >
          <span>PLACE ORDER</span>
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
};
