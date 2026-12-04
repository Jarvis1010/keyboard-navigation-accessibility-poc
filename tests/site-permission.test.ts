import { describe, expect, it } from "vitest";
import { hostPermissionForPage } from "../src/panel/site-permission";

describe("hostPermissionForPage", () => {
  it("limits the requested permission to the current scheme and host", () => {
    expect(hostPermissionForPage("https://example.test:8443/path?query=private#section")).toBe(
      "https://example.test/*",
    );
  });

  it("supports local development pages without requesting access to a specific port", () => {
    expect(hostPermissionForPage("http://127.0.0.1:5173/tests/fixtures/page.html")).toBe(
      "http://127.0.0.1/*",
    );
  });

  it("rejects browser-internal and non-web pages", () => {
    expect(() => hostPermissionForPage("chrome://extensions")).toThrow("Open an HTTP or HTTPS page");
  });
});
