export {};

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch((error: unknown) => {
  console.error("Could not configure the extension side panel.", error);
});

chrome.action.onClicked.addListener((tab) => {
  if (tab.id === undefined) {
    console.error("Could not open the side panel because the active tab has no ID.");
    return;
  }

  chrome.sidePanel.open({ tabId: tab.id }).catch((error: unknown) => {
    console.error("Could not open the extension side panel.", error);
  });
});
