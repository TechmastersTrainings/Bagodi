import "@testing-library/jest-dom/vitest";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

vi.mock("@bagodi/authentication", () => ({
  useAuth: () => ({
    isAuthenticated: true,
    user: { id: "u-1", email: "cust@bagodi.in", fullName: "Aarav Sharma", role: "CUSTOMER" },
  }),
}));

vi.mock("../orders/CustomerDeliveryTrackingModal", () => ({
  CustomerDeliveryTrackingModal: () => null,
}));

import { WishlistPage } from "../account/WishlistPage";
import { OrdersPage } from "../orders/OrdersPage";
import { ContactPage } from "../policies/ContactPage";
import { ProductGallery } from "../product-details/components/ProductGallery";
import { RelatedProductsCarousel } from "../product-details/components/RelatedProductsCarousel";

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Customer Storefront Production Flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders ContactPage flagship Bidar mall directory details", () => {
    renderWithProviders(<ContactPage />);
    expect(screen.getByText(/Contact Us & Store Directory/i)).toBeInTheDocument();
    expect(screen.getByText(/\+91 99720 00805/)).toBeInTheDocument();
    expect(screen.getByText(/support@bagodi\.in/i)).toBeInTheDocument();
  });

  it("loads WishlistPage items and supports Move to Bag and Remove", async () => {
    mockGet.mockResolvedValue([
      {
        id: "w-1",
        productId: "p-1",
        name: "Royal Zari Kanjeevaram Saree",
        slug: "royal-zari-kanjeevaram-saree",
        basePrice: 2240,
        mrp: 2499,
        inStock: true,
        categoryName: "Sarees",
        variants: [{ id: "v-1", size: "FREE", sellingPrice: 2240, availableStock: 4 }],
      },
    ]);
    mockPost.mockResolvedValue({ ok: true });
    mockDelete.mockResolvedValue({});

    renderWithProviders(<WishlistPage />);

    expect(await screen.findByText("Royal Zari Kanjeevaram Saree")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Move to Bag/i }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith("/cart/items", {
        variantId: "v-1",
        variant_id: "v-1",
        quantity: 1,
      });
      expect(mockDelete).toHaveBeenCalledWith("/wishlist/items/p-1");
    });
  });

  it("displays GST Invoice on all orders and allows customer cancellation before dispatch", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    mockGet.mockResolvedValue([
      {
        id: "o-1",
        orderNumber: "BGD-2026-1001",
        userId: "u-1",
        status: "CONFIRMED",
        paymentStatus: "COLLECTED",
        paymentMethod: "RAZORPAY",
        items: [{ id: "oi-1", productName: "Bandhgala Suit", quantity: 1, unitPrice: 4480, totalPrice: 4480 }],
        shippingAddress: {
          id: "a-1",
          fullName: "Aarav Sharma",
          phone: "9876543210",
          addressLine1: "Udgir Rd",
          city: "Bidar",
          state: "Karnataka",
          pincode: "585401",
          isDefault: true,
        },
        subtotal: 4480,
        discountTotal: 0,
        deliveryCharge: 0,
        grandTotal: 4480,
        taxAmount: 480,
        cgstAmount: 240,
        sgstAmount: 240,
        createdAt: "2026-11-26T10:00:00Z",
        updatedAt: "2026-11-26T10:00:00Z",
      },
      {
        id: "o-2",
        orderNumber: "BGD-2026-1002",
        userId: "u-1",
        status: "DELIVERED",
        paymentStatus: "COLLECTED",
        paymentMethod: "COD",
        items: [{ id: "oi-2", productName: "Linen Shirt", quantity: 1, unitPrice: 1680, totalPrice: 1680 }],
        shippingAddress: {
          id: "a-1",
          fullName: "Aarav Sharma",
          phone: "9876543210",
          addressLine1: "Udgir Rd",
          city: "Bidar",
          state: "Karnataka",
          pincode: "585401",
          isDefault: true,
        },
        subtotal: 1680,
        discountTotal: 0,
        deliveryCharge: 0,
        grandTotal: 1680,
        createdAt: "2026-11-25T10:00:00Z",
        updatedAt: "2026-11-26T10:00:00Z",
      },
    ]);
    mockPost.mockResolvedValue({ status: "CANCELLED" });

    renderWithProviders(<OrdersPage />);

    expect(await screen.findByText(/Order #BGD-2026-1001/i)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /GST Invoice/i })).toHaveLength(2);
    const cancelButtons = screen.getAllByRole("button", { name: /Cancel Order/i });
    expect(cancelButtons).toHaveLength(1);

    fireEvent.click(cancelButtons[0]);
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith("/orders/BGD-2026-1001/cancel", {
        reason: "Cancelled by customer from My Orders",
      });
    });
    confirmSpy.mockRestore();
  });

  it("expands ProductGallery main stage full width when product has a single image", () => {
    const { container: singleContainer } = render(
      <ProductGallery
        productName="Classic Lenin Shirt"
        images={[{ id: "img-1", url: "https://cdn.bagodi.in/shirt.jpg", altText: "Shirt", isPrimary: true, displayOrder: 1 }]}
      />
    );
    expect(singleContainer.firstElementChild?.className).toMatch(/gallerySingle/);
    expect(screen.queryAllByRole("button", { name: /View photo/i })).toHaveLength(0);

    const { container: multiContainer } = render(
      <ProductGallery
        productName="New Kurta"
        images={[
          { id: "img-1", url: "https://cdn.bagodi.in/k1.jpg", altText: "Kurta 1", isPrimary: true, displayOrder: 1 },
          { id: "img-2", url: "https://cdn.bagodi.in/k2.jpg", altText: "Kurta 2", isPrimary: false, displayOrder: 2 },
        ]}
      />
    );
    expect(multiContainer.firstElementChild?.className).not.toMatch(/gallerySingle/);
    expect(screen.getAllByRole("button", { name: /View photo/i })).toHaveLength(2);

    // Amazon-style fabric hover zoom triggers lens & flyout when hovering active image bounds
    const mainStage = multiContainer.querySelector('[data-testid="product-main-stage"]') as HTMLElement;
    const mainImg = mainStage.querySelector("img") as HTMLImageElement;
    Object.defineProperty(mainImg, "complete", { value: true, configurable: true });
    Object.defineProperty(mainImg, "naturalWidth", { value: 800, configurable: true });
    vi.spyOn(mainStage, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      right: 500,
      bottom: 600,
      width: 500,
      height: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    vi.spyOn(mainImg, "getBoundingClientRect").mockReturnValue({
      left: 50,
      top: 20,
      right: 450,
      bottom: 580,
      width: 400,
      height: 560,
      x: 50,
      y: 20,
      toJSON: () => ({}),
    });

    fireEvent.mouseMove(mainStage, { clientX: 250, clientY: 220 });
    expect(screen.getByTestId("product-zoom-flyout")).toBeInTheDocument();

    fireEvent.mouseLeave(mainStage);
    expect(screen.queryByTestId("product-zoom-flyout")).not.toBeInTheDocument();
  });

  it("renders RelatedProductsCarousel with Page X of Y indicator and Next/Prev arrow pagination", () => {
    const sampleProducts = Array.from({ length: 8 }, (_, idx) => ({
      id: `prod-${idx + 1}`,
      name: `BlackBerry Shirt ${idx + 1}`,
      slug: `blackberry-shirt-${idx + 1}`,
      basePrice: 2499 + idx * 100,
      isActive: true,
      brand: { id: "brand-bb", name: "BlackBerry", slug: "blackberry" },
      images: [
        {
          id: `img-${idx + 1}`,
          url: `https://cdn.bagodi.in/shirt-${idx + 1}.jpg`,
          altText: `Shirt ${idx + 1} — Studio Front`,
          isPrimary: false,
          displayOrder: 2,
        },
      ],
      variants: [
        {
          id: `var-${idx + 1}`,
          sku: `SKU-${idx + 1}`,
          size: "M",
          sellingPrice: 2499 + idx * 100,
          mrp: 2999 + idx * 100,
          availableStock: 2,
        },
      ],
    })) as any;

    render(
      <MemoryRouter>
        <RelatedProductsCarousel products={sampleProducts} />
      </MemoryRouter>
    );

    expect(screen.getByText("Products related to this item")).toBeInTheDocument();
    const pageText = screen.getByTestId("related-page-indicator").textContent || "";
    expect(pageText).toMatch(/^Page 1 of \d+$/);

    fireEvent.click(screen.getByRole("button", { name: /Next related products/i }));
    expect(screen.getByTestId("related-page-indicator").textContent).toMatch(/^Page 2 of \d+$/);

    fireEvent.click(screen.getByRole("button", { name: /Previous related products/i }));
    expect(screen.getByTestId("related-page-indicator").textContent).toMatch(/^Page 1 of \d+$/);
  });
});

