import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const { select, limit } = vi.hoisted(() => {
  const limit = vi.fn();
  const chain = {
    from: () => chain,
    where: () => chain,
    limit,
  };
  const select = vi.fn(() => chain);
  return { select, limit };
});

vi.mock("@/lib/db", () => ({
  getDb: () => ({ select }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
  }),
}));

const login = (body: unknown): Promise<Response> =>
  POST(
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  select.mockClear();
  limit.mockReset();
});

describe("POST /api/auth/login", () => {
  it("returns 400 for a missing password and does not query users", async () => {
    const response = await login({ username: "ada" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Username and password are required",
    });
    expect(select).not.toHaveBeenCalled();
  });

  it("returns 401 Invalid username or password for an unknown user and sets no cookie", async () => {
    limit.mockResolvedValue([]);
    const response = await login({ username: "ada", password: "correct-horse" });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: "Invalid username or password",
    });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(select).toHaveBeenCalledTimes(1);
  });
});
