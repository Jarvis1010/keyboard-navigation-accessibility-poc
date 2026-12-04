import { checkArrowTarget, clearArrowTargets, observeArrowTarget, prepareArrowTargets } from "./arrow-page";

const MAX_TARGETS = 40;
const KEYS = [
  { key: "ArrowLeft", code: 37 },
  { key: "ArrowRight", code: 39 },
  { key: "ArrowUp", code: 38 },
  { key: "ArrowDown", code: 40 },
] as const;

export interface ArrowResult {
  description: string;
  keysSent: number;
  keysObserved: number;
  focusMoved: boolean;
  stateChanged: boolean;
  pageScrolled: boolean;
}

export interface ArrowSummary {
  results: ArrowResult[];
  total: number;
  truncated: boolean;
  reason?: string;
}

export interface ArrowEnvironment {
  assertCurrent(): Promise<void>;
  attach(): Promise<void>;
  detach(): Promise<void>;
  prepare(): Promise<ReturnType<typeof prepareArrowTargets>>;
  check(index: number, focus: boolean): Promise<ReturnType<typeof checkArrowTarget>>;
  observe(index: number): Promise<ReturnType<typeof observeArrowTarget>>;
  key(type: "rawKeyDown" | "keyUp", key: string, code: number): Promise<void>;
  clear(): Promise<void>;
}

export async function runArrowSweep(
  env: ArrowEnvironment,
  signal: AbortSignal,
  progress: (summary: ArrowSummary) => void,
): Promise<ArrowSummary> {
  const summary: ArrowSummary = { results: [], total: 0, truncated: false };
  let attached = false;
  let prepared = false;
  const ensureCurrent = async () => {
    if (signal.aborted) throw new Error(String(signal.reason || "Stopped by the user."));
    await env.assertCurrent();
    if (signal.aborted) throw new Error(String(signal.reason || "Stopped by the user."));
  };
  try {
    await ensureCurrent();
    await env.attach();
    attached = true;
    await ensureCurrent();
    prepared = true;
    const targets = await env.prepare();
    summary.total = targets.descriptions.length;
    summary.truncated = targets.truncated;
    progress(summary);
    for (const [index, description] of targets.descriptions.entries()) {
      await ensureCurrent();
      const before = await env.check(index, true);
      if (!before.ready) throw new Error(before.reason || "The target could not be focused.");
      const result: ArrowResult = { description, keysSent: 0, keysObserved: 0, focusMoved: false, stateChanged: false, pageScrolled: false };
      summary.results.push(result);
      progress(summary);
      for (const { key, code } of KEYS) {
        await ensureCurrent();
        const check = await env.check(index, false);
        if (!check.ready) throw new Error(check.reason || "The target changed.");
        await ensureCurrent();
        await env.key("rawKeyDown", key, code);
        result.keysSent++;
        // Release a key even if cancellation arrives after keydown.
        await env.key("keyUp", key, code);
        await ensureCurrent();
        const after = await env.observe(index);
        result.keysObserved++;
        result.focusMoved ||= after.focusMoved;
        result.stateChanged ||= after.checked !== before.checked || after.ariaState !== before.ariaState;
        result.pageScrolled ||= after.scrollX !== before.scrollX || after.scrollY !== before.scrollY;
        progress(summary);
        if (after.focusMoved) break;
        await new Promise<void>((resolve) => setTimeout(resolve, 100));
      }
    }
  } catch (error) {
    summary.reason = error instanceof Error ? error.message : "Chrome returned an unknown sweep error.";
  } finally {
    if (prepared) {
      try {
        await env.clear();
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Unknown error.";
        summary.reason = `${summary.reason ? `${summary.reason} ` : ""}Could not clear page test references: ${detail}`;
      }
    }
    if (attached) {
      try {
        await env.detach();
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Unknown error.";
        summary.reason = `${summary.reason ? `${summary.reason} ` : ""}Could not detach the debugger: ${detail}`;
      }
    }
  }
  return summary;
}

export function chromeArrowEnvironment(tab: chrome.tabs.Tab): ArrowEnvironment {
  if (tab.id === undefined || !tab.url) throw new Error("No active web page is available.");
  const tabId = tab.id;
  const url = tab.url;
  const target = { tabId };
  const requireResult = <T>([result]: chrome.scripting.InjectionResult<T>[]): T => {
    if (result?.result === undefined) throw new Error("Chrome returned no page test result.");
    return result.result;
  };
  return {
    async assertCurrent() {
      const [active] = await chrome.tabs.query({ active: true, windowId: tab.windowId });
      if (active?.id !== tabId || active.url !== url) throw new Error("The active tab or page changed.");
    },
    attach: () => chrome.debugger.attach(target, "1.3"),
    detach: () => chrome.debugger.detach(target),
    prepare: async () => requireResult(await chrome.scripting.executeScript({ target, func: prepareArrowTargets, args: [MAX_TARGETS] })),
    check: async (index, focus) => requireResult(await chrome.scripting.executeScript({ target, func: checkArrowTarget, args: [index, focus] })),
    observe: async (index) => requireResult(await chrome.scripting.executeScript({ target, func: observeArrowTarget, args: [index] })),
    async key(type, key, code) {
      await chrome.debugger.sendCommand(target, "Input.dispatchKeyEvent", {
        type, key, code: key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code,
      });
    },
    async clear() {
      await chrome.scripting.executeScript({ target, func: clearArrowTargets });
    },
  };
}
