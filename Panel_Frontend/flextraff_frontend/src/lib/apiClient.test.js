import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function jsonResponse(status, body) {
  return { ok: status < 400, status, text: async () => JSON.stringify(body), json: async () => body };
}

describe("apiClient", () => {
  let client;
  beforeEach(async () => {
    vi.resetModules();
    client = await import("./apiClient");
  });
  afterEach(() => vi.unstubAllGlobals());

  it("surfaces the backend detail message (I6)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(403, { detail: "Admin access required" })));
    await expect(client.request("/x")).rejects.toMatchObject({ message: "Admin access required", status: 403 });
  });

  it("formats 422 validation errors", () => {
    expect(client.errorMessage({ detail: [{ loc: ["body", "password"], msg: "too short" }] }, 422)).toBe(
      "password: too short",
    );
  });

  it("refreshes once on 401 and retries with the new token (F5)", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(401, { detail: "expired" }))
      .mockResolvedValueOnce(jsonResponse(200, { access_token: "new-token" }))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    client.setAccessToken("old-token");
    await expect(client.request("/api/v1/users/me")).resolves.toEqual({ ok: true });
    expect(fetchMock.mock.calls[1][0]).toContain("/api/v1/users/refresh-token");
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe("Bearer new-token");
    // the refresh request carries the httpOnly cookie, not a token in JS (F4)
    expect(fetchMock.mock.calls[1][1].credentials).toBe("include");
  });

  it("signs the user out when refresh fails", async () => {
    const lost = vi.fn();
    client.setAuthLostHandler(lost);
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(jsonResponse(401, { detail: "expired" }))
      .mockResolvedValueOnce(jsonResponse(401, { detail: "Session expired" })));
    await expect(client.request("/x")).rejects.toMatchObject({ status: 401 });
    expect(lost).toHaveBeenCalledOnce();
    expect(client.hasAccessToken()).toBe(false);
  });
});
