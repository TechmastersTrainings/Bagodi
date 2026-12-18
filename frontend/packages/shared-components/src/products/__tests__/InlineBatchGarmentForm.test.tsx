import "@testing-library/jest-dom/vitest";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Category, Brand, Product } from "@bagodi/shared-types";
import { InlineBatchGarmentForm } from "../InlineBatchGarmentForm";

const CATEGORIES: Category[] = [
  { id: "cat-men", name: "Men's Wear", slug: "mens-wear", isActive: true, displayOrder: 1 },
  { id: "cat-women", name: "Women's Wear", slug: "womens-wear", isActive: true, displayOrder: 2 },
];

const BRANDS: Brand[] = [
  { id: "brand-arrow", name: "Arrow", slug: "arrow", isActive: true },
  { id: "brand-bb", name: "BlackBerry", slug: "blackberry", isActive: true },
];

describe("InlineBatchGarmentForm", () => {
  it("renders inline without a floating modal dialog and submits multiple garments in one batch", async () => {
    const onCreateGarment = vi.fn().mockImplementation(async (payload) => ({
      id: `prod-${payload.slug}`,
      name: payload.name,
      slug: payload.slug,
      description: payload.description,
      categoryId: payload.categoryId,
      category: CATEGORIES[0],
      brandId: payload.brandId,
      brand: BRANDS[0],
      basePrice: payload.basePrice,
      currency: "INR",
      isActive: true,
      isArchived: false,
      returnEligible: true,
      exchangeEligible: true,
      returnWindowDays: 7,
      variants: [],
      images: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as Product));
    const onBatchSaved = vi.fn();
    const onClose = vi.fn();

    render(
      <InlineBatchGarmentForm
        isOpen={true}
        onClose={onClose}
        categories={CATEGORIES}
        brands={BRANDS}
        onCreateGarment={onCreateGarment}
        onBatchSaved={onBatchSaved}
        renderPhotoManager={() => <div data-testid="photo-manager-slot">Photos</div>}
      />
    );

    // Inline form should never mount a modal dialog backdrop
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("1 Garment in Queue")).toBeInTheDocument();

    // Fill Garment #1
    const card1 = screen.getByTestId("garment-draft-0");
    fireEvent.change(within(card1).getByLabelText(/Garment Title/i), {
      target: { value: "Arrow Classic Oxford" },
    });
    expect(within(card1).getByLabelText(/URL Slug/i)).toHaveValue("arrow-classic-oxford");

    fireEvent.change(within(card1).getByLabelText(/Category/i), {
      target: { value: "cat-men" },
    });
    fireEvent.change(within(card1).getByLabelText(/Brand \/ Label/i), {
      target: { value: "brand-arrow" },
    });
    fireEvent.change(within(card1).getByLabelText(/Base Price/i), {
      target: { value: "2199" },
    });
    fireEvent.change(within(card1).getByLabelText(/Stock Quantity/i), {
      target: { value: "5" },
    });
    fireEvent.click(within(card1).getByRole("button", { name: /^S$/ }));
    fireEvent.click(within(card1).getByRole("button", { name: /^M$/ }));
    fireEvent.change(within(card1).getByLabelText("Garment 1 stock for size M"), {
      target: { value: "0" },
    });
    fireEvent.change(within(card1).getByLabelText(/Garment Description/i), {
      target: { value: "Pure cotton tailored oxford formal shirt" },
    });

    // Add second garment via toolbar button
    fireEvent.click(screen.getAllByRole("button", { name: /Add Another Garment/i })[0]);
    expect(screen.getByText("2 Garments in Queue")).toBeInTheDocument();

    const card2 = screen.getByTestId("garment-draft-1");
    // Inherits Category & Brand from row 1
    expect(within(card2).getByLabelText(/Category/i)).toHaveValue("cat-men");
    expect(within(card2).getByLabelText(/Brand \/ Label/i)).toHaveValue("brand-arrow");

    fireEvent.change(within(card2).getByLabelText(/Brand \/ Label/i), {
      target: { value: "brand-bb" },
    });
    fireEvent.change(within(card2).getByLabelText(/Garment Title/i), {
      target: { value: "BlackBerry Linen Trouser" },
    });
    fireEvent.change(within(card2).getByLabelText(/Base Price/i), {
      target: { value: "2999" },
    });
    fireEvent.change(within(card2).getByLabelText(/Stock Quantity/i), {
      target: { value: "8" },
    });
    fireEvent.change(within(card2).getByLabelText(/Garment Description/i), {
      target: { value: "Tailored summer linen trousers with tapered leg" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Save All Garments \(2\)/i }));

    await waitFor(() => expect(onCreateGarment).toHaveBeenCalledTimes(2));

    expect(onCreateGarment).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        name: "Arrow Classic Oxford",
        slug: "arrow-classic-oxford",
        categoryId: "cat-men",
        brandId: "brand-arrow",
        basePrice: 2199,
        sizes: ["S", "M"],
        variants: expect.arrayContaining([
          expect.objectContaining({ size: "S", initialStock: 5 }),
          expect.objectContaining({ size: "M", initialStock: 0 }),
        ]),
      })
    );
    expect(onCreateGarment).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        name: "BlackBerry Linen Trouser",
        slug: "blackberry-linen-trouser",
        brandId: "brand-bb",
        basePrice: 2999,
      })
    );

    await waitFor(() => {
      expect(onBatchSaved).toHaveBeenCalledWith(expect.arrayContaining([
        expect.objectContaining({ slug: "arrow-classic-oxford" }),
        expect.objectContaining({ slug: "blackberry-linen-trouser" }),
      ]));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("preserves unsaved failing garment and retries only remaining items after partial failure", async () => {
    const onCreateGarment = vi
      .fn()
      .mockResolvedValueOnce({ id: "p-1", slug: "first-garment", name: "First Garment" } as Product)
      .mockRejectedValueOnce(new Error("Slug already exists"))
      .mockResolvedValueOnce({ id: "p-2", slug: "second-garment-v2", name: "Second Garment" } as Product);

    const onBatchSaved = vi.fn();
    const onClose = vi.fn();

    render(
      <InlineBatchGarmentForm
        isOpen={true}
        onClose={onClose}
        categories={CATEGORIES}
        brands={BRANDS}
        onCreateGarment={onCreateGarment}
        onBatchSaved={onBatchSaved}
        renderPhotoManager={() => <div />}
      />
    );

    const card1 = screen.getByTestId("garment-draft-0");
    fireEvent.change(within(card1).getByLabelText(/Garment Title/i), { target: { value: "First Garment" } });
    fireEvent.change(within(card1).getByLabelText(/Category/i), { target: { value: "cat-men" } });
    fireEvent.change(within(card1).getByLabelText(/Brand \/ Label/i), { target: { value: "brand-arrow" } });
    fireEvent.change(within(card1).getByLabelText(/Base Price/i), { target: { value: "1200" } });
    fireEvent.change(within(card1).getByLabelText(/Garment Description/i), {
      target: { value: "Crafted woven shirt with crisp collar detail" },
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Add Another Garment/i })[0]);
    const card2 = screen.getByTestId("garment-draft-1");
    fireEvent.change(within(card2).getByLabelText(/Garment Title/i), { target: { value: "Second Garment" } });
    fireEvent.change(within(card2).getByLabelText(/Base Price/i), { target: { value: "1800" } });
    fireEvent.change(within(card2).getByLabelText(/Garment Description/i), {
      target: { value: "Crafted evening wear trouser with sharp pleats" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Save All Garments \(2\)/i }));

    await waitFor(() => {
      expect(screen.getByText(/Saved to Catalogue/i)).toBeInTheDocument();
      expect(screen.getByText("Slug already exists")).toBeInTheDocument();
    });
    expect(onClose).not.toHaveBeenCalled();

    // Fix slug on card 2 and retry
    fireEvent.change(within(screen.getByTestId("garment-draft-1")).getByLabelText(/URL Slug/i), {
      target: { value: "second-garment-v2" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Garment/i }));

    await waitFor(() => expect(onCreateGarment).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
