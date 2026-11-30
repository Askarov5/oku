import { beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_COOKIE, isAuthorized, requireAdmin } from "./auth";

const { cookieGet } = vi.hoisted(() => ({
  cookieGet: vi.fn((): { value: string } | undefined => undefined),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: cookieGet,
  }),
}));

const adminToken = (): string => process.env.ADMIN_TOKEN ?? "dev-admin-token";

beforeEach(() => {
  cookieGet.mockReset();
  cookieGet.mockReturnValue(undefined);
});

describe("isAuthorized", () => {
  it("accepts the x-admin-token header when it matches ADMIN_TOKEN", async () => {
    const request = new Request("http://localhost/api/admin/books", {
      headers: { "x-admin-token": adminToken() },
    });
    expect(await isAuthorized(request)).toBe(true);
    expect(cookieGet).not.toHaveBeenCalled();
    expect(await requireAdmin(request)).toBeNull();
  });

  it("accepts the oku_admin_token cookie when it matches ADMIN_TOKEN", async () => {
    cookieGet.mockImplementation((name: string) =>
      name === ADMIN_COOKIE ? { value: adminToken() } : undefined,
    );
    const request = new Request("http://localhost/api/admin/books");
    expect(await isAuthorized(request)).toBe(true);
  });

  it("rejects a wrong token", async () => {
    cookieGet.mockReturnValue({ value: "wrong-token" });
    const request = new Request("http://localhost/api/admin/books", {
      headers: { "x-admin-token": "wrong-token" },
    });
    expect(await isAuthorized(request)).toBe(false);
  });
});

describe("requireAdmin", () => {
  it("returns 401 unauthorized when the caller is not an admin", async () => {
    const response = await requireAdmin(
      new Request("http://localhost/api/admin/books"),
    );
    expect(response?.status).toBe(401);
    expect(await response?.json()).toEqual({ error: "unauthorized" });
  });
});
