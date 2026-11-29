// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountAuthForm, type AuthUser } from "./account-auth-form";

import "@testing-library/jest-dom/vitest";

const teacher: AuthUser = {
  id: "user-1",
  role: "teacher",
  displayName: "Ada",
  username: "ada",
};

const student: AuthUser = {
  id: "user-2",
  role: "student",
  displayName: "Bea",
  username: "bea",
};

const jsonResponse = (body: unknown, ok = true): Response =>
  ({
    ok,
    json: async () => body,
  }) as Response;

const register = async (
  user: ReturnType<typeof userEvent.setup>,
): Promise<void> => {
  await user.click(screen.getByRole("button", { name: "Create account" }));
  await user.type(screen.getByLabelText("Display name"), "Ada");
  await user.type(screen.getByLabelText("Username"), "ada");
  await user.type(screen.getByLabelText("Password"), "password1");
  const submit = screen
    .getAllByRole("button", { name: "Create account" })
    .find((button) => button.getAttribute("type") === "submit");
  if (!submit) throw new Error("Create account submit button is missing");
  await user.click(submit);
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AccountAuthForm", () => {
  it("registers a teacher and rejects a student session", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ user: student }))
      .mockResolvedValueOnce(jsonResponse({}));
    vi.stubGlobal("fetch", fetchMock);
    const onAuthenticated = vi.fn();
    render(
      <AccountAuthForm
        role="teacher"
        title="Teacher sign in"
        subtitle="Prepare a lesson."
        onAuthenticated={onAuthenticated}
      />,
    );

    await register(user);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          role: "teacher",
          username: "ada",
          displayName: "Ada",
          password: "password1",
        }),
      }),
    );
    expect(
      screen.getByText("This account is a student. Use a teacher account."),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith("/api/auth/logout", {
      method: "POST",
    });
    expect(onAuthenticated).not.toHaveBeenCalled();
  });

  it("registers a student and signs that student in", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ user: student }));
    vi.stubGlobal("fetch", fetchMock);
    const onAuthenticated = vi.fn();
    render(
      <AccountAuthForm
        role="student"
        title="Student sign in"
        subtitle="Join a quiz."
        onAuthenticated={onAuthenticated}
      />,
    );

    await register(user);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          role: "student",
          username: "ada",
          displayName: "Ada",
          password: "password1",
        }),
      }),
    );
    expect(onAuthenticated).toHaveBeenCalledWith(student);
  });

  it("signs in a matching teacher", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ user: teacher }));
    vi.stubGlobal("fetch", fetchMock);
    const onAuthenticated = vi.fn();
    render(
      <AccountAuthForm
        role="teacher"
        title="Teacher sign in"
        subtitle="Prepare a lesson."
        onAuthenticated={onAuthenticated}
      />,
    );

    await user.type(screen.getByLabelText("Username"), "ada");
    await user.type(screen.getByLabelText("Password"), "password1");
    const submit = screen
      .getAllByRole("button", { name: "Sign in" })
      .find((button) => button.getAttribute("type") === "submit");
    if (!submit) throw new Error("Sign in submit button is missing");
    await user.click(submit);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ username: "ada", password: "password1" }),
      }),
    );
    expect(onAuthenticated).toHaveBeenCalledWith(teacher);
  });
});
