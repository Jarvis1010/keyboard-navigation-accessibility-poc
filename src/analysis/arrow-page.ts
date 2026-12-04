interface Target {
  element: HTMLElement;
  parent: Node | null;
  signature: string;
  description: string;
}

interface SweepState {
  document: Document;
  url: string;
  targets: Target[];
}

type SweepGlobal = typeof globalThis & { __keyboardNavigationSweep?: SweepState };

export function prepareArrowTargets(limit: number): { descriptions: string[]; truncated: boolean } {
  const targets: Target[] = [];
  const selector = "a[href], area[href], button, input:not([type='hidden']), select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable='false']), [role]";
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT);
  const started = performance.now();
  let visited = 0;
  let truncated = false;
  while (walker.nextNode()) {
    if (++visited > 20_000 || performance.now() - started > 50) {
      truncated = true;
      break;
    }
    const element = walker.currentNode;
    if (!(element instanceof HTMLElement) || !element.matches(selector) || element.tabIndex < 0 ||
        element.matches(":disabled") || element.closest("[hidden], [inert], [aria-hidden='true']")) continue;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    if (style.display === "none" || style.visibility === "hidden" ||
        !element.getClientRects().length || rect.width <= 0 || rect.height <= 0) continue;
    if (targets.length >= limit) {
      truncated = true;
      break;
    }
    const signature = JSON.stringify([
      element.tagName, element.getAttribute("role"), element.getAttribute("type"),
      element.getAttribute("tabindex"), element.getAttribute("href"),
    ]);
    const role = element.getAttribute("role");
    let label = element.getAttribute("aria-label") || "";
    if (!label) {
      label = (element.getAttribute("aria-labelledby") || "")
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent?.trim() || "")
        .filter(Boolean)
        .join(" ");
    }
    if (!label && (element instanceof HTMLInputElement ||
        element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement)) {
      label = Array.from(element.labels || []).map((item) => item.textContent?.trim() || "").join(" ");
    }
    if (!label) label = element.getAttribute("title") || "";
    if (!label && !["input", "select", "textarea"].includes(element.tagName.toLowerCase())) {
      label = element.textContent || "";
    }
    label = label.trim().replace(/\s+/g, " ").slice(0, 100);
    const description = `${element.tagName.toLowerCase()}${role ? `, role ${role.slice(0, 40)}` : ""}${label ? `: ${label}` : ""}`;
    targets.push({ element, parent: element.parentNode, signature, description });
  }
  (globalThis as SweepGlobal).__keyboardNavigationSweep = { document, url: location.href, targets };
  return { descriptions: targets.map((target) => target.description), truncated };
}

export function checkArrowTarget(index: number, focus: boolean): {
  ready: boolean;
  reason?: string;
  checked?: boolean;
  ariaState?: string;
  scrollX?: number;
  scrollY?: number;
} {
  const state = (globalThis as SweepGlobal).__keyboardNavigationSweep;
  const target = state?.targets[index];
  if (!state || state.document !== document || state.url !== location.href || !target ||
      !target.element.isConnected || target.element.parentNode !== target.parent) {
    return { ready: false, reason: "The page or target changed." };
  }
  const element = target.element;
  const signature = JSON.stringify([
    element.tagName, element.getAttribute("role"), element.getAttribute("type"),
    element.getAttribute("tabindex"), element.getAttribute("href"),
  ]);
  const style = getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  if (signature !== target.signature || element.tabIndex < 0 || element.matches(":disabled") ||
      element.closest("[hidden], [inert], [aria-hidden='true']") ||
      style.display === "none" || style.visibility === "hidden" ||
      !element.getClientRects().length || rect.width <= 0 || rect.height <= 0) {
    return { ready: false, reason: "A target is no longer eligible for testing." };
  }
  if (focus) element.focus({ preventScroll: true });
  if (state.document !== document || state.url !== location.href || !element.isConnected || document.activeElement !== element) {
    return { ready: false, reason: focus ? "The control could not retain focus." : "Focus moved away from the control." };
  }
  return {
    ready: true,
    checked: element instanceof HTMLInputElement && (element.type === "checkbox" || element.type === "radio")
      ? element.checked : undefined,
    ariaState: ["aria-checked", "aria-selected", "aria-expanded"].map((name) => element.getAttribute(name) ?? "").join("|"),
    scrollX: window.scrollX,
    scrollY: window.scrollY,
  };
}

export function observeArrowTarget(index: number): {
  focusMoved: boolean;
  checked?: boolean;
  ariaState?: string;
  scrollX: number;
  scrollY: number;
} {
  const state = (globalThis as SweepGlobal).__keyboardNavigationSweep;
  const element = state?.targets[index]?.element;
  if (!state || state.document !== document || state.url !== location.href || !element || !element.isConnected ||
      element.parentNode !== state.targets[index].parent) {
    throw new Error("The page or target changed during an arrow key.");
  }
  return {
    focusMoved: document.activeElement !== element,
    checked: element instanceof HTMLInputElement && (element.type === "checkbox" || element.type === "radio")
      ? element.checked : undefined,
    ariaState: ["aria-checked", "aria-selected", "aria-expanded"].map((name) => element.getAttribute(name) ?? "").join("|"),
    scrollX: window.scrollX,
    scrollY: window.scrollY,
  };
}

export function clearArrowTargets(): void {
  delete (globalThis as SweepGlobal).__keyboardNavigationSweep;
}
