import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const { select, limit, insert } = vi.hoisted(() => {
  const limit = vi.fn();
  const chain = {
    from: () => chain,
    where: () => chain,
    limit,
  };
  const select = vi.fn(() => chain);
  const insert = vi.fn();
  return { select, limit, insert };
});

vi.mock("@/lib/db", () => ({
  getDb: () => ({ select, insert }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
  }),
}));

const register = (body: unknown): Promise<Response> =>
  POST(
    new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  select.mockClear();
  limit.mockReset();
  insert.mockClear();
});

describe("POST /api/auth/register", () => {
  it("returns 400 for a role other than teacher or student", async () => {
    const response = await register({
      role: "admin",
      username: "ada",
      displayName: "Ada",
      password: "correct-horse",
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Role must be teacher or student",
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it("returns 400 for a password shorter than 8 characters and does not insert", async () => {
    const response = await register({
      role: "teacher",
      username: "ada",
      displayName: "Ada",
      password: "short",
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Password must be at least 8 characters",
    });
    expect(select).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it("returns 409 when the username already exists and does not insert", async () => {
    limit.mockResolvedValue([{ id: "existing" }]);
    const response = await register({
      role: "student",
      username: "ada",
      displayName: "Ada",
      password: "correct-horse",
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "Username is already taken",
    });
    expect(insert).not.toHaveBeenCalled();
  });
});
