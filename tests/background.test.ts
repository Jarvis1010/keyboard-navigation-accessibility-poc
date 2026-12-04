import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("disables the old automatic panel behavior and opens the panel on a toolbar action", async () => {
  const setPanelBehavior = vi.fn().mockResolvedValue(undefined);
  const open = vi.fn().mockResolvedValue(undefined);
  const addListener = vi.fn();
  vi.stubGlobal("chrome", {
    sidePanel: { setPanelBehavior, open },
    action: { onClicked: { addListener } },
  });

  await import("../src/background");

  expect(setPanelBehavior).toHaveBeenCalledWith({ openPanelOnActionClick: false });
  expect(addListener).toHaveBeenCalledOnce();
  const handleClick = addListener.mock.calls[0][0] as (tab: { id: number }) => void;
  handleClick({ id: 42 });
  expect(open).toHaveBeenCalledWith({ tabId: 42 });
});
