import { describe, expect, it } from "vitest";
import { contentTypeForKey, mediaHeadersForKey } from "./media";

describe("material media headers", () => {
  it("serves html under materials/ as text/html", () => {
    expect(contentTypeForKey("materials/abc/v1/index.html")).toContain("text/html");
    const headers = mediaHeadersForKey("materials/abc/v1/index.html");
    expect(headers["Content-Type"]).toContain("text/html");
    expect(headers["Access-Control-Allow-Origin"]).toBe("*");
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'self'");
    expect(headers["Content-Security-Policy"]).toContain("script-src 'self'");
  });

  it("lets a sandboxed bundle load its own files from the serving origin", () => {
    const headers = mediaHeadersForKey(
      "materials/abc/v1/index.html",
      "http://localhost:3000",
    );
    const policy = headers["Content-Security-Policy"] ?? "";
    expect(policy).toContain("script-src 'self' http://localhost:3000");
    expect(policy).toContain("style-src 'self' http://localhost:3000 'unsafe-inline'");
  });

  it("does not open CORS for book files", () => {
    const headers = mediaHeadersForKey("books/source.pdf");
    expect(headers["Access-Control-Allow-Origin"]).toBeUndefined();
  });
});
