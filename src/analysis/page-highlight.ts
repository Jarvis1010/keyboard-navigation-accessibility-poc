export interface ReviewRegistryEntry {
  document: Document;
  url: string;
  fingerprint: (element: Element) => string;
  targets: { element: WeakRef<Element>; parent: WeakRef<Node> | null; signature: string }[];
  clearOutline?: () => void;
}

export type ReviewRegistry = Map<string, ReviewRegistryEntry>;

export type HighlightResult = "outlined" | "offscreen" | "not-visible" | "stale";

export function highlightFinding(reviewId: string, elementId: number): HighlightResult {
  const scope = globalThis as typeof globalThis & { __keyboardReviewRegistry?: ReviewRegistry };
  const review = scope.__keyboardReviewRegistry?.get(reviewId);
  review?.clearOutline?.();
  const target = review?.targets[elementId - 1];
  const element = target?.element.deref();
  if (!review || review.document !== document || review.url !== location.href || !target ||
      !element || !element.isConnected || element.parentNode !== target.parent?.deref() ||
      review.fingerprint(element) !== target.signature) {
    return "stale";
  }
  const style = getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  if (style.display === "none" || style.visibility === "hidden" ||
      !element.getClientRects().length || rect.width <= 0 || rect.height <= 0) {
    return "not-visible";
  }
  if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= innerWidth || rect.top >= innerHeight) {
    return "offscreen";
  }

  const outline = document.createElement("div");
  outline.setAttribute("aria-hidden", "true");
  outline.style.cssText = [
    "all: initial !important",
    "position: fixed !important",
    "box-sizing: border-box !important",
    "pointer-events: none !important",
    "z-index: 2147483647 !important",
    "border: 3px solid #ffcf39 !important",
    "box-shadow: 0 0 0 2px #172b3b !important",
    `left: ${rect.left}px !important`,
    `top: ${rect.top}px !important`,
    `width: ${rect.width}px !important`,
    `height: ${rect.height}px !important`,
  ].join("; ");
  document.documentElement.append(outline);

  const cleanup = () => {
    window.clearInterval(checkTimer);
    window.clearTimeout(expiryTimer);
    outline.remove();
    if (review.clearOutline === cleanup) delete review.clearOutline;
  };
  const checkTimer = window.setInterval(() => {
    const current = element.getBoundingClientRect();
    if (!element.isConnected || element.parentNode !== target.parent?.deref() ||
        review.document !== document || review.url !== location.href ||
        review.fingerprint(element) !== target.signature ||
        current.x !== rect.x || current.y !== rect.y ||
        current.width !== rect.width || current.height !== rect.height) {
      cleanup();
    }
  }, 100);
  const expiryTimer = window.setTimeout(cleanup, 6000);
  review.clearOutline = cleanup;
  return "outlined";
}

export function clearReviewHighlight(reviewId: string, forgetReview: boolean): void {
  const scope = globalThis as typeof globalThis & { __keyboardReviewRegistry?: ReviewRegistry };
  const reviews = scope.__keyboardReviewRegistry;
  const review = reviews?.get(reviewId);
  review?.clearOutline?.();
  if (forgetReview) reviews?.delete(reviewId);
  if (reviews?.size === 0) delete scope.__keyboardReviewRegistry;
}
