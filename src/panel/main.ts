import { estimateFocusOrder } from "../analysis/estimate";
import { chromeArrowEnvironment, runArrowSweep } from "../analysis/arrow-sweep";
import type { ArrowSummary } from "../analysis/arrow-sweep";
import { getPageStamp, inspectCurrentPage } from "../analysis/inspect";
import { clearReviewHighlight, highlightFinding } from "../analysis/page-highlight";
import type { ElementSnapshot, EstimatedResults, Finding, PageSnapshot } from "../analysis/model";
import { hostPermissionForPage } from "./site-permission";
import { initializeTabs } from "./tabs";
import "./style.css";

const MAX_ELEMENTS = 1200;
const AUTO_ADVANCE_MS = 1800;

function getElement<T extends Element>(id: string): T {
  const element = document.querySelector<T>(`#${CSS.escape(id)}`);
  if (!element) {
    throw new Error(`The side panel is missing its required "${id}" element.`);
  }
  return element;
}

const startButton = getElement<HTMLButtonElement>("start-test");
const cancelButton = getElement<HTMLButtonElement>("cancel-test");
const statusMessage = getElement<HTMLParagraphElement>("status");
const errorMessage = getElement<HTMLDivElement>("error");
const resultsSection = getElement<HTMLElement>("results");
const resultCount = getElement<HTMLParagraphElement>("result-count");
const clearButton = getElement<HTMLButtonElement>("clear-results");
const pageTitle = getElement<HTMLParagraphElement>("page-title");
const coverageNote = getElement<HTMLParagraphElement>("coverage-note");
const pageImage = getElement<HTMLImageElement>("page-image");
const visualFrame = getElement<HTMLDivElement>("visual-frame");
const routeOverlay = getElement<SVGSVGElement>("route-overlay");
const routeLine = getElement<SVGPolylineElement>("route-line");
const routeTarget = getElement<SVGCircleElement>("route-target");
const visualEmpty = getElement<HTMLParagraphElement>("visual-empty");
const currentTarget = getElement<HTMLParagraphElement>("current-target");
const previousButton = getElement<HTMLButtonElement>("previous-target");
const nextButton = getElement<HTMLButtonElement>("next-target");
const playButton = getElement<HTMLButtonElement>("play-route");
const targetList = getElement<HTMLOListElement>("target-list");
const orderTotal = getElement<HTMLSpanElement>("order-total");
const issueTotal = getElement<HTMLSpanElement>("issue-total");
const issueList = getElement<HTMLUListElement>("issue-list");
const noIssues = getElement<HTMLParagraphElement>("no-issues");
const findingNote = getElement<HTMLParagraphElement>("finding-note");
const staleNote = getElement<HTMLParagraphElement>("stale-note");
const arrowConsent = getElement<HTMLInputElement>("arrow-consent");
const arrowStart = getElement<HTMLButtonElement>("start-arrow");
const arrowStop = getElement<HTMLButtonElement>("stop-arrow");
const arrowRun = getElement<HTMLDivElement>("arrow-run");
const arrowStatus = getElement<HTMLParagraphElement>("arrow-status");
const arrowProgress = getElement<HTMLParagraphElement>("arrow-progress");
const arrowAnnouncement = getElement<HTMLParagraphElement>("arrow-announcement");
const arrowResults = getElement<HTMLElement>("arrow-results");
const arrowList = getElement<HTMLOListElement>("arrow-list");

let activeElements: ElementSnapshot[] = [];
let activeSnapshot: PageSnapshot | null = null;
let currentIndex = -1;
let selectedElementId: number | null = null;
let playbackTimer: number | undefined;
let cancelRequested = false;
let activeTabId: number | null = null;
let activeWindowId: number | null = null;
let activeReviewId: string | null = null;
let highlightVersion = 0;
let highlightQueue: Promise<void> = Promise.resolve();
let currentTab: chrome.tabs.Tab | undefined;
let arrowController: AbortController | null = null;

initializeTabs();

async function refreshCurrentTab(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab;
}

void refreshCurrentTab().catch((error: unknown) => {
  console.error("Could not identify the active tab.", error);
});

chrome.tabs.onActivated.addListener(() => {
  void refreshCurrentTab().catch((error: unknown) => {
    currentTab = undefined;
    console.error("Could not update the active tab.", error);
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab.active && (changeInfo.url || changeInfo.status === "complete")) {
    currentTab = tab;
  }
});

function visibleTargets(elements: ElementSnapshot[], viewport: PageSnapshot["viewport"]): ElementSnapshot[] {
  return elements.filter(({ rect }) => {
    const centerX = rect.x + rect.width / 2;
    const centerY = rect.y + rect.height / 2;
    return centerX >= 0 && centerX <= viewport.width && centerY >= 0 && centerY <= viewport.height;
  });
}

function appendText(parent: HTMLElement, tagName: string, text: string, className?: string): HTMLElement {
  const child = document.createElement(tagName);
  child.textContent = text;
  if (className) child.className = className;
  parent.append(child);
  return child;
}

function stopPlayback(): void {
  if (playbackTimer !== undefined) {
    window.clearInterval(playbackTimer);
    playbackTimer = undefined;
  }
  playButton.textContent = "Play route";
}

function clearPageOutline(forgetReview = false): void {
  highlightVersion++;
  const tabId = activeTabId;
  const reviewId = activeReviewId;
  if (tabId === null || reviewId === null) return;
  highlightQueue = highlightQueue.then(async () => {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: clearReviewHighlight,
      args: [reviewId, forgetReview],
    });
  }).catch((error: unknown) => {
    console.error("Could not clear the page outline.", error);
    if (activeReviewId === reviewId && !resultsSection.hidden) {
      errorMessage.textContent = "Could not clear the page outline. It will expire automatically.";
      errorMessage.hidden = false;
    }
  });
}

function outlineFinding(elementId: number, snapshot: PageSnapshot): void {
  const tabId = activeTabId;
  const windowId = activeWindowId;
  const reviewId = activeReviewId;
  if (tabId === null || windowId === null || reviewId === null || !staleNote.hidden) {
    statusMessage.textContent = "The page may have changed. Start a new review before outlining a finding.";
    return;
  }
  const version = ++highlightVersion;
  statusMessage.textContent = "Locating the finding on the page…";
  highlightQueue = highlightQueue.then(async () => {
    if (version !== highlightVersion) return;
    const [active] = await chrome.tabs.query({ active: true, windowId });
    if (version !== highlightVersion) return;
    if (active?.id !== tabId || active.url !== snapshot.url) {
      throw new Error("The active page changed. Start a new review.");
    }
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: highlightFinding,
      args: [reviewId, elementId],
    });
    if (version !== highlightVersion) return;
    if (!result?.result) throw new Error("Chrome returned no outline result.");
    errorMessage.hidden = true;
    switch (result.result) {
      case "outlined":
        statusMessage.textContent = "Finding outlined on the page for about 6 seconds. The outline clears if the element moves or changes.";
        break;
      case "offscreen":
        statusMessage.textContent = "The element is outside the viewport. Scroll to it manually and select the finding again.";
        break;
      case "not-visible":
        statusMessage.textContent = "The element is not currently visible, so it cannot be outlined.";
        break;
      case "stale":
        statusMessage.textContent = "The element or page changed. Start a new review before outlining it.";
        break;
    }
  }).catch((error: unknown) => {
    console.error("Could not outline the page element.", error);
    if (version === highlightVersion) {
      errorMessage.textContent = `Could not outline the page element. ${error instanceof Error ? error.message : "Chrome returned an unknown error."}`;
      errorMessage.hidden = false;
      statusMessage.textContent = "The finding could not be outlined.";
    }
  });
}

function updateRoute(snapshot: PageSnapshot): void {
  const visible = visibleTargets(activeElements, snapshot.viewport);
  routeOverlay.setAttribute("viewBox", `0 0 ${snapshot.viewport.width} ${snapshot.viewport.height}`);
  visualFrame.style.aspectRatio = `${snapshot.viewport.width} / ${snapshot.viewport.height}`;
  visualEmpty.hidden = visible.length > 0;

  routeLine.setAttribute(
    "points",
    visible
      .map(({ rect }) => `${rect.x + rect.width / 2},${rect.y + rect.height / 2}`)
      .join(" "),
  );

  const selected = snapshot.elements.find(({ id }) => id === selectedElementId);
  const centerX = selected ? selected.rect.x + selected.rect.width / 2 : -1;
  const centerY = selected ? selected.rect.y + selected.rect.height / 2 : -1;
  const isOnScreen =
    selected !== undefined &&
    centerX >= 0 &&
    centerX <= snapshot.viewport.width &&
    centerY >= 0 &&
    centerY <= snapshot.viewport.height;

  routeTarget.setAttribute("visibility", isOnScreen ? "visible" : "hidden");
  if (isOnScreen) {
    routeTarget.setAttribute("cx", String(centerX));
    routeTarget.setAttribute("cy", String(centerY));
  }
}

function selectTarget(index: number, snapshot: PageSnapshot, automatic = false): void {
  if (index < 0 || index >= activeElements.length) return;
  if (!automatic) {
    stopPlayback();
    clearPageOutline();
  }

  currentIndex = index;
  selectedElementId = activeElements[index].id;
  targetList.querySelectorAll<HTMLButtonElement>("button[data-element-id]").forEach((button) => {
    const selected = Number(button.dataset.elementId) === selectedElementId;
    button.setAttribute("aria-pressed", String(selected));
  });
  issueList.querySelectorAll<HTMLButtonElement>("button[data-element-id]").forEach((button) => {
    const selected = Number(button.dataset.elementId) === selectedElementId;
    button.setAttribute("aria-pressed", String(selected));
  });

  const element = activeElements[index];
  const description = element.label || `Unlabeled ${element.tagName.toLowerCase()} element`;
  currentTarget.textContent = `Target ${index + 1} of ${activeElements.length}: ${description}`;
  statusMessage.textContent = `Estimated target ${index + 1} of ${activeElements.length}: ${description}`;
  previousButton.disabled = index === 0;
  nextButton.disabled = index === activeElements.length - 1;
  updateRoute(snapshot);
}

function renderTargets(snapshot: PageSnapshot): void {
  targetList.replaceChildren();
  for (const [index, element] of activeElements.entries()) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "target-button";
    button.dataset.elementId = String(element.id);
    button.setAttribute("aria-pressed", "false");
    appendText(button, "span", String(index + 1).padStart(2, "0"), "target-number");
    appendText(
      button,
      "span",
      element.label || `Unlabeled ${element.tagName.toLowerCase()} element`,
      "target-label",
    );
    appendText(button, "span", `<${element.tagName.toLowerCase()}>`, "target-tag");
    button.addEventListener("click", () => selectTarget(index, snapshot));
    item.append(button);
    targetList.append(item);
  }
}

function renderFinding(finding: Finding, snapshot: PageSnapshot): HTMLLIElement {
  const element = snapshot.elements.find(({ id }) => id === finding.elementId);
  if (!element) {
    throw new Error(`Finding "${finding.id}" references an element that is not in the page snapshot.`);
  }

  const item = document.createElement("li");
  item.className = "issue-item";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "issue-button";
  button.dataset.elementId = String(finding.elementId);
  button.setAttribute("aria-pressed", "false");
  appendText(
    button,
    "span",
    `Element ${element.id}, <${element.tagName.toLowerCase()}>: ${element.label || "Unlabeled element"}`,
    "issue-element",
  );
  appendText(button, "span", finding.title, "issue-title");
  appendText(button, "span", finding.evidence, "issue-evidence");
  appendText(button, "span", finding.guidance, "issue-guidance");

  button.addEventListener("click", () => {
    stopPlayback();
    selectedElementId = finding.elementId;
    const sequenceIndex = activeElements.findIndex(({ id }) => id === finding.elementId);
    if (sequenceIndex >= 0) {
      selectTarget(sequenceIndex, snapshot);
    } else {
      currentIndex = -1;
      currentTarget.textContent = "Issue target is not in the estimated Tab order";
      statusMessage.textContent = `${finding.title}. ${finding.evidence}`;
      previousButton.disabled = true;
      nextButton.disabled = true;
      updateRoute(snapshot);
    }
    targetList.querySelectorAll<HTMLButtonElement>("button[data-element-id]").forEach((targetButton) => {
      targetButton.setAttribute(
        "aria-pressed",
        String(Number(targetButton.dataset.elementId) === selectedElementId),
      );
    });
    issueList.querySelectorAll<HTMLButtonElement>("button[data-element-id]").forEach((issueButton) => {
      issueButton.setAttribute(
        "aria-pressed",
        String(Number(issueButton.dataset.elementId) === selectedElementId),
      );
    });
    outlineFinding(finding.elementId, snapshot);
  });

  item.append(button);
  return item;
}

function renderFindings(findings: Finding[], snapshot: PageSnapshot): void {
  issueList.replaceChildren();
  issueTotal.textContent = String(findings.length);
  noIssues.hidden = findings.length > 0;
  findingNote.hidden = findings.length === 0;
  for (const finding of findings) {
    issueList.append(renderFinding(finding, snapshot));
  }
}

function sameViewport(left: PageSnapshot["viewport"], right: PageSnapshot["viewport"]): boolean {
  return (
    left.width === right.width &&
    left.height === right.height &&
    left.scrollX === right.scrollX &&
    left.scrollY === right.scrollY &&
    left.documentWidth === right.documentWidth &&
    left.documentHeight === right.documentHeight
  );
}

function renderResults(
  snapshot: PageSnapshot,
  results: EstimatedResults,
  screenshot: string,
  stale: boolean,
): void {
  activeSnapshot = snapshot;
  activeElements = results.orderedElements;
  currentIndex = -1;
  selectedElementId = null;
  resultsSection.hidden = false;
  errorMessage.hidden = true;
  staleNote.hidden = !stale;
  pageTitle.textContent = snapshot.title || "Untitled page";
  pageImage.src = screenshot;
  resultCount.textContent = `${activeElements.length} estimated targets`;
  orderTotal.textContent = String(activeElements.length);
  coverageNote.textContent = results.truncated
    ? "This page exceeded an inspection limit, so results are partial. Only the top-level page was inspected. Targets outside the screenshot remain in the list but are not plotted."
    : "Only the current top-level page was inspected. Embedded frames, closed shadow roots, dynamic keyboard behavior, and browser behavior may differ. Targets outside the screenshot remain in the list but are not plotted.";

  renderTargets(snapshot);
  renderFindings(results.findings, snapshot);
  updateRoute(snapshot);

  if (activeElements.length > 0) {
    selectTarget(0, snapshot);
    previousButton.disabled = true;
    nextButton.disabled = activeElements.length < 2;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    playButton.hidden = activeElements.length < 2 || reducedMotion;
    if (!reducedMotion && activeElements.length > 1) {
      startPlayback(snapshot);
    } else if (reducedMotion && activeElements.length > 1) {
      statusMessage.textContent = "Reduced motion is enabled. Use Previous, Next, or the estimated order list to review targets.";
    }
  } else {
    currentTarget.textContent = "No estimated Tab targets";
    statusMessage.textContent = "No sequential focus targets were estimated on this page.";
    previousButton.disabled = true;
    nextButton.disabled = true;
    playButton.hidden = true;
  }
}

function markResultsStale(message: string): void {
  if (resultsSection.hidden) return;
  stopPlayback();
  clearPageOutline();
  staleNote.textContent = message;
  staleNote.hidden = false;
  statusMessage.textContent = message;
}

function clearResults(): void {
  stopPlayback();
  clearPageOutline(true);
  activeElements = [];
  activeSnapshot = null;
  activeTabId = null;
  activeWindowId = null;
  activeReviewId = null;
  currentIndex = -1;
  selectedElementId = null;
  pageImage.removeAttribute("src");
  targetList.replaceChildren();
  issueList.replaceChildren();
  resultsSection.hidden = true;
  errorMessage.hidden = true;
  staleNote.hidden = true;
  statusMessage.textContent = "Review results cleared from memory. You can start a new review.";
}

function startPlayback(snapshot: PageSnapshot): void {
  stopPlayback();
  if (activeElements.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (currentIndex >= activeElements.length - 1) return;
  playButton.hidden = false;
  playButton.textContent = "Pause route";
  playbackTimer = window.setInterval(() => {
    if (currentIndex >= activeElements.length - 1) {
      stopPlayback();
      return;
    }
    selectTarget(currentIndex + 1, snapshot, true);
    if (currentIndex >= activeElements.length - 1) stopPlayback();
  }, AUTO_ADVANCE_MS);
}

function userFacingError(error: unknown): string {
  const detail = error instanceof Error ? error.message : "Chrome returned an unknown error.";
  if (/cannot access|permission|extensions gallery/i.test(detail)) {
    return `Chrome could not access this site. Allow the requested site access, then try again. Details: ${detail}`;
  }
  return `The review could not finish. ${detail}`;
}

function showStartError(message: string): void {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
  statusMessage.textContent = "Review could not be completed.";
}

async function runReview(
  tab: chrome.tabs.Tab,
  permissionPattern: string,
  permissionRequest: Promise<boolean>,
): Promise<void> {
  stopPlayback();
  clearPageOutline(true);
  activeElements = [];
  activeSnapshot = null;
  activeTabId = null;
  activeWindowId = null;
  activeReviewId = null;
  selectedElementId = null;
  targetList.replaceChildren();
  issueList.replaceChildren();
  pageImage.removeAttribute("src");
  cancelRequested = false;
  errorMessage.hidden = true;
  errorMessage.textContent = "";
  staleNote.hidden = true;
  resultsSection.hidden = true;
  startButton.disabled = true;
  arrowStart.disabled = true;
  cancelButton.hidden = false;
  cancelButton.disabled = false;
  statusMessage.textContent = "Reading page structure and capturing the visible viewport…";

  try {
    const tabId = tab.id;
    const windowId = tab.windowId;
    const tabUrl = tab.url;
    if (tabId === undefined || windowId === undefined || !tabUrl) {
      throw new Error("No active HTTP(S) browser page is available.");
    }

    if (!(await permissionRequest)) {
      throw new Error(`Access to ${permissionPattern} was not granted. No page content was read.`);
    }
    if (cancelRequested) return;

    const [activeTab] = await chrome.tabs.query({ active: true, windowId });
    if (activeTab?.id !== tabId || activeTab.url !== tabUrl) {
      throw new Error("The active page changed while access was being requested. Start a new review.");
    }

    activeTabId = tabId;
    activeWindowId = windowId;
    activeReviewId = crypto.randomUUID();
    const [inspection] = await chrome.scripting.executeScript({
      target: { tabId },
      func: inspectCurrentPage,
      args: [MAX_ELEMENTS, activeReviewId],
    });
    const snapshot = inspection?.result;
    if (!snapshot) {
      throw new Error("Chrome returned no page inspection result.");
    }
    if (cancelRequested) return;

    const [preCaptureStamp] = await chrome.scripting.executeScript({
      target: { tabId },
      func: getPageStamp,
    });
    if (!preCaptureStamp?.result) {
      throw new Error("Could not verify the page state before capturing the screenshot.");
    }

    const [activeBeforeCapture] = await chrome.tabs.query({ active: true, windowId });
    if (activeBeforeCapture?.id !== tabId) {
      throw new Error("The active tab changed before the screenshot was captured. Start a new review.");
    }

    const screenshot = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
    if (!screenshot) {
      throw new Error("Chrome did not provide a screenshot for this tab.");
    }
    if (cancelRequested) return;

    const [postCaptureStamp] = await chrome.scripting.executeScript({
      target: { tabId },
      func: getPageStamp,
    });
    const [activeAfterCapture] = await chrome.tabs.query({ active: true, windowId });
    if (!postCaptureStamp?.result || activeAfterCapture?.id !== tabId) {
      throw new Error("The page or active tab changed during capture. Start a new review.");
    }

    const stale =
      preCaptureStamp.result.url !== snapshot.url ||
      postCaptureStamp.result.url !== snapshot.url ||
      postCaptureStamp.result.title !== snapshot.title ||
      !sameViewport(snapshot.viewport, preCaptureStamp.result.viewport) ||
      !sameViewport(snapshot.viewport, postCaptureStamp.result.viewport);

    const estimated = estimateFocusOrder(snapshot);
    renderResults(snapshot, estimated, screenshot, stale);
    if (stale) {
      statusMessage.textContent = "Review finished, but the page changed during capture. Results may be stale.";
    } else if (activeElements.length === 0) {
      statusMessage.textContent = "Review finished. No sequential focus targets were estimated; this is not a pass result.";
    } else if (window.matchMedia("(prefers-reduced-motion: reduce)").matches && activeElements.length > 1) {
      statusMessage.textContent = "Reduced motion is enabled. Use Previous, Next, or the estimated order list to review targets.";
    } else {
      statusMessage.textContent = "Review finished. The order and findings are estimates for human review.";
    }
  } catch (error) {
    if (!cancelRequested) {
      errorMessage.textContent = userFacingError(error);
      errorMessage.hidden = false;
      statusMessage.textContent = "Review could not be completed.";
    }
  } finally {
    if (resultsSection.hidden && activeReviewId !== null) {
      clearPageOutline(true);
      activeReviewId = null;
      activeWindowId = null;
      activeTabId = null;
    }
    startButton.disabled = false;
    arrowStart.disabled = !arrowConsent.checked;
    cancelButton.hidden = true;
    cancelButton.disabled = false;
    if (cancelRequested) {
      statusMessage.textContent = "Review stopped. No results were saved.";
    }
  }
}

function setArrowStatus(status: string): void {
  arrowStatus.textContent = status;
  arrowProgress.textContent = status;
  if (arrowAnnouncement.textContent !== status) arrowAnnouncement.textContent = status;
}

function restoreFocusFromStop(): void {
  if (document.activeElement === arrowStop) {
    document.querySelector<HTMLButtonElement>('.review-tab[aria-selected="true"]')?.focus();
  }
}

function renderArrowResults(summary: ArrowSummary): void {
  arrowResults.hidden = false;
  arrowList.replaceChildren();
  for (const result of summary.results) {
    const observations = [
      result.focusMoved ? "focus moved" : "no focus movement observed",
      result.stateChanged ? "checked or ARIA state changed" : "no checked or ARIA state change observed",
      result.pageScrolled ? "page scrolled" : "no page scroll observed",
    ];
    const item = document.createElement("li");
    const incomplete = result.keysObserved < result.keysSent ? " Observations are incomplete." : "";
    item.textContent = `${result.description}: ${result.keysSent} arrow keys sent; ${observations.join("; ")}.${incomplete}`;
    arrowList.append(item);
  }
  const status = `Testing: ${summary.results.length} of ${summary.total} controls started.`;
  if (arrowStatus.textContent !== status) setArrowStatus(status);
}

async function startArrowTest(tab: chrome.tabs.Tab, permission: Promise<boolean>): Promise<void> {
  const controller = new AbortController();
  let debuggerAttached = false;
  arrowController = controller;
  arrowStart.disabled = true;
  startButton.disabled = true;
  arrowConsent.disabled = true;
  arrowRun.hidden = false;
  arrowStop.hidden = false;
  arrowStop.disabled = false;
  arrowList.replaceChildren();
  arrowResults.hidden = true;
  setArrowStatus("Preparing the active test…");
  markResultsStale("The active arrow-key test can change this page. Start a new review for a current estimate.");

  const onActivated = (info: chrome.tabs.TabActiveInfo) => {
    if (info.windowId === tab.windowId && info.tabId !== tab.id) controller.abort("The active tab changed.");
  };
  const onUpdated = (tabId: number, info: chrome.tabs.TabChangeInfo) => {
    if (tabId === tab.id && (info.status === "loading" || info.url !== undefined)) controller.abort("The page navigated.");
  };
  const onRemoved = (tabId: number) => {
    if (tabId === tab.id) controller.abort("The tested tab was closed.");
  };
  const onDetach = (source: chrome.debugger.Debuggee, reason: string) => {
    if (source.tabId === tab.id) controller.abort(`Chrome detached the debugger: ${reason}.`);
  };
  const onPageHide = () => {
    controller.abort("The side panel closed.");
    if (debuggerAttached && tab.id !== undefined) {
      void chrome.debugger.detach({ tabId: tab.id }).catch((error: unknown) => {
        console.error("Could not detach the debugger when the panel closed.", error);
      });
    }
  };
  chrome.tabs.onActivated.addListener(onActivated);
  chrome.tabs.onUpdated.addListener(onUpdated);
  chrome.tabs.onRemoved.addListener(onRemoved);
  chrome.debugger.onDetach.addListener(onDetach);
  window.addEventListener("pagehide", onPageHide);
  try {
    if (!(await permission)) throw new Error("Site access was not granted. No page content was tested.");
    const environment = chromeArrowEnvironment(tab);
    const attach = environment.attach;
    const detach = environment.detach;
    environment.attach = async () => {
      await attach();
      debuggerAttached = true;
    };
    environment.detach = async () => {
      await detach();
      debuggerAttached = false;
    };
    const summary = await runArrowSweep(environment, controller.signal, renderArrowResults);
    renderArrowResults(summary);
    const coverage = summary.truncated ? " The control or inspection limit was reached; coverage is partial." : "";
    setArrowStatus(summary.reason
      ? `Test stopped: ${summary.reason} Results may be partial.${coverage}`
      : `Test finished: ${summary.results.length} of ${summary.total} controls started.${coverage} Review observations manually.`);
  } catch (error) {
    setArrowStatus(`Test could not start: ${error instanceof Error ? error.message : "Chrome returned an unknown error."}`);
  } finally {
    chrome.tabs.onActivated.removeListener(onActivated);
    chrome.tabs.onUpdated.removeListener(onUpdated);
    chrome.tabs.onRemoved.removeListener(onRemoved);
    chrome.debugger.onDetach.removeListener(onDetach);
    window.removeEventListener("pagehide", onPageHide);
    arrowController = null;
    arrowConsent.checked = false;
    arrowConsent.disabled = false;
    arrowStart.disabled = true;
    restoreFocusFromStop();
    arrowStop.hidden = true;
    arrowRun.hidden = true;
    startButton.disabled = false;
  }
}

arrowConsent.addEventListener("change", () => {
  arrowStart.disabled = !arrowConsent.checked || startButton.disabled;
});

arrowStart.addEventListener("click", () => {
  if (!arrowConsent.checked || arrowController || startButton.disabled) return;
  if (currentTab?.id === undefined || currentTab.windowId === undefined || !currentTab.url) {
    setArrowStatus("Chrome could not identify the active web page. Reopen the panel from the page's toolbar button.");
    return;
  }
  try {
    const pattern = hostPermissionForPage(currentTab.url);
    const permission = chrome.permissions.request({ origins: [pattern] });
    void startArrowTest(currentTab, permission);
  } catch (error) {
    setArrowStatus(`Test could not start: ${error instanceof Error ? error.message : "Chrome returned an unknown error."}`);
  }
});

arrowStop.addEventListener("click", () => {
  arrowController?.abort("Stopped by the user.");
  restoreFocusFromStop();
  arrowStop.disabled = true;
  setArrowStatus("Stopping after the current Chrome operation…");
});

startButton.addEventListener("click", () => {
  if (currentTab?.id === undefined || currentTab.windowId === undefined || !currentTab.url) {
    showStartError("Chrome could not identify the active web page. Reopen the panel from the page's toolbar button and try again.");
    void refreshCurrentTab().catch((error: unknown) => {
      console.error("Could not refresh the active tab.", error);
    });
    return;
  }

  let permissionPattern: string;
  try {
    permissionPattern = hostPermissionForPage(currentTab.url);
  } catch (error) {
    showStartError(error instanceof Error ? error.message : "This page cannot be reviewed.");
    return;
  }

  let permissionRequest: Promise<boolean>;
  try {
    permissionRequest = chrome.permissions.request({ origins: [permissionPattern] });
  } catch (error) {
    showStartError(userFacingError(error));
    return;
  }

  void runReview(currentTab, permissionPattern, permissionRequest);
});

clearButton.addEventListener("click", clearResults);

cancelButton.addEventListener("click", () => {
  cancelRequested = true;
  cancelButton.disabled = true;
  statusMessage.textContent = "Stopping after the current Chrome operation…";
});

window.addEventListener("pagehide", () => clearPageOutline(true));

previousButton.addEventListener("click", () => {
  if (activeSnapshot && currentIndex > 0) selectTarget(currentIndex - 1, activeSnapshot);
});

nextButton.addEventListener("click", () => {
  if (activeSnapshot && currentIndex < activeElements.length - 1) selectTarget(currentIndex + 1, activeSnapshot);
});

playButton.addEventListener("click", () => {
  if (!activeSnapshot) return;
  if (playbackTimer === undefined) {
    startPlayback(activeSnapshot);
  } else {
    stopPlayback();
    playButton.hidden = false;
  }
});

if (typeof chrome !== "undefined" && chrome.tabs?.onActivated) {
  chrome.tabs.onActivated.addListener(({ tabId }) => {
    if (activeTabId !== null && activeTabId !== tabId) {
      markResultsStale("The active tab changed. These results belong to the previous tab; start a new review.");
    }
  });

  chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (tabId === activeTabId && (changeInfo.status === "loading" || changeInfo.url !== undefined)) {
      markResultsStale("The page navigated. These results may be stale; start a new review.");
    }
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    if (tabId === activeTabId) {
      markResultsStale("The reviewed tab was closed. Clear these results when you're finished.");
      activeTabId = null;
    }
  });
}
