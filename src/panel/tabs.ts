export function initializeTabs(): void {
  const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>(".review-tab"));
  const panels = tabs.map((tab) => {
    const id = tab.getAttribute("aria-controls");
    const panel = id && document.getElementById(id);
    if (!panel) throw new Error(`Missing panel for tab "${tab.id}".`);
    return panel;
  });

  function select(index: number, moveFocus: boolean): void {
    tabs.forEach((tab, tabIndex) => {
      const selected = index === tabIndex;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[tabIndex].hidden = !selected;
    });
    if (moveFocus) tabs[index].focus();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(index, false));
    tab.addEventListener("keydown", (event) => {
      let next: number;
      switch (event.key) {
        case "ArrowRight": next = (index + 1) % tabs.length; break;
        case "ArrowLeft": next = (index - 1 + tabs.length) % tabs.length; break;
        case "Home": next = 0; break;
        case "End": next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      select(next, true);
    });
  });
}
