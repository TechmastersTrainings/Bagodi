import "@testing-library/jest-dom/vitest";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGet, mockPost, mockDelete } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
  mockDelete: vi.fn(),
}));

vi.mock("@bagodi/api-client", () => ({
  defaultApiClient: {
    get: mockGet,
    post: mockPost,
    delete: mockDelete,
  },
}));

import { ProductListPage } from "../ProductListPage";

function renderPage() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ProductListPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Merchant Admin ProductListPage inline multi-garment flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockImplementation(async (url: string) => {
      if (url === "/categories") {
        return [{ id: "cat-1", name: "Men's Wear", slug: "mens-wear", isActive: true, displayOrder: 1 }];
      }
      if (url === "/merchant/catalog/brands" || url === "/brands") {
        return [
          { id: "brand-arrow", name: "Arrow", slug: "arrow", isActive: true },
          { id: "brand-bb", name: "BlackBerry", slug: "blackberry", isActive: true },
          { id: "brand-pepe", name: "PepeGenes", slug: "pepegenes", isActive: true },
          { id: "brand-uspa", name: "US POLO ASSAN", slug: "us-polo-assan", isActive: true },
          { id: "brand-heniis", name: "Heniis | ITALIAN COUTURE", slug: "heniis-italian-couture", isActive: true },
        ];
      }
      if (url === "/products") {
        return { items: [], page: 1, totalPages: 1, totalItems: 0 };
      }
      return [];
    });

    mockPost.mockImplementation(async (_url: string, payload: any) => ({
      id: `id-${payload.slug}`,
      ...payload,
      isActive: true,
      variants: [],
      images: [],
      createdAt: new Date().toISOString(),
    }));
  });

  it("opens inline multi-garment form within the page and saves multiple clothes together", async () => {
    renderPage();

    await waitFor(() => expect(screen.getByText(/Product Catalogue Management/i)).toBeInTheDocument());

    // Open inline form
    fireEvent.click(screen.getByRole("button", { name: /New Garment/i }));

    // Ensure it rendered inline inside the page, NOT inside a modal dialog
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Add Multiple Garments Inline Form/i })).toBeInTheDocument();

    const row1 = screen.getByTestId("garment-draft-0");
    fireEvent.change(within(row1).getByLabelText(/Garment Title/i), {
      target: { value: "Arrow Classic Shirt" },
    });
    await waitFor(() => {
      expect(within(row1).getByLabelText(/Category/i)).toHaveValue("");
    });
    fireEvent.change(within(row1).getByLabelText(/Category/i), { target: { value: "cat-1" } });
    fireEvent.change(within(row1).getByLabelText(/Brand \/ Label/i), { target: { value: "brand-arrow" } });
    fireEvent.change(within(row1).getByLabelText(/Base Price/i), { target: { value: "1899" } });
    fireEvent.change(within(row1).getByLabelText(/Stock Quantity/i), { target: { value: "4" } });
    fireEvent.change(within(row1).getByLabelText(/Garment Description/i), {
      target: { value: "Slim fit formal cotton shirt for everyday office wear" },
    });

    // Add second garment
    fireEvent.click(screen.getAllByRole("button", { name: /Add Another Garment/i })[0]);
    const row2 = screen.getByTestId("garment-draft-1");
    fireEvent.change(within(row2).getByLabelText(/Garment Title/i), {
      target: { value: "BlackBerry Tailored Blazer" },
    });
    fireEvent.change(within(row2).getByLabelText(/Brand \/ Label/i), { target: { value: "brand-bb" } });
    fireEvent.change(within(row2).getByLabelText(/Base Price/i), { target: { value: "5499" } });
    fireEvent.change(within(row2).getByLabelText(/Stock Quantity/i), { target: { value: "3" } });
    fireEvent.change(within(row2).getByLabelText(/Garment Description/i), {
      target: { value: "Structured two-button wool blend formal blazer" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Save All Garments \(2\)/i }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Saved 2 garments to your live catalogue.");
    });
    expect(mockPost).toHaveBeenCalledTimes(2);
  });
});
