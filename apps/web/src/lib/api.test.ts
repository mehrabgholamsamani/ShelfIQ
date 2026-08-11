import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";

afterEach(() => vi.unstubAllGlobals());
describe("API filter serialization", () => {
  it("serializes active filters without hard-coding a server origin", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await api.stores({
      region: "Uusimaa",
      complianceMin: 65,
      search: "Harbour",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/stores?region=Uusimaa&search=Harbour&complianceMin=65",
      expect.objectContaining({ headers: { Accept: "application/json" } }),
    );
  });
  it("turns the API error envelope into a friendly Error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ error: { message: "Store was not found" } }),
            { status: 404 },
          ),
      ),
    );
    await expect(api.store("missing")).rejects.toThrow("Store was not found");
  });
});
