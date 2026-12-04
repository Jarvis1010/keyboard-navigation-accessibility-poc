import { afterEach, describe, expect, it, vi } from "vitest";
import { clearReviewHighlight, highlightFinding } from "../src/analysis/page-highlight";
import type { ReviewRegistry } from "../src/analysis/page-highlight";

function setup() {
  vi.useFakeTimers();
  const parent = {};
  const bounds = { x: 10, y: 20, left: 10, top: 20, right: 110, bottom: 60, width: 100, height: 40 };
  const element = {
    isConnected: true,
    parentNode: parent,
    getBoundingClientRect: () => ({ ...bounds }),
    getClientRects: () => [bounds],
  } as unknown as Element;
  const overlay = { setAttribute: vi.fn(), style: { cssText: "" }, remove: vi.fn() };
  const append = vi.fn();
  const doc = { documentElement: { append }, createElement: vi.fn(() => overlay) } as unknown as Document;
  const fingerprint = vi.fn(() => "same");
  const registry: ReviewRegistry = new Map([["review", {
    document: doc,
    url: "https://example.test/",
    fingerprint,
    targets: [{
      element: new WeakRef(element),
      parent: new WeakRef(parent as Node),
      signature: "same",
    }],
  }]]);
  vi.stubGlobal("document", doc);
  vi.stubGlobal("location", { href: "https://example.test/" });
  vi.stubGlobal("innerWidth", 800);
  vi.stubGlobal("innerHeight", 600);
  vi.stubGlobal("getComputedStyle", () => ({ display: "block", visibility: "visible" }));
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("__keyboardReviewRegistry", registry);
  return { element, parent, bounds, overlay, append, fingerprint, registry };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("page finding outline", () => {
  it("adds a non-interactive outline and removes it when the element moves", () => {
    const { bounds, overlay, append } = setup();
    expect(highlightFinding("review", 1)).toBe("outlined");
    expect(append).toHaveBeenCalledWith(overlay);
    expect(overlay.setAttribute).toHaveBeenCalledWith("aria-hidden", "true");
    expect(overlay.style.cssText).toContain("pointer-events: none");
    bounds.x += 1;
    vi.advanceTimersByTime(100);
    expect(overlay.remove).toHaveBeenCalledOnce();
  });

  it("does not outline a replaced, changed, hidden, or offscreen element", () => {
    const { element, bounds, append, fingerprint } = setup();
    fingerprint.mockReturnValue("changed");
    expect(highlightFinding("review", 1)).toBe("stale");
    fingerprint.mockReturnValue("same");
    Object.defineProperty(element, "isConnected", { value: false, configurable: true });
    expect(highlightFinding("review", 1)).toBe("stale");
    Object.defineProperty(element, "isConnected", { value: true, configurable: true });
    bounds.width = 0;
    expect(highlightFinding("review", 1)).toBe("not-visible");
    bounds.width = 100;
    bounds.left = 900;
    expect(highlightFinding("review", 1)).toBe("offscreen");
    expect(append).not.toHaveBeenCalled();
  });

  it("expires automatically and can clear the review explicitly", () => {
    const { overlay, registry } = setup();
    expect(highlightFinding("review", 1)).toBe("outlined");
    vi.advanceTimersByTime(6000);
    expect(overlay.remove).toHaveBeenCalledOnce();
    expect(highlightFinding("review", 1)).toBe("outlined");
    clearReviewHighlight("review", true);
    expect(overlay.remove).toHaveBeenCalledTimes(2);
    expect(registry.has("review")).toBe(false);
  });
});
