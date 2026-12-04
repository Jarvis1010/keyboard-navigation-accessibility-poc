import { afterEach, describe, expect, it, vi } from "vitest";
import { initializeTabs } from "../src/panel/tabs";

class TestTab extends EventTarget {
  tabIndex: number;
  attributes: Record<string, string>;
  focus = vi.fn();

  constructor(public id: string, panel: string, selected: boolean) {
    super();
    this.tabIndex = selected ? 0 : -1;
    this.attributes = { "aria-controls": panel, "aria-selected": String(selected) };
  }

  getAttribute(name: string): string | null {
    return this.attributes[name] ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes[name] = value;
  }
}

function setup() {
  const tabs = [new TestTab("focus-tab", "focus-panel", true), new TestTab("arrow-tab", "arrow-panel", false)];
  const panels: Record<string, { hidden: boolean; state: string }> = {
    "focus-panel": { hidden: false, state: "review" },
    "arrow-panel": { hidden: true, state: "consent" },
  };
  vi.stubGlobal("document", {
    querySelectorAll: () => tabs,
    getElementById: (id: string) => panels[id] ?? null,
  });
  initializeTabs();
  return { tabs, panels };
}

function key(tab: TestTab, value: string): Event {
  const event = Object.assign(new Event("keydown", { cancelable: true }), { key: value });
  tab.dispatchEvent(event);
  return event;
}

afterEach(() => vi.unstubAllGlobals());

describe("review tabs", () => {
  it("switches panels by click without resetting panel state", () => {
    const { tabs, panels } = setup();
    tabs[1].dispatchEvent(new Event("click"));
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual(["false", "true"]);
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([-1, 0]);
    expect(panels["focus-panel"].hidden).toBe(true);
    expect(panels["arrow-panel"].hidden).toBe(false);
    tabs[0].dispatchEvent(new Event("click"));
    expect(panels["focus-panel"].hidden).toBe(false);
    expect(panels["arrow-panel"].hidden).toBe(true);
    expect(panels["arrow-panel"].state).toBe("consent");
  });

  it("supports arrow keys, Home and End with roving keyboard focus", () => {
    const { tabs, panels } = setup();
    expect(key(tabs[0], "ArrowLeft").defaultPrevented).toBe(true);
    expect(tabs[1].focus).toHaveBeenCalledOnce();
    expect(panels["arrow-panel"].hidden).toBe(false);
    key(tabs[1], "Home");
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    key(tabs[0], "End");
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
    key(tabs[1], "ArrowRight");
    expect(tabs[0].tabIndex).toBe(0);
    expect(tabs[1].tabIndex).toBe(-1);
    expect(key(tabs[0], "Tab").defaultPrevented).toBe(false);
  });
});
