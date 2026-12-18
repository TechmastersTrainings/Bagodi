import React, { useEffect, useMemo, useRef } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { defaultApiClient } from "@bagodi/api-client";
import { Category, Brand, Product } from "@bagodi/shared-types";
import { validateProductCreatePayload } from "@bagodi/validation";
import {
  InlineBatchGarmentForm,
  GarmentBatchSubmitPayload,
} from "@bagodi/shared-components";
import { ProductPhotoManager } from "./ProductPhotoManager";

export interface ProductCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (createdCount: number) => void;
}

const REQUIRED_PARTNER_BRANDS = [
  { name: "Arrow", slug: "arrow", description: "Classic formal shirts, tailored trousers, suits and modern menswear" },
  { name: "BlackBerry", slug: "blackberry", description: "Tailored menswear, blazers, suits and sharp formal essentials" },
  { name: "PepeGenes", slug: "pepegenes", description: "Contemporary denim, casual shirts, polos and fashion essentials" },
  { name: "US POLO ASSAN", slug: "us-polo-assan", description: "Smart casual polos, shirts, denim and heritage sportswear" },
  { name: "Heniis | ITALIAN COUTURE", slug: "heniis-italian-couture", description: "Italian-inspired couture suiting, blazers and luxury formalwear" },
] as const;

/** Inline multi-garment creation panel for Super Admin catalogue. */
export const ProductCreateModal: React.FC<ProductCreateModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const queryClient = useQueryClient();

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["admin-categories"],
    queryFn: () => defaultApiClient.get<Category[]>("/categories"),
    enabled: isOpen,
  });

  const {
    data: rawBrands = [],
    isFetched: isBrandsFetched,
    isError: isBrandsError,
  } = useQuery<Brand[]>({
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
  });

  const provisionedSlugsRef = useRef<Set<string>>(new Set());
  const isMountedRef = useRef<boolean>(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Ensure partner labels exist in database even before an API restart
  useEffect(() => {
    if (!isBrandsFetched || isBrandsError) return;

    const existingKeys = new Set(
      rawBrands.flatMap((b) => [b.slug?.toLowerCase(), b.name?.toLowerCase()])
    );
    const missing = REQUIRED_PARTNER_BRANDS.filter(
      (req) =>
        !existingKeys.has(req.slug.toLowerCase()) &&
        !existingKeys.has(req.name.toLowerCase()) &&
        !provisionedSlugsRef.current.has(req.slug)
    );
    if (missing.length === 0) return;

    missing.forEach((req) => provisionedSlugsRef.current.add(req.slug));

    (async () => {
      const results = await Promise.allSettled(
        missing.map(async (brand) => {
          try {
            return await defaultApiClient.post<Brand>("/platform/catalog/brands", {
              ...brand,
              is_active: true,
            });
          } catch {
            return await defaultApiClient.post<Brand>("/merchant/catalog/brands", {
              ...brand,
              is_active: true,
            });
          }
        })
      );

      const created = results
        .filter((r): r is PromiseFulfilledResult<Brand> => r.status === "fulfilled" && Boolean(r.value?.id))
        .map((r) => r.value);

      if (isMountedRef.current && created.length > 0) {
        queryClient.setQueryData<Brand[]>(["admin-brands"], (prev = []) => {
          const merged = [...prev];
          for (const b of created) {
            if (!merged.some((m) => m.id === b.id || m.slug === b.slug)) {
              merged.push(b);
            }
          }
          return merged;
        });
        queryClient.invalidateQueries({ queryKey: ["admin-brands"] });
      }
    })();
  }, [isBrandsFetched, isBrandsError, rawBrands, queryClient]);

  const brands = useMemo(() => {
    const bySlug = new Map<string, Brand>();
    for (const b of rawBrands) {
      if ((b as any).is_active === false || b.isActive === false) continue;
      const key = (b.slug || b.name).toLowerCase();
      const prev = bySlug.get(key);
      const bTenant = (b as any).tenant_id ?? (b as any).tenantId ?? null;
      if (!prev || bTenant === null) {
        bySlug.set(key, b);
      }
    }
    return Array.from(bySlug.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [rawBrands]);

  const handleCreateGarment = (payload: GarmentBatchSubmitPayload) =>
    defaultApiClient.post<Product>("/products", payload);

  const handleBatchSaved = (created: Product[]) => {
    queryClient.invalidateQueries({ queryKey: ["admin-products-list"] });
    queryClient.invalidateQueries({ queryKey: ["inventory-list"] });
    queryClient.invalidateQueries({ queryKey: ["stock-valuation"] });
    onSaved?.(created.length);
  };

  return (
    <InlineBatchGarmentForm
      isOpen={isOpen}
      onClose={onClose}
      categories={categories}
      brands={brands}
      onCreateGarment={handleCreateGarment}
      onBatchSaved={handleBatchSaved}
      validatePayload={validateProductCreatePayload}
      renderPhotoManager={(images, onChange) => (
        <ProductPhotoManager images={images} onChange={onChange} maxPhotos={4} />
      )}
    />
  );
};
