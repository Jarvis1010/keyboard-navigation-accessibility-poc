import { describe, expect, it, vi } from "vitest";
import { runArrowSweep } from "../src/analysis/arrow-sweep";
import type { ArrowEnvironment } from "../src/analysis/arrow-sweep";

function environment(): ArrowEnvironment {
  return {
    assertCurrent: vi.fn(async () => {}),
    attach: vi.fn(async () => {}),
    detach: vi.fn(async () => {}),
    prepare: vi.fn(async () => ({ descriptions: ["button"], truncated: false })),
    check: vi.fn(async () => ({ ready: true, checked: false, ariaState: "||", scrollX: 0, scrollY: 0 })),
    observe: vi.fn(async () => ({ focusMoved: false, checked: false, ariaState: "||", scrollX: 0, scrollY: 0 })),
    key: vi.fn(async () => {}),
    clear: vi.fn(async () => {}),
  };
}

describe("arrow sweep", () => {
  it("sends only paired arrow events, reports observations, and detaches", async () => {
    const env = environment();
    vi.mocked(env.observe).mockResolvedValueOnce({ focusMoved: false, checked: true, ariaState: "||", scrollX: 0, scrollY: 10 });
    const result = await runArrowSweep(env, new AbortController().signal, () => {});
    expect(vi.mocked(env.key).mock.calls).toEqual([
      ["rawKeyDown", "ArrowLeft", 37], ["keyUp", "ArrowLeft", 37],
      ["rawKeyDown", "ArrowRight", 39], ["keyUp", "ArrowRight", 39],
      ["rawKeyDown", "ArrowUp", 38], ["keyUp", "ArrowUp", 38],
      ["rawKeyDown", "ArrowDown", 40], ["keyUp", "ArrowDown", 40],
    ]);
    expect(result.results[0]).toMatchObject({ keysSent: 4, keysObserved: 4, stateChanged: true, pageScrolled: true, focusMoved: false });
    expect(result.reason).toBeUndefined();
    expect(env.clear).toHaveBeenCalledOnce();
    expect(env.detach).toHaveBeenCalledOnce();
  });

  it("does not send further keys after focus moves to another element", async () => {
    const env = environment();
    vi.mocked(env.observe).mockResolvedValue({ focusMoved: true, scrollX: 0, scrollY: 0 });
    const result = await runArrowSweep(env, new AbortController().signal, () => {});
    expect(result.results[0]).toMatchObject({ keysSent: 1, focusMoved: true });
    expect(env.key).toHaveBeenCalledTimes(2);
  });

  it("releases a key and detaches when stopped during keydown", async () => {
    const env = environment();
    const controller = new AbortController();
    vi.mocked(env.key).mockImplementation(async (type) => {
      if (type === "rawKeyDown") controller.abort("Stopped by the user.");
    });
    const result = await runArrowSweep(env, controller.signal, () => {});
    expect(vi.mocked(env.key).mock.calls.map(([type]) => type)).toEqual(["rawKeyDown", "keyUp"]);
    expect(result.results[0]).toMatchObject({ keysSent: 1, keysObserved: 0 });
    expect(result.reason).toBe("Stopped by the user.");
    expect(env.detach).toHaveBeenCalledOnce();
    expect(env.clear).toHaveBeenCalledOnce();
  });

  it("stops on an invalid target without sending input", async () => {
    const env = environment();
    vi.mocked(env.check).mockResolvedValue({ ready: false, reason: "The page or target changed." });
    const result = await runArrowSweep(env, new AbortController().signal, () => {});
    expect(result.reason).toBe("The page or target changed.");
    expect(env.key).not.toHaveBeenCalled();
    expect(env.detach).toHaveBeenCalledOnce();
  });

  it("reports attach and cleanup failures instead of claiming success", async () => {
    const env = environment();
    vi.mocked(env.attach).mockRejectedValue(new Error("Debugger unavailable"));
    let result = await runArrowSweep(env, new AbortController().signal, () => {});
    expect(result.reason).toBe("Debugger unavailable");
    expect(env.detach).not.toHaveBeenCalled();
    const second = environment();
    vi.mocked(second.prepare).mockRejectedValue(new Error("Page navigated"));
    vi.mocked(second.clear).mockRejectedValue(new Error("No page"));
    vi.mocked(second.detach).mockRejectedValue(new Error("Already detached"));
    result = await runArrowSweep(second, new AbortController().signal, () => {});
    expect(result.reason).toContain("Page navigated");
    expect(result.reason).toContain("Could not clear page test references: No page");
    expect(result.reason).toContain("Could not detach the debugger: Already detached");
  });
});
