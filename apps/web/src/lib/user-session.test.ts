import type { User } from "@oku/db";
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearSessionCookie,
  hashPassword,
  requireUser,
  SESSION_COOKIE,
  setSessionCookie,
  verifyPassword,
} from "./user-session";

const { limit } = vi.hoisted(() => {
  const limit = vi.fn();
  const chain = {
    from: () => chain,
    innerJoin: () => chain,
    where: () => chain,
    limit,
  };
  return { limit, chain };
});

vi.mock("./db", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        innerJoin: () => ({
          where: () => ({
            limit,
          }),
        }),
      }),
    }),
  }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
  }),
}));

const account = (role: "teacher" | "student"): User =>
  ({
    id: `${role}-1`,
    role,
    username: role,
    displayName: role,
    passwordHash: "unused",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  }) as User;

const sessionRequest = (): Request =>
  new Request("http://localhost/api/lessons", {
    headers: { cookie: `${SESSION_COOKIE}=session-token` },
  });

beforeEach(() => {
  limit.mockReset();
  limit.mockResolvedValue([]);
});

describe("verifyPassword", () => {
  it("accepts a password hashed by hashPassword and rejects a different password", async () => {
    const stored = await hashPassword("correct-horse");
    expect(await verifyPassword("correct-horse", stored)).toBe(true);
    expect(await verifyPassword("wrong-horse", stored)).toBe(false);
  });

  it("rejects a stored value that is not salt:hash", async () => {
    expect(await verifyPassword("correct-horse", "not-a-hash")).toBe(false);
  });
});

describe("session cookie", () => {
  it("sets oku_session httpOnly, sameSite=lax, and path=/ without putting the token in the body", async () => {
    const token = "session-token-value";
    const response = NextResponse.json({
      user: { id: "teacher-1", role: "teacher", username: "ada" },
    });
    setSessionCookie(response, token);

    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${SESSION_COOKIE}=${token}`);
    expect(setCookie).toMatch(/httponly/i);
    expect(setCookie).toMatch(/samesite=lax/i);
    expect(setCookie).toMatch(/path=\//i);

    const body = await response.json();
    expect(JSON.stringify(body)).not.toContain(token);
  });

  it("clears the session cookie with maxAge 0", () => {
    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${SESSION_COOKIE}=`);
    expect(setCookie).toMatch(/max-age=0/i);
  });
});

describe("requireUser", () => {
  it("returns 401 Sign in required when there is no cookie", async () => {
    const result = await requireUser(new Request("http://localhost/api/lessons"));
    expect(limit).not.toHaveBeenCalled();
    expect("error" in result).toBe(true);
    if (!("error" in result)) {
      return;
    }
    expect(result.error.status).toBe(401);
    expect(await result.error.json()).toEqual({ error: "Sign in required" });
  });

  it("returns 403 when a student session is asked for a teacher", async () => {
    limit.mockResolvedValue([{ user: account("student") }]);
    const result = await requireUser(sessionRequest(), "teacher");
    expect("error" in result).toBe(true);
    if (!("error" in result)) {
      return;
    }
    expect(result.error.status).toBe(403);
    expect(await result.error.json()).toEqual({
      error: "A teacher account is required",
    });
  });

  it("returns that teacher when the session matches", async () => {
    const teacher = account("teacher");
    limit.mockResolvedValue([{ user: teacher }]);
    const result = await requireUser(sessionRequest(), "teacher");
    expect(result).toEqual({ user: teacher });
  });
});
