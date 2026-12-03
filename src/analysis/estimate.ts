import type { ElementSnapshot, EstimatedResults, Finding, PageSnapshot } from "./model";

function compareTabOrder(left: ElementSnapshot, right: ElementSnapshot): number {
  const leftPositive = left.tabindex > 0;
  const rightPositive = right.tabindex > 0;

  if (leftPositive && rightPositive && left.tabindex !== right.tabindex) {
    return left.tabindex - right.tabindex;
  }

  if (leftPositive !== rightPositive) {
    return leftPositive ? -1 : 1;
  }

  return left.id - right.id;
}

function createFinding(
  element: ElementSnapshot,
  kind: Finding["kind"],
  title: string,
  evidence: string,
  guidance: string,
): Finding {
  return {
    id: `${kind}-${element.id}`,
    kind,
    elementId: element.id,
    title,
    evidence,
    guidance,
  };
}

export function estimateFocusOrder(snapshot: PageSnapshot): EstimatedResults {
  const orderedElements = snapshot.elements
    .filter((element) => element.visible && !element.disabled && !element.inert && element.sequentiallyFocusable)
    .sort(compareTabOrder);

  const findings = snapshot.elements.flatMap((element) => {
    const elementFindings: Finding[] = [];

    if (element.interactive && element.visible && !element.inert && !element.disabled && !element.sequentiallyFocusable) {
      elementFindings.push(
        createFinding(
          element,
          "not-in-sequence",
          "Interactive element is not in the estimated Tab order",
          element.hasExplicitTabindex && element.tabindex < 0
            ? `The element has tabindex="${element.tabindex}".`
            : "The element appears interactive but is not a sequential keyboard focus target.",
          "Review whether this control should be reachable with Tab. Some composite controls intentionally use arrow keys or programmatic focus.",
        ),
      );
    }

    if (element.sequentiallyFocusable && element.ariaHidden) {
      elementFindings.push(
        createFinding(
          element,
          "aria-hidden",
          "Focusable element is hidden from assistive technology",
          'The element is in the estimated Tab order and has aria-hidden="true".',
          "Check whether this element should be exposed to assistive technology or removed from the Tab order.",
        ),
      );
    }

    if (element.sequentiallyFocusable && element.genericTabStop) {
      elementFindings.push(
        createFinding(
          element,
          "generic-tabstop",
          "Generic element receives keyboard focus",
          `A <${element.tagName.toLowerCase()}> element is in the estimated Tab order without a recognized interactive role.`,
          "Confirm that this focus target is intentional and has an appropriate keyboard interaction.",
        ),
      );
    }

    if (element.sequentiallyFocusable && element.ariaDisabled) {
      elementFindings.push(
        createFinding(
          element,
          "disabled-tabstop",
          "Element marked disabled by ARIA receives keyboard focus",
          'The element is in the estimated Tab order and has aria-disabled="true".',
          "ARIA-disabled controls can intentionally remain focusable. Confirm that the control communicates its state and behavior clearly.",
        ),
      );
    }

    return elementFindings;
  });

  return { orderedElements, findings, truncated: snapshot.truncated };
}
