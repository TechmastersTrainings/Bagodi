import React, { useState, useEffect, useMemo } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { defaultApiClient } from "@bagodi/api-client";
import { Product, ProductImage, Category, Brand, ProductVariant } from "@bagodi/shared-types";
import { Modal, Button, TextInput, ApiErrorCard } from "@bagodi/shared-components";
import { ProductPhotoManager } from "./ProductPhotoManager";
import { CheckCircle, ExternalLink, Globe, Plus, Sparkles, Trash2 } from "lucide-react";

function getStorefrontBaseUrl(): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "http://localhost:3000";
    }
  }
  return "https://www.bagodi.in";
}

export interface ProductEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
}

export const ProductEditModal: React.FC<ProductEditModalProps> = ({
  isOpen,
  onClose,
  product,
}) => {
  const queryClient = useQueryClient();
  const [name, setName] = useState<string>("");
  const [slug, setSlug] = useState<string>("");
  const [basePrice, setBasePrice] = useState<number>(0);
  const [categoryId, setCategoryId] = useState<string>("");
  const [brandId, setBrandId] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [fabricDetails, setFabricDetails] = useState<string>("");
  const [careInstructions, setCareInstructions] = useState<string>("");
  const [photos, setPhotos] = useState<ProductImage[]>([]);
  const [localVariants, setLocalVariants] = useState<ProductVariant[]>([]);
  const [variantStocks, setVariantStocks] = useState<Record<string, number>>({});
  const [newSizeLabel, setNewSizeLabel] = useState<string>("");
  const [newSizeStock, setNewSizeStock] = useState<number>(0);
  const [isLive, setIsLive] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["admin-categories"],
    queryFn: () => defaultApiClient.get<Category[]>("/categories"),
    enabled: isOpen,
  });

  const { data: rawBrands = [] } = useQuery<Brand[]>({
    queryKey: ["admin-brands"],
    queryFn: async () => {
      try {
        return await defaultApiClient.get<Brand[]>("/platform/catalog/brands");
      } catch {
        try {
          return await defaultApiClient.get<Brand[]>("/merchant/catalog/brands");
        } catch {
          return await defaultApiClient.get<Brand[]>("/brands");
        }
      }
    },
    enabled: isOpen,
  });

  const brands = useMemo(() => {
    const bySlug = new Map<string, Brand>();
    for (const b of rawBrands) {
      if ((b as any).is_active === false || b.isActive === false) continue;
      const key = (b.slug || b.name).toLowerCase();
      if (!bySlug.has(key)) bySlug.set(key, b);
    }
    return Array.from(bySlug.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [rawBrands]);

  useEffect(() => {
    if (product) {
      setName(product.name || "");
      setSlug(product.slug || "");
      setBasePrice(product.basePrice || 0);
      setCategoryId(product.category?.id || (product as any).categoryId || (product as any).category_id || "");
      setBrandId(product.brand?.id || (product as any).brandId || (product as any).brand_id || "");
      setDescription(product.description || "");
      setFabricDetails(product.fabricDetails || (product as any).fabric_details || "");
      setCareInstructions(product.careInstructions || (product as any).care_instructions || "");
      setPhotos(product.images || []);
      const vars = product.variants || [];
      setLocalVariants(vars);
      const stockInit: Record<string, number> = {};
      for (const v of vars) {
        stockInit[v.id] = Math.max(0, Number(v.availableStock ?? (v as any).available_qty ?? 0) || 0);
      }
      setVariantStocks(stockInit);
      setNewSizeLabel("");
      setNewSizeStock(0);
      setIsLive(Boolean(product.isActive && !product.isArchived));
      setApiError(null);
      setSuccessMsg(null);
    }
  }, [product, isOpen]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) =>
      defaultApiClient.put<Product>(`/products/${product?.id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products-list"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-list"] });
      queryClient.invalidateQueries({ queryKey: ["stock-valuation"] });
      setSuccessMsg(`Garment "${name}" successfully updated.`);
      setTimeout(() => {
        onClose();
      }, 900);
    },
    onError: (err: unknown) => {
      setApiError(err instanceof Error ? err.message : "Failed to save garment changes.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => defaultApiClient.delete(`/products/${product?.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products-list"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-list"] });
      queryClient.invalidateQueries({ queryKey: ["stock-valuation"] });
      onClose();
    },
    onError: (err: unknown) => {
      setApiError(err instanceof Error ? err.message : "Failed to permanently delete garment.");
    },
  });

  const addVariantMutation = useMutation({
    mutationFn: (payload: { size: string; initialStock: number }) =>
      defaultApiClient.post<ProductVariant>("/variants", {
        productId: product?.id,
        name: `${name || product?.name || "Garment"} - ${payload.size}`,
        size: payload.size,
        colorName: "Standard",
        mrp: Number(basePrice) || 1,
        sellingPrice: Number(basePrice) || 1,
        initialStock: payload.initialStock,
      }),
    onSuccess: (createdVariant) => {
      setLocalVariants((prev) => [...prev, createdVariant]);
      const qty = Math.max(
        0,
        Math.floor(Number(createdVariant.availableStock ?? (createdVariant as any).available_qty ?? newSizeStock) || 0)
      );
      setVariantStocks((prev) => ({ ...prev, [createdVariant.id]: qty }));
      setNewSizeLabel("");
      setNewSizeStock(0);
      queryClient.invalidateQueries({ queryKey: ["admin-products-list"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-list"] });
      queryClient.invalidateQueries({ queryKey: ["stock-valuation"] });
    },
    onError: (err: unknown) => {
      setApiError(err instanceof Error ? err.message : "Failed to add size variant.");
    },
  });

  const deleteVariantMutation = useMutation({
    mutationFn: (variantId: string) => defaultApiClient.delete(`/variants/${variantId}`),
    onSuccess: (_res, variantId) => {
      setLocalVariants((prev) => prev.filter((v) => v.id !== variantId));
      setVariantStocks((prev) => {
        const next = { ...prev };
        delete next[variantId];
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["admin-products-list"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-list"] });
      queryClient.invalidateQueries({ queryKey: ["stock-valuation"] });
    },
    onError: (err: unknown) => {
      setApiError(err instanceof Error ? err.message : "Failed to delete size variant.");
    },
  });

  if (!product || !isOpen) return null;

  const buildVariantStocksPayload = () =>
    localVariants.map((v) => ({
      variantId: v.id,
      quantity: Math.max(
        0,
        Math.floor(Number(variantStocks[v.id] ?? v.availableStock ?? (v as any).available_qty ?? 0) || 0)
      ),
    }));

  const buildBasePayload = () => {
    const selectedCat = categories.find((c) => c.id === categoryId) || product.category;
    return {
      name: name.trim(),
      slug: slug.trim() || undefined,
      basePrice: Number(basePrice) || 0,
      categoryId,
      brandId: brandId || undefined,
      category: selectedCat,
      description,
      fabricDetails,
      careInstructions,
      images: photos,
      variantStocks: buildVariantStocksPayload(),
    };
  };

  const handleSaveOnly = () => {
    setApiError(null);
    updateMutation.mutate(buildBasePayload());
  };

  const handleToggleLive = (targetLiveState: boolean) => {
    setApiError(null);
    setIsLive(targetLiveState);
    updateMutation.mutate({
      ...buildBasePayload(),
      status: targetLiveState ? "active" : "draft",
      isPublished: targetLiveState,
      isActive: targetLiveState,
      isArchived: false,
    });
  };

  const storefrontUrl = `${getStorefrontBaseUrl()}/product/${slug || product.slug}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Edit Garment & Publish: ${product.name}`}
      maxWidth="840px"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {apiError && <ApiErrorCard message={apiError} />}

        {successMsg && (
          <div
            style={{
              padding: "10px 14px",
              background: "#E8F5E9",
              border: "1px solid #A5D6A7",
              borderRadius: "8px",
              color: "#1B5E20",
              fontSize: "12px",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <CheckCircle size={15} />
            {successMsg}
          </div>
        )}

        {/* Live Status Header Banner */}
        <div
          style={{
            padding: "12px 16px",
            background: isLive ? "#E8F5E9" : "#FFF9EE",
            border: `1px solid ${isLive ? "#A5D6A7" : "#E8D8B0"}`,
            borderRadius: 8,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Globe size={18} color={isLive ? "#2E7D32" : "#B08A3E"} />
            <div>
              <div style={{ fontSize: "12px", fontWeight: 700, color: isLive ? "#1B5E20" : "#B08A3E" }}>
                {isLive ? "PUBLISHED LIVE ON PUBLIC STORE" : "STAGED DRAFT (NOT VISIBLE TO PUBLIC)"}
              </div>
              <div style={{ fontSize: "11px", color: "#7A807C" }}>
                {isLive
                  ? "Customers can browse, zoom photos, and purchase this apparel on the public storefront."
                  : "Staged from inventory. Review photography, pricing, and category, then make it live."}
              </div>
            </div>
          </div>
          {isLive && (
            <a
              href={storefrontUrl}
              target="_blank"
              rel="noreferrer"
              style={{
                fontSize: "11px",
                fontWeight: 600,
                color: "#1B5E20",
                textDecoration: "underline",
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              View on Storefront <ExternalLink size={12} />
            </a>
          )}
        </div>

        {/* Title & Slug Row */}
        <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 12 }}>
          <TextInput
            label="Garment Title"
            value={name}
            onChange={(e) => setName(e.target.value)}
            isRequired
          />
          <TextInput
            label="URL Slug"
            value={slug}
            onChange={(e) =>
              setSlug(
                e.target.value
                  .toLowerCase()
                  .replace(/[^a-z0-9-]+/g, "-")
              )
            }
            isRequired
          />
        </div>

        {/* Category, Brand & Price Row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
          <div>
            <label style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#4A4E4B" }}>
              Category *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              style={{
                width: "100%",
                height: 40,
                marginTop: 4,
                borderRadius: 6,
                border: "1px solid #E5E1D8",
                background: "#FFFFFF",
                padding: "0 10px",
                fontSize: "12px",
                color: "#111412",
              }}
            >
              <option value="">Select Category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#4A4E4B" }}>
              Brand / Label *
            </label>
            <select
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              style={{
                width: "100%",
                height: 40,
                marginTop: 4,
                borderRadius: 6,
                border: "1px solid #E5E1D8",
                background: "#FFFFFF",
                padding: "0 10px",
                fontSize: "12px",
                color: "#111412",
              }}
            >
              <option value="">Select Brand</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <TextInput
            label="Base Price (INR) *"
            type="number"
            min={0}
            value={basePrice}
            onChange={(e) => setBasePrice(Number(e.target.value))}
            isRequired
          />
        </div>

        {/* Variants & Inventory Stock by Size */}
        <div
          style={{
            background: "#FAF8F3",
            border: "1px solid #E5E1D8",
            borderRadius: 8,
            padding: "12px 14px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#4A4E4B" }}>
              Sizes &amp; Inventory Stock ({localVariants.length} Variant{localVariants.length === 1 ? "" : "s"} · 0 = Out of Stock)
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {localVariants.map((v) => {
              const qty = variantStocks[v.id] ?? v.availableStock ?? (v as any).available_qty ?? 0;
              return (
                <div
                  key={v.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 10px",
                    borderRadius: 6,
                    background: "#FFFFFF",
                    border: qty === 0 ? "1px solid rgba(197, 34, 31, 0.5)" : "1px solid #E5E1D8",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#111412" }}>
                      {v.size || v.sku || "FREE"}
                    </div>
                    <div style={{ fontSize: "10px", color: "#7A807C", fontFamily: "var(--font-mono)" }}>
                      {v.sku}
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={qty}
                    aria-label={`Stock for size ${v.size || v.sku || "FREE"}`}
                    onChange={(e) => {
                      const next = e.target.value === "" ? 0 : Math.max(0, Math.floor(Number(e.target.value) || 0));
                      setVariantStocks((prev) => ({ ...prev, [v.id]: next }));
                    }}
                    style={{
                      width: 68,
                      height: 28,
                      padding: "0 8px",
                      borderRadius: 5,
                      border: "1px solid #D8D2C5",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: qty === 0 ? "#C5221F" : "#111412",
                    }}
                  />
                  {localVariants.length > 1 && (
                    <button
                      type="button"
                      title={`Remove size ${v.size || "variant"}`}
                      disabled={deleteVariantMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`Remove size "${v.size || v.sku}" from "${product.name}"?`)) {
                          deleteVariantMutation.mutate(v.id);
                        }
                      }}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "#C5221F",
                        cursor: "pointer",
                        padding: 2,
                        display: "inline-flex",
                        alignItems: "center",
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quick Add Size */}
          <div style={{ display: "flex", gap: 8, marginTop: 10, paddingTop: 10, borderTop: "1px dashed #E5E1D8", alignItems: "center", flexWrap: "wrap" }}>
            <input
              type="text"
              value={newSizeLabel}
              onChange={(e) => setNewSizeLabel(e.target.value)}
              placeholder="Add Size (e.g. XXL, 42, FREE)"
              style={{
                flex: "1 1 160px",
                height: 32,
                padding: "0 10px",
                borderRadius: 6,
                border: "1px solid #D8D2C5",
                fontSize: "12px",
                background: "#FFFFFF",
              }}
            />
            <input
              type="number"
              min={0}
              step={1}
              value={newSizeStock}
              onChange={(e) => setNewSizeStock(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              aria-label="New size initial stock"
              placeholder="Stock"
              style={{
                width: 82,
                height: 32,
                padding: "0 8px",
                borderRadius: 6,
                border: "1px solid #D8D2C5",
                fontSize: "12px",
                background: "#FFFFFF",
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              leftIcon={<Plus size={13} />}
              isLoading={addVariantMutation.isPending}
              onClick={() => {
                const sz = newSizeLabel.trim().toUpperCase();
                if (!sz) {
                  setApiError("Enter a size label before adding (e.g. S, M, XL, 42).");
                  return;
                }
                setApiError(null);
                addVariantMutation.mutate({ size: sz, initialStock: newSizeStock });
              }}
            >
              Add Size
            </Button>
          </div>
        </div>

        {/* Description & Craftsmanship */}
        <div>
          <label style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#4A4E4B" }}>
            Garment Description & Craftsmanship *
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            style={{
              width: "100%",
              marginTop: 4,
              borderRadius: 6,
              border: "1px solid #E5E1D8",
              padding: 10,
              fontFamily: "inherit",
              fontSize: "12px",
              color: "#111412",
              background: "#FFFFFF",
            }}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <TextInput
            label="Fabric & Weave"
            value={fabricDetails}
            onChange={(e) => setFabricDetails(e.target.value)}
            placeholder="e.g. 100% Pure Mulberry Silk / Zari Border"
          />
          <TextInput
            label="Care Instructions"
            value={careInstructions}
            onChange={(e) => setCareInstructions(e.target.value)}
            placeholder="Dry Clean Only"
          />
        </div>

        {/* Photos 1 - 4 Manager */}
        <ProductPhotoManager images={photos} onChange={setPhotos} maxPhotos={4} />

        {/* Footer Actions */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #EBE7DF",
            paddingTop: 16,
            marginTop: 8,
          }}
        >
          <div style={{ display: "flex", gap: 8 }}>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<Trash2 size={13} color="#C5221F" />}
              isLoading={deleteMutation.isPending}
              style={{ color: "#C5221F" }}
              onClick={() => {
                if (
                  window.confirm(
                    `Permanently delete "${product.name}"? This removes the product, its variants, and its R2 images from storage.`
                  )
                ) {
                  setApiError(null);
                  deleteMutation.mutate();
                }
              }}
            >
              Delete Product
            </Button>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={updateMutation.isPending}
              onClick={handleSaveOnly}
            >
              {isLive ? "Save Changes" : "Save Draft"}
            </Button>

            {isLive ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={updateMutation.isPending}
                onClick={() => handleToggleLive(false)}
                style={{ borderColor: "#E31B23", color: "#E31B23" }}
              >
                Unpublish to Staged
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                isLoading={updateMutation.isPending}
                onClick={() => handleToggleLive(true)}
                style={{
                  background: "#2E7D32",
                  color: "#FFFFFF",
                  boxShadow: "0 2px 8px rgba(46, 125, 50, 0.25)",
                }}
              >
                <Sparkles size={14} style={{ marginRight: 6 }} />
                Make Live on Public Website
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
