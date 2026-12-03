import { describe, expect, it } from "vitest";
import { estimateFocusOrder } from "../src/analysis/estimate";
import type { ElementSnapshot, PageSnapshot } from "../src/analysis/model";

function element(overrides: Partial<ElementSnapshot> & Pick<ElementSnapshot, "id">): ElementSnapshot {
  return {
    tagName: "button",
    role: null,
    label: "",
    tabindex: 0,
    hasExplicitTabindex: false,
    sequentiallyFocusable: true,
    interactive: true,
    visible: true,
    disabled: false,
    ariaDisabled: false,
    inert: false,
    ariaHidden: false,
    genericTabStop: false,
    rect: { x: 0, y: 0, width: 40, height: 24 },
    ...overrides,
  };
}

function snapshot(elements: ElementSnapshot[]): PageSnapshot {
  return {
    title: "Test page",
    url: "https://example.test/",
    viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0, documentWidth: 800, documentHeight: 600 },
    elements,
    truncated: false,
  };
}

describe("estimateFocusOrder", () => {
  it("places positive tabindex elements first, then preserves document order", () => {
    const result = estimateFocusOrder(
      snapshot([
        element({ id: 1 }),
        element({ id: 2, tabindex: 2 }),
        element({ id: 3, tabindex: 1 }),
        element({ id: 4, tabindex: -1, sequentiallyFocusable: false }),
      ]),
    );

    expect(result.orderedElements.map(({ id }) => id)).toEqual([3, 2, 1]);
  });

  it("reports visible interactive elements excluded from the sequential order as potential issues", () => {
    const result = estimateFocusOrder(
      snapshot([
        element({ id: 1, tagName: "div", tabindex: -1, hasExplicitTabindex: true, sequentiallyFocusable: false }),
        element({ id: 2, tagName: "button", visible: false }),
        element({ id: 3, tagName: "button", disabled: true, sequentiallyFocusable: false }),
      ]),
    );

    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]).toMatchObject({
      kind: "not-in-sequence",
      elementId: 1,
    });
  });

  it("flags focusable aria-hidden and generic tab stops without making a conformance claim", () => {
    const result = estimateFocusOrder(
      snapshot([
        element({ id: 1, ariaHidden: true }),
        element({ id: 2, tagName: "div", interactive: false, genericTabStop: true }),
      ]),
    );

    expect(result.findings.map(({ kind }) => kind)).toEqual(["aria-hidden", "generic-tabstop"]);
    expect(result.findings.every(({ guidance }) => guidance.length > 0)).toBe(true);
  });

  it("does not report native disabled controls but flags focusable aria-disabled controls for review", () => {
    const result = estimateFocusOrder(
      snapshot([
        element({ id: 1, disabled: true, sequentiallyFocusable: false }),
        element({ id: 2, ariaDisabled: true }),
      ]),
    );

    expect(result.orderedElements.map(({ id }) => id)).toEqual([2]);
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]).toMatchObject({
      kind: "disabled-tabstop",
      elementId: 2,
      title: "Element marked disabled by ARIA receives keyboard focus",
    });
  });

  it("passes through truncation information", () => {
    const result = estimateFocusOrder({ ...snapshot([]), truncated: true });

    expect(result.truncated).toBe(true);
  });
});
