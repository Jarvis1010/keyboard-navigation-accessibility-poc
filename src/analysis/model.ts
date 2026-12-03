export interface ViewportSize {
  width: number;
  height: number;
  scrollX: number;
  scrollY: number;
  documentWidth: number;
  documentHeight: number;
}

export interface ElementSnapshot {
  id: number;
  tagName: string;
  role: string | null;
  label: string;
  tabindex: number;
  hasExplicitTabindex: boolean;
  sequentiallyFocusable: boolean;
  interactive: boolean;
  visible: boolean;
  disabled: boolean;
  ariaDisabled: boolean;
  inert: boolean;
  ariaHidden: boolean;
  genericTabStop: boolean;
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface PageSnapshot {
  title: string;
  url: string;
  viewport: ViewportSize;
  elements: ElementSnapshot[];
  truncated: boolean;
}

export type FindingKind = "not-in-sequence" | "aria-hidden" | "generic-tabstop" | "disabled-tabstop";

export interface Finding {
  id: string;
  kind: FindingKind;
  elementId: number;
  title: string;
  evidence: string;
  guidance: string;
}

export interface EstimatedResults {
  orderedElements: ElementSnapshot[];
  findings: Finding[];
  truncated: boolean;
}
