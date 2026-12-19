import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClient } from "../client";
import { ServerError } from "../errors";

describe("ApiClient cold-start timeout & resilience", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("defaults timeout to 65000ms to accommodate Render cold starts", () => {
    const client = new ApiClient({ baseUrl: "https://bagodi-api.onrender.com" });
    expect((client as any).defaultTimeoutMs).toBe(65000);
  });

  it("retries idempotent GET requests once when backend returns transient 503 during boot", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "Booting" }), {
          status: 503,
          headers: { "content-type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "ok" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    globalThis.fetch = fetchMock as any;

    const client = new ApiClient({ baseUrl: "https://bagodi-api.onrender.com" });
    const res = await client.get<{ status: string }>("/health", { skipAuth: true });

    expect(res).toEqual({ status: "ok" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not auto-retry non-idempotent POST requests on 503", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "Unavailable" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      })
    );
    globalThis.fetch = fetchMock as any;

    const client = new ApiClient({ baseUrl: "https://bagodi-api.onrender.com" });
    await expect(client.post("/orders", { total: 100 }, { skipAuth: true })).rejects.toBeInstanceOf(
      ServerError
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
