import React, { useState, useRef } from "react";
import { Category, Brand, Product, ProductImage } from "@bagodi/shared-types";
import { Plus, Trash2, Copy, ChevronDown, ChevronUp, CheckCircle2, Layers, X } from "lucide-react";
import { Button } from "../button/Button";
import { TextInput } from "../input/TextInput";
import { ApiErrorCard } from "../states/ErrorState";
import styles from "./InlineBatchGarmentForm.module.css";

export const PRESET_ALPHA_SIZES = ["FREE", "XS", "S", "M", "L", "XL", "XXL", "3XL"];
export const PRESET_NUMERIC_SIZES = ["36", "38", "39", "40", "42", "44", "46"];

export interface GarmentBatchVariantPayload {
  name: string;
  size: string;
  color: string;
  mrp: number;
  sellingPrice: number;
  initialStock: number;
  status: "active";
}

export interface GarmentBatchSubmitPayload {
  name: string;
  slug: string;
  description: string;
  fabricDetails?: string;
  careInstructions?: string;
  categoryId: string;
  brandId: string;
  basePrice: number;
  initialStock: number;
  returnEligible: boolean;
  exchangeEligible: boolean;
  returnWindowDays: number;
  sizes: string[];
  variants: GarmentBatchVariantPayload[];
  images: ProductImage[];
}

export interface GarmentDraftRow {
  localId: string;
  name: string;
  slug: string;
  slugManuallyEdited: boolean;
  categoryId: string;
  brandId: string;
  basePrice: string;
  initialStock: string;
  selectedSizes: string[];
  sizeStocks: Record<string, number>;
  customizedSizes: string[];
  customSizeInput: string;
  description: string;
  fabricDetails: string;
  careInstructions: string;
  photos: ProductImage[];
  isCollapsed: boolean;
  fieldErrors: Record<string, string>;
  submitError: string | null;
  savedProductId: string | null;
}

export interface InlineBatchGarmentFormProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  brands: Brand[];
  onCreateGarment: (payload: GarmentBatchSubmitPayload) => Promise<Product>;
  onBatchSaved?: (createdProducts: Product[]) => void;
  renderPhotoManager: (
    images: ProductImage[],
    onChange: (images: ProductImage[]) => void,
    rowKey: string
  ) => React.ReactNode;
  validatePayload?: (payload: GarmentBatchSubmitPayload) => Record<string, string>;
}

/** Generate a clean URL slug from a garment title. */
export function slugifyGarmentTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Create an empty garment draft row with optional inherited defaults. */
export function createEmptyGarmentRow(
  localId: string,
  template?: Partial<Pick<
    GarmentDraftRow,
    | "categoryId"
    | "brandId"
    | "basePrice"
    | "initialStock"
    | "selectedSizes"
    | "sizeStocks"
    | "customizedSizes"
    | "description"
    | "fabricDetails"
    | "careInstructions"
  >>
): GarmentDraftRow {
  const sizes = template?.selectedSizes && template.selectedSizes.length > 0
    ? [...template.selectedSizes]
    : ["FREE"];
  const initialStock = template?.initialStock ?? "0";
  const defaultStockNum = normalizeStock(initialStock);
  const sizeStocks: Record<string, number> = {};
  for (const sz of sizes) {
    sizeStocks[sz] = template?.sizeStocks?.[sz] ?? defaultStockNum;
  }

  return {
    localId,
    name: "",
    slug: "",
    slugManuallyEdited: false,
    categoryId: template?.categoryId ?? "",
    brandId: template?.brandId ?? "",
    basePrice: template?.basePrice ?? "0",
    initialStock,
    selectedSizes: sizes,
    sizeStocks,
    customizedSizes: template?.customizedSizes ? [...template.customizedSizes] : [],
    customSizeInput: "",
    description: template?.description ?? "",
    fabricDetails: template?.fabricDetails ?? "",
    careInstructions: template?.careInstructions ?? "",
    photos: [],
    isCollapsed: false,
    fieldErrors: {},
    submitError: null,
    savedProductId: null,
  };
}

function normalizeStock(val: string | number): number {
  const num = Number(val);
  if (!Number.isFinite(num) || Number.isNaN(num)) return 0;
  return Math.max(0, Math.floor(num));
}

function buildPayloadForRow(row: GarmentDraftRow): GarmentBatchSubmitPayload {
  const trimmedName = row.name.trim();
  const parsedPrice = Number(row.basePrice);
  const basePrice = Number.isFinite(parsedPrice) ? Math.max(0, parsedPrice) : -1;
  const fallbackStock = normalizeStock(row.initialStock);

  const variants: GarmentBatchVariantPayload[] = row.selectedSizes.map((sz) => {
    const stockForSize = Math.max(0, Math.floor(Number(row.sizeStocks[sz] ?? fallbackStock) || 0));
    return {
      name: `${trimmedName} - ${sz}`,
      size: sz,
      color: "Standard",
      mrp: basePrice,
      sellingPrice: basePrice,
      initialStock: stockForSize,
      status: "active",
    };
  });

  return {
    name: trimmedName,
    slug: row.slug.trim(),
    description: row.description.trim(),
    fabricDetails: row.fabricDetails.trim() || undefined,
    careInstructions: row.careInstructions.trim() || undefined,
    categoryId: row.categoryId,
    brandId: row.brandId,
    basePrice,
    initialStock: fallbackStock,
    returnEligible: true,
    exchangeEligible: true,
    returnWindowDays: 7,
    sizes: [...row.selectedSizes],
    variants,
    images: row.photos,
  };
}

function validateGarmentRow(
  row: GarmentDraftRow,
  externalValidate?: (payload: GarmentBatchSubmitPayload) => Record<string, string>
): Record<string, string> {
  const payload = buildPayloadForRow(row);
  const errors: Record<string, string> = {};

  if (payload.name.length < 3) {
    errors.name = "Product name must be at least 3 characters";
  }
  if (payload.slug.length < 3) {
    errors.slug = "Slug must be at least 3 characters";
  } else if (!/^[a-z0-9-]+$/.test(payload.slug)) {
    errors.slug = "Slug must contain only lowercase letters, numbers, and hyphens";
  }
  if (!payload.categoryId) {
    errors.categoryId = "Please select a category";
  }
  if (!payload.brandId) {
    errors.brandId = "Please select a brand";
  }
  if (!Number.isFinite(payload.basePrice) || payload.basePrice < 0) {
    errors.basePrice = "Base price must be greater than or equal to 0";
  }
  if (payload.description.length < 10) {
    errors.description = "Please provide a detailed garment description (at least 10 characters)";
  }
  if (row.selectedSizes.length === 0) {
    errors.sizes = "Select at least one size";
  }

  if (externalValidate) {
    const extErrors = externalValidate(payload);
    for (const [key, msg] of Object.entries(extErrors)) {
      if (msg && !errors[key]) {
        errors[key] = msg;
      }
    }
  }

  return errors;
}

/**
 * Inline multi-garment batch creation panel for admin catalogues.
 * Renders directly within the page (never as a floating modal) so merchants
 * can queue, duplicate, and save multiple garments in a single workflow.
 */
export const InlineBatchGarmentForm: React.FC<InlineBatchGarmentFormProps> = ({
  isOpen,
  onClose,
  categories,
  brands,
  onCreateGarment,
  onBatchSaved,
  renderPhotoManager,
  validatePayload,
}) => {
  const nextIdRef = useRef(2);
  const [rows, setRows] = useState<GarmentDraftRow[]>(() => [createEmptyGarmentRow("garment-1")]);
  const [isSavingBatch, setIsSavingBatch] = useState(false);
  const [batchBanner, setBatchBanner] = useState<{ type: "error" | "info"; text: string } | null>(null);

  if (!isOpen) return null;

  const generateRowId = () => {
    const id = `garment-${nextIdRef.current}`;
    nextIdRef.current += 1;
    return id;
  };

  const resetForm = () => {
    nextIdRef.current = 2;
    setRows([createEmptyGarmentRow("garment-1")]);
    setBatchBanner(null);
  };

  const handleClose = () => {
    if (isSavingBatch) return;
    resetForm();
    onClose();
  };

  const updateRow = (localId: string, updater: (row: GarmentDraftRow) => GarmentDraftRow) => {
    setRows((prev) => prev.map((r) => (r.localId === localId ? updater(r) : r)));
  };

  const addAnotherGarment = () => {
    const lastUnsaved = [...rows].reverse().find((r) => !r.savedProductId) || rows[rows.length - 1];
    const newRow = createEmptyGarmentRow(generateRowId(), {
      categoryId: lastUnsaved?.categoryId || "",
      brandId: lastUnsaved?.brandId || "",
    });
    setRows((prev) => [...prev, newRow]);
    setBatchBanner(null);
  };

  const duplicateRow = (source: GarmentDraftRow) => {
    const cloned = createEmptyGarmentRow(generateRowId(), {
      categoryId: source.categoryId,
      brandId: source.brandId,
      basePrice: source.basePrice,
      initialStock: source.initialStock,
      selectedSizes: source.selectedSizes,
      sizeStocks: source.sizeStocks,
      customizedSizes: source.customizedSizes,
      description: source.description,
      fabricDetails: source.fabricDetails,
      careInstructions: source.careInstructions,
    });
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.localId === source.localId);
      if (idx === -1) return [...prev, cloned];
      return [...prev.slice(0, idx + 1), cloned, ...prev.slice(idx + 1)];
    });
    setBatchBanner(null);
  };

  const removeRow = (localId: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.localId !== localId));
    setBatchBanner(null);
  };

  const applyFirstCategoryAndBrandToAll = () => {
    const first = rows[0];
    if (!first || (!first.categoryId && !first.brandId)) return;
    setRows((prev) =>
      prev.map((r, index) => {
        if (index === 0 || r.savedProductId) return r;
        const nextFieldErrors = { ...r.fieldErrors };
        if (first.categoryId) delete nextFieldErrors.categoryId;
        if (first.brandId) delete nextFieldErrors.brandId;
        return {
          ...r,
          categoryId: first.categoryId || r.categoryId,
          brandId: first.brandId || r.brandId,
          fieldErrors: nextFieldErrors,
        };
      })
    );
  };

  const handleTitleChange = (localId: string, value: string) => {
    updateRow(localId, (row) => {
      const nextSlug = row.slugManuallyEdited ? row.slug : slugifyGarmentTitle(value);
      const nextErrors = { ...row.fieldErrors };
      delete nextErrors.name;
      if (!row.slugManuallyEdited) delete nextErrors.slug;
      return {
        ...row,
        name: value,
        slug: nextSlug,
        fieldErrors: nextErrors,
        submitError: null,
      };
    });
  };

  const handleSlugChange = (localId: string, value: string) => {
    updateRow(localId, (row) => {
      const nextErrors = { ...row.fieldErrors };
      delete nextErrors.slug;
      return {
        ...row,
        slug: value,
        slugManuallyEdited: value.trim().length > 0,
        fieldErrors: nextErrors,
        submitError: null,
      };
    });
  };

  const handleDefaultStockChange = (localId: string, rawVal: string) => {
    updateRow(localId, (row) => {
      const normalized = normalizeStock(rawVal);
      const customizedSet = new Set(row.customizedSizes);
      const nextStocks: Record<string, number> = { ...row.sizeStocks };
      for (const sz of row.selectedSizes) {
        if (!customizedSet.has(sz)) {
          nextStocks[sz] = normalized;
        }
      }
      const nextErrors = { ...row.fieldErrors };
      delete nextErrors.initialStock;
      return {
        ...row,
        initialStock: rawVal,
        sizeStocks: nextStocks,
        fieldErrors: nextErrors,
      };
    });
  };

  const toggleSizeForRow = (localId: string, sz: string) => {
    updateRow(localId, (row) => {
      const defaultNum = normalizeStock(row.initialStock);
      if (row.selectedSizes.includes(sz)) {
        if (row.selectedSizes.length <= 1) return row;
        return {
          ...row,
          selectedSizes: row.selectedSizes.filter((s) => s !== sz),
          customizedSizes: row.customizedSizes.filter((s) => s !== sz),
        };
      }

      const nextSizes =
        row.selectedSizes.length === 1 && row.selectedSizes[0] === "FREE" && sz !== "FREE"
          ? [sz]
          : sz === "FREE"
          ? ["FREE"]
          : [...row.selectedSizes.filter((s) => s !== "FREE"), sz];

      return {
        ...row,
        selectedSizes: nextSizes,
        sizeStocks: {
          ...row.sizeStocks,
          [sz]: row.sizeStocks[sz] !== undefined ? row.sizeStocks[sz] : defaultNum,
        },
      };
    });
  };

  const addCustomSizeForRow = (localId: string) => {
    updateRow(localId, (row) => {
      const trimmed = row.customSizeInput.trim().toUpperCase();
      if (!trimmed || row.selectedSizes.includes(trimmed)) {
        return { ...row, customSizeInput: "" };
      }
      const defaultNum = normalizeStock(row.initialStock);
      return {
        ...row,
        selectedSizes: [...row.selectedSizes.filter((s) => s !== "FREE"), trimmed],
        sizeStocks: {
          ...row.sizeStocks,
          [trimmed]: row.sizeStocks[trimmed] !== undefined ? row.sizeStocks[trimmed] : defaultNum,
        },
        customSizeInput: "",
      };
    });
  };

  const handleSizeStockChange = (localId: string, sz: string, rawVal: string) => {
    const parsed = normalizeStock(rawVal);
    updateRow(localId, (row) => ({
      ...row,
      customizedSizes: row.customizedSizes.includes(sz)
        ? row.customizedSizes
        : [...row.customizedSizes, sz],
      sizeStocks: { ...row.sizeStocks, [sz]: parsed },
    }));
  };

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingBatch) return;
    setBatchBanner(null);

    const unsavedRows = rows.filter((r) => !r.savedProductId);
    if (unsavedRows.length === 0) {
      handleClose();
      return;
    }

    // Check duplicate slugs within unsaved batch rows
    const slugCounts = new Map<string, number>();
    for (const r of unsavedRows) {
      const slug = r.slug.trim();
      if (slug) {
        slugCounts.set(slug, (slugCounts.get(slug) || 0) + 1);
      }
    }

    let hasValidationError = false;
    const validatedRows = rows.map((row) => {
      if (row.savedProductId) return row;
      const errors = validateGarmentRow(row, validatePayload);
      const slug = row.slug.trim();
      if (slug && (slugCounts.get(slug) || 0) > 1 && !errors.slug) {
        errors.slug = "Duplicate URL slug in this batch — give each garment a unique slug";
      }
      if (Object.keys(errors).length > 0) {
        hasValidationError = true;
      }
      return {
        ...row,
        fieldErrors: errors,
        submitError: null,
        isCollapsed: Object.keys(errors).length > 0 ? false : row.isCollapsed,
      };
    });

    setRows(validatedRows);

    if (hasValidationError) {
      setBatchBanner({
        type: "error",
        text: "Please fix the highlighted fields before saving the batch.",
      });
      return;
    }

    setIsSavingBatch(true);
    const createdProducts: Product[] = [];
    let failureCount = 0;

    for (const row of validatedRows) {
      if (row.savedProductId) continue;
      const payload = buildPayloadForRow(row);
      try {
        const created = await onCreateGarment(payload);
        createdProducts.push(created);
        setRows((prev) =>
          prev.map((curr) =>
            curr.localId === row.localId
              ? {
                  ...curr,
                  savedProductId: created.id || "saved",
                  submitError: null,
                  fieldErrors: {},
                  isCollapsed: true,
                }
              : curr
          )
        );
      } catch (err) {
        failureCount += 1;
        const message =
          err instanceof Error
            ? err.message
            : "Failed to save garment. Check slug uniqueness and required fields.";
        setRows((prev) =>
          prev.map((curr) =>
            curr.localId === row.localId
              ? { ...curr, submitError: message, isCollapsed: false }
              : curr
          )
        );
      }
    }

    setIsSavingBatch(false);

    if (createdProducts.length > 0 && onBatchSaved) {
      onBatchSaved(createdProducts);
    }

    if (failureCount === 0) {
      resetForm();
      onClose();
    } else {
      setBatchBanner({
        type: "error",
        text:
          createdProducts.length > 0
            ? `Saved ${createdProducts.length} garment${createdProducts.length === 1 ? "" : "s"}, while ${failureCount} could not be saved. Review the highlighted item${failureCount === 1 ? "" : "s"} below and retry.`
            : `${failureCount} garment${failureCount === 1 ? "" : "s"} failed to save. Please check the error details below.`,
      });
    }
  };

  const unsavedCount = rows.filter((r) => !r.savedProductId).length;
  const savedCount = rows.length - unsavedCount;
  const totalVariants = rows
    .filter((r) => !r.savedProductId)
    .reduce((acc, r) => acc + r.selectedSizes.length, 0);
  const canApplySharedMeta = rows.length > 1 && Boolean(rows[0]?.categoryId || rows[0]?.brandId);

  return (
    <section
      id="inline-garment-creator"
      className={styles.panel}
      aria-label="Add Multiple Garments Inline Form"
    >
      <div className={styles.panelHeader}>
        <div>
          <div className={styles.headerTitleGroup}>
            <h2 className={styles.panelTitle}>Add Garments to Catalogue</h2>
            <span className={styles.queueBadge}>
              {rows.length} {rows.length === 1 ? "Garment" : "Garments"} in Queue
            </span>
            {savedCount > 0 && (
              <span className={styles.savedPill}>
                <CheckCircle2 size={12} /> {savedCount} Saved
              </span>
            )}
          </div>
          <p className={styles.headerSubtitle}>
            Fill in one or add multiple clothes together, set stock per size, upload photos, and publish all at once.
          </p>
        </div>

        <div className={styles.headerActions}>
          {canApplySharedMeta && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              leftIcon={<Layers size={14} />}
              onClick={applyFirstCategoryAndBrandToAll}
              disabled={isSavingBatch}
            >
              Apply #1 Category & Brand to All
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            leftIcon={<Plus size={14} />}
            onClick={addAnotherGarment}
            disabled={isSavingBatch}
          >
            Add Another Garment
          </Button>
          <button
            type="button"
            className={styles.iconActionBtn}
            onClick={handleClose}
            disabled={isSavingBatch}
            aria-label="Close garment form"
          >
            <X size={14} /> Close
          </button>
        </div>
      </div>

      <form onSubmit={handleBatchSubmit} noValidate>
        {batchBanner && (
          <div style={{ padding: "var(--space-4) var(--space-5) 0" }}>
            <ApiErrorCard
              title="Batch Save Attention Required"
              message={batchBanner.text}
            />
          </div>
        )}

        <div className={styles.rowsList}>
          {rows.map((row, idx) => {
            const isSaved = Boolean(row.savedProductId);
            const hasErrors = Boolean(row.submitError) || Object.keys(row.fieldErrors).length > 0;
            const totalUnits = row.selectedSizes.reduce(
              (sum, sz) => sum + (row.sizeStocks[sz] ?? normalizeStock(row.initialStock)),
              0
            );
            const cardClasses = [
              styles.garmentCard,
              hasErrors ? styles.garmentCardError : "",
              isSaved ? styles.garmentCardSaved : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <article
                key={row.localId}
                className={cardClasses}
                data-testid={`garment-draft-${idx}`}
              >
                <div
                  className={`${styles.cardHeader} ${row.isCollapsed ? styles.cardHeaderCollapsed : ""}`}
                >
                  <div className={styles.cardTitleGroup}>
                    <span className={styles.indexPill}>#{idx + 1}</span>
                    <span className={styles.cardSummaryTitle}>
                      {row.name.trim() || `New Garment ${idx + 1}`}
                    </span>
                    <span className={styles.metaPill}>
                      {row.selectedSizes.length} {row.selectedSizes.length === 1 ? "size" : "sizes"} · {totalUnits} units
                    </span>
                    <span className={styles.metaPill}>
                      {row.photos.length}/4 photos
                    </span>
                    {isSaved && (
                      <span className={styles.savedPill}>
                        <CheckCircle2 size={12} /> Saved to Catalogue
                      </span>
                    )}
                  </div>

                  <div className={styles.cardHeaderActions}>
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      onClick={() => duplicateRow(row)}
                      disabled={isSavingBatch}
                      title="Duplicate brand, category, sizes & price into a new garment"
                    >
                      <Copy size={12} /> Duplicate
                    </button>
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      onClick={() =>
                        updateRow(row.localId, (r) => ({ ...r, isCollapsed: !r.isCollapsed }))
                      }
                    >
                      {row.isCollapsed ? (
                        <>
                          <ChevronDown size={13} /> Expand
                        </>
                      ) : (
                        <>
                          <ChevronUp size={13} /> Collapse
                        </>
                      )}
                    </button>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        className={`${styles.iconActionBtn} ${styles.removeActionBtn}`}
                        onClick={() => removeRow(row.localId)}
                        disabled={isSavingBatch}
                        aria-label={`Remove garment ${idx + 1}`}
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    )}
                  </div>
                </div>

                {!row.isCollapsed && (
                  <div className={styles.cardBody}>
                    {row.submitError && <ApiErrorCard message={row.submitError} />}

                    <div className={styles.gridTitleSlug}>
                      <TextInput
                        id={`${row.localId}-name`}
                        label="Garment Title"
                        placeholder="e.g. Classic Linen Shirt"
                        isRequired
                        disabled={isSaved || isSavingBatch}
                        value={row.name}
                        error={row.fieldErrors.name}
                        onChange={(e) => handleTitleChange(row.localId, e.target.value)}
                      />
                      <TextInput
                        id={`${row.localId}-slug`}
                        label="URL Slug"
                        placeholder="classic-linen-shirt"
                        isRequired
                        disabled={isSaved || isSavingBatch}
                        value={row.slug}
                        error={row.fieldErrors.slug}
                        onChange={(e) => handleSlugChange(row.localId, e.target.value)}
                      />
                    </div>

                    <div className={styles.gridTwo}>
                      <div>
                        <label htmlFor={`${row.localId}-category`} className={styles.fieldLabel}>
                          Category *
                        </label>
                        <select
                          id={`${row.localId}-category`}
                          className={styles.selectInput}
                          disabled={isSaved || isSavingBatch}
                          value={row.categoryId}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateRow(row.localId, (r) => {
                              const nextErrors = { ...r.fieldErrors };
                              delete nextErrors.categoryId;
                              return { ...r, categoryId: val, fieldErrors: nextErrors };
                            });
                          }}
                        >
                          <option value="">Select Category</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        {row.fieldErrors.categoryId && (
                          <span className={styles.fieldError}>{row.fieldErrors.categoryId}</span>
                        )}
                      </div>

                      <div>
                        <label htmlFor={`${row.localId}-brand`} className={styles.fieldLabel}>
                          Brand / Label *
                        </label>
                        <select
                          id={`${row.localId}-brand`}
                          className={styles.selectInput}
                          disabled={isSaved || isSavingBatch}
                          value={row.brandId}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateRow(row.localId, (r) => {
                              const nextErrors = { ...r.fieldErrors };
                              delete nextErrors.brandId;
                              return { ...r, brandId: val, fieldErrors: nextErrors };
                            });
                          }}
                        >
                          <option value="">Select Brand</option>
                          {brands.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                        {row.fieldErrors.brandId && (
                          <span className={styles.fieldError}>{row.fieldErrors.brandId}</span>
                        )}
                      </div>
                    </div>

                    <div className={styles.gridTwo}>
                      <TextInput
                        id={`${row.localId}-price`}
                        label="Base Price (INR)"
                        type="number"
                        min={0}
                        placeholder="1499"
                        isRequired
                        disabled={isSaved || isSavingBatch}
                        value={row.basePrice}
                        error={row.fieldErrors.basePrice}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateRow(row.localId, (r) => {
                            const nextErrors = { ...r.fieldErrors };
                            delete nextErrors.basePrice;
                            return { ...r, basePrice: val, fieldErrors: nextErrors };
                          });
                        }}
                      />
                      <TextInput
                        id={`${row.localId}-stock`}
                        label="Stock Quantity (Units)"
                        type="number"
                        min={0}
                        step={1}
                        placeholder="0"
                        isRequired
                        helperText="Enter 0 to mark Out of Stock, or available units per size"
                        disabled={isSaved || isSavingBatch}
                        value={row.initialStock}
                        error={row.fieldErrors.initialStock}
                        onChange={(e) => handleDefaultStockChange(row.localId, e.target.value)}
                      />
                    </div>

                    {/* Garment Size Selection & Sizing Matrix */}
                    <div className={styles.sizeBox}>
                      <div className={styles.sizeBoxHeader}>
                        <span className={styles.fieldLabel}>Available Sizes & Variants *</span>
                        <span style={{ fontSize: "var(--text-xs)", color: "var(--accent-primary)", fontWeight: 600 }}>
                          Selected ({row.selectedSizes.length}): {row.selectedSizes.join(", ")}
                        </span>
                      </div>

                      <div style={{ marginBottom: "var(--space-2)" }}>
                        <div className={styles.sizeGroupLabel}>Standard / Alpha Sizes:</div>
                        <div className={styles.sizeChipGrid}>
                          {PRESET_ALPHA_SIZES.map((sz) => {
                            const isSelected = row.selectedSizes.includes(sz);
                            return (
                              <button
                                key={sz}
                                type="button"
                                disabled={isSaved || isSavingBatch}
                                onClick={() => toggleSizeForRow(row.localId, sz)}
                                className={`${styles.sizeChip} ${isSelected ? styles.sizeChipActive : ""}`}
                              >
                                {sz} {isSelected && "✓"}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div style={{ marginBottom: "var(--space-2)" }}>
                        <div className={styles.sizeGroupLabel}>Numeric Suiting / Raymond Sizes:</div>
                        <div className={styles.sizeChipGrid}>
                          {PRESET_NUMERIC_SIZES.map((sz) => {
                            const isSelected = row.selectedSizes.includes(sz);
                            return (
                              <button
                                key={sz}
                                type="button"
                                disabled={isSaved || isSavingBatch}
                                onClick={() => toggleSizeForRow(row.localId, sz)}
                                className={`${styles.sizeChip} ${isSelected ? styles.sizeChipActive : ""}`}
                              >
                                {sz} {isSelected && "✓"}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className={styles.sizeStockMatrix}>
                        <div className={styles.sizeGroupLabel}>Stock per Selected Size (0 = Out of Stock):</div>
                        <div className={styles.sizeStockGrid}>
                          {row.selectedSizes.map((sz) => {
                            const qty = row.sizeStocks[sz] ?? normalizeStock(row.initialStock);
                            return (
                              <div
                                key={sz}
                                className={`${styles.sizeStockChip} ${qty === 0 ? styles.sizeStockChipZero : ""}`}
                              >
                                <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-primary)" }}>
                                  {sz}:
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  step={1}
                                  disabled={isSaved || isSavingBatch}
                                  value={qty}
                                  aria-label={`Garment ${idx + 1} stock for size ${sz}`}
                                  onChange={(e) => handleSizeStockChange(row.localId, sz, e.target.value)}
                                  className={`${styles.sizeStockInput} ${qty === 0 ? styles.sizeStockInputZero : ""}`}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className={styles.customSizeRow}>
                        <input
                          type="text"
                          disabled={isSaved || isSavingBatch}
                          value={row.customSizeInput}
                          onChange={(e) =>
                            updateRow(row.localId, (r) => ({ ...r, customSizeInput: e.target.value }))
                          }
                          placeholder="e.g. Free Size (6.3m), 48, Custom..."
                          className={styles.customSizeInput}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomSizeForRow(row.localId);
                            }
                          }}
                        />
                        <button
                          type="button"
                          disabled={isSaved || isSavingBatch}
                          onClick={() => addCustomSizeForRow(row.localId)}
                          className={styles.customSizeAddBtn}
                        >
                          + Add Size
                        </button>
                      </div>
                      {row.fieldErrors.sizes && (
                        <span className={styles.fieldError}>{row.fieldErrors.sizes}</span>
                      )}
                    </div>

                    <div>
                      <label htmlFor={`${row.localId}-description`} className={styles.fieldLabel}>
                        Garment Description *
                      </label>
                      <textarea
                        id={`${row.localId}-description`}
                        className={styles.textareaInput}
                        disabled={isSaved || isSavingBatch}
                        placeholder="Detailed description of craftsmanship, silhouette, and occasion..."
                        value={row.description}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateRow(row.localId, (r) => {
                            const nextErrors = { ...r.fieldErrors };
                            delete nextErrors.description;
                            return { ...r, description: val, fieldErrors: nextErrors };
                          });
                        }}
                      />
                      {row.fieldErrors.description && (
                        <span className={styles.fieldError}>{row.fieldErrors.description}</span>
                      )}
                    </div>

                    <div className={styles.gridTwo}>
                      <TextInput
                        id={`${row.localId}-fabric`}
                        label="Fabric & Weave"
                        placeholder="e.g. 100% Pure Mulberry Silk"
                        disabled={isSaved || isSavingBatch}
                        value={row.fabricDetails}
                        onChange={(e) =>
                          updateRow(row.localId, (r) => ({ ...r, fabricDetails: e.target.value }))
                        }
                      />
                      <TextInput
                        id={`${row.localId}-care`}
                        label="Care Instructions"
                        placeholder="Dry clean only"
                        disabled={isSaved || isSavingBatch}
                        value={row.careInstructions}
                        onChange={(e) =>
                          updateRow(row.localId, (r) => ({ ...r, careInstructions: e.target.value }))
                        }
                      />
                    </div>

                    {renderPhotoManager(
                      row.photos,
                      (photos) => updateRow(row.localId, (r) => ({ ...r, photos })),
                      row.localId
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <div className={styles.panelFooter}>
          <div className={styles.footerSummary}>
            {unsavedCount > 0
              ? `Ready to save ${unsavedCount} garment${unsavedCount === 1 ? "" : "s"} (${totalVariants} size variant${totalVariants === 1 ? "" : "s"})`
              : "All garments in this batch are saved"}
          </div>

          <div className={styles.footerActions}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Plus size={14} />}
              onClick={addAnotherGarment}
              disabled={isSavingBatch}
            >
              Add Another Garment
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleClose} disabled={isSavingBatch}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSavingBatch}>
              {unsavedCount <= 1
                ? "Save Garment"
                : savedCount > 0
                ? `Save Remaining Garments (${unsavedCount})`
                : `Save All Garments (${unsavedCount})`}
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
};
