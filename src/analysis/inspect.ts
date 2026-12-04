import type { ElementSnapshot, PageSnapshot, ViewportSize } from "./model";
import type { ReviewRegistry } from "./page-highlight";

export function inspectCurrentPage(maxElements: number, reviewId: string): PageSnapshot {
  const interactiveSelector = [
    "a[href]",
    "area[href]",
    "button",
    "input:not([type='hidden'])",
    "select",
    "textarea",
    "summary",
    "[tabindex]",
    "[contenteditable]:not([contenteditable='false'])",
    "[role='button']",
    "[role='link']",
    "[role='checkbox']",
    "[role='radio']",
    "[role='switch']",
    "[role='menuitem']",
    "[role='option']",
  ];
  const candidates: Element[] = [];
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT);
  const startedAt = performance.now();
  let visitedNodes = 0;
  let truncated = false;

  while (walker.nextNode()) {
    visitedNodes += 1;
    if (visitedNodes > 20_000 || performance.now() - startedAt > 50) {
      truncated = true;
      break;
    }

    const node = walker.currentNode;
    if (!(node instanceof Element) || !node.matches(interactiveSelector.join(","))) continue;
    if (candidates.length >= maxElements) {
      truncated = true;
      break;
    }
    candidates.push(node);
  }

  const elements: ElementSnapshot[] = [];

  for (const [index, element] of candidates.entries()) {
    const tagName = element.tagName.toLowerCase();
    const role = element.getAttribute("role");
    const hasExplicitTabindex = element.hasAttribute("tabindex");
    const nativeTabStop =
      (tagName === "a" || tagName === "area") && element.hasAttribute("href") ||
      tagName === "button" ||
      tagName === "input" && element.getAttribute("type") !== "hidden" ||
      tagName === "select" ||
      tagName === "textarea" ||
      tagName === "summary" ||
      element instanceof HTMLElement && element.isContentEditable;
    const rawTabindex = element.getAttribute("tabindex");
    const parsedTabindex = rawTabindex === null ? Number.NaN : Number.parseInt(rawTabindex, 10);
    const tabindex =
      element instanceof HTMLElement
        ? element.tabIndex
        : Number.isFinite(parsedTabindex)
          ? parsedTabindex
          : nativeTabStop
            ? 0
            : -1;
    const disabled = element.matches(":disabled");
    const ariaDisabled = element.getAttribute("aria-disabled") === "true";
    const inert = element.closest("[inert]") !== null;
    const ariaHidden = element.closest('[aria-hidden="true"]') !== null;
    const style = window.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const visible =
      !element.closest("[hidden]") &&
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      element.getClientRects().length > 0 &&
      rect.width > 0 &&
      rect.height > 0;
    const editable = element instanceof HTMLElement && element.isContentEditable;
    const sequentiallyFocusable = !disabled && tabindex >= 0 && (nativeTabStop || hasExplicitTabindex || editable);
    const interactive =
      nativeTabStop ||
      editable ||
      role !== null && ["button", "link", "checkbox", "radio", "switch", "menuitem", "option"].includes(role);
    const genericTabStop =
      hasExplicitTabindex &&
      tabindex >= 0 &&
      !nativeTabStop &&
      !editable &&
      role === null;

    let label =
      element.getAttribute("aria-label") ??
      element.getAttribute("title") ??
      "";

    if (!label) {
      const labelledBy = element.getAttribute("aria-labelledby");
      if (labelledBy) {
        label = labelledBy
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
          .filter(Boolean)
          .join(" ");
      }
    }

    if (!label && ["input", "select", "textarea"].includes(tagName) && element.id) {
      label = document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(element.id)}"]`)?.textContent?.trim() ?? "";
    }

    if (!label && tagName === "img") {
      label = element.getAttribute("alt") ?? "";
    }

    if (!label && !["input", "select", "textarea"].includes(tagName)) {
      label = element.textContent?.trim().replace(/\s+/g, " ").slice(0, 100) ?? "";
    }

    elements.push({
      id: index + 1,
      tagName,
      role,
      label: label.slice(0, 100),
      tabindex,
      hasExplicitTabindex,
      sequentiallyFocusable,
      interactive,
      visible,
      disabled,
      ariaDisabled,
      inert,
      ariaHidden,
      genericTabStop,
      rect: {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      },
    });
  }

  const viewport: ViewportSize = {
    width: window.innerWidth,
    height: window.innerHeight,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    documentWidth: document.documentElement.scrollWidth,
    documentHeight: document.documentElement.scrollHeight,
  };

  const fingerprint = (element: Element): string => JSON.stringify([
    element.tagName, element.id, element.getAttribute("role"), element.getAttribute("type"),
    element.getAttribute("href"), element.getAttribute("tabindex"), element.getAttribute("aria-label"),
    element.getAttribute("aria-labelledby"), element.getAttribute("aria-hidden"),
    (element.getAttribute("aria-labelledby") ?? "").split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim().slice(0, 100) ?? "").join(" "),
    element.getAttribute("aria-disabled"), element.getAttribute("disabled"), element.getAttribute("hidden"),
    element.getAttribute("title"), element.closest("[inert]") !== null,
    ["INPUT", "SELECT", "TEXTAREA"].includes(element.tagName)
      ? "" : (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 100),
  ]);
  const scope = globalThis as typeof globalThis & { __keyboardReviewRegistry?: ReviewRegistry };
  scope.__keyboardReviewRegistry ??= new Map();
  scope.__keyboardReviewRegistry.set(reviewId, {
    document,
    url: location.href,
    fingerprint,
    targets: candidates.map((element) => ({
      element: new WeakRef(element),
      parent: element.parentNode ? new WeakRef(element.parentNode) : null,
      signature: fingerprint(element),
    })),
  });

  return {
    title: document.title,
    url: location.href,
    viewport,
    elements,
    truncated,
  };
}

export function getPageStamp(): Pick<PageSnapshot, "url" | "title" | "viewport"> {
  return {
    url: location.href,
    title: document.title,
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      documentWidth: document.documentElement.scrollWidth,
      documentHeight: document.documentElement.scrollHeight,
    },
  };
}
