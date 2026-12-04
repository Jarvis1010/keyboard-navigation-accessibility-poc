# Manual installation for development and testing

This project is an unpacked Chrome extension for local development. It is not published in the Chrome Web Store.

## Requirements

- Google Chrome 116 or later.
- Node.js and npm.

## Build the extension

From the repository root:

```sh
npm install
npm run typecheck
npm test
npm run build
```

The build output is written to `dist/`. Chrome loads the generated directory, not the repository root.

## Load the unpacked extension

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode**.
3. Select **Load unpacked**.
4. Choose the repository's `dist/` folder.
5. Pin the extension from Chrome's Extensions menu if you want its toolbar button visible.
6. Open an ordinary HTTP(S) web page, then click the extension toolbar button to open its side panel.
7. On **Focus order (estimate)**, select **Start page review**. If Chrome asks for access, allow access to the current host to continue.
8. Review the estimate, limitations, and potential findings.

The extension requires `activeTab`, `scripting`, `sidePanel`, and `debugger`. Chrome's debugger permission is powerful, cannot be optional, and allows broad debugging access; Chrome may warn when installing or updating the extension. The extension attaches the debugger only during an explicitly confirmed active arrow-key test. When you start either test, Chrome may ask for permission to inspect the current HTTP(S) host. That host request is limited to the current host, not all websites. Chrome may retain granted host access until revoked in site-access settings or the extension is removed. Chrome does not allow inspection of certain internal or restricted pages.

## Reload after changes

After running `npm run build`, return to `chrome://extensions` and select the extension's **Reload** button. Chrome may require you to approve the added debugger permission and re-enable the extension. Refresh the page under test if the page-inspection code changed, then open a new review.

## Test fixture

To exercise the estimate, start the local Vite server:

```sh
npm run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173/tests/fixtures/keyboard-navigation.html`. Compare the displayed estimated order with manual Tab navigation. The fixture includes positive and negative `tabindex`, native and ARIA-disabled controls, a generic focus target, a control hidden from assistive technology, an offscreen control, and an interactive-looking element without a Tab stop.

The estimated inspection does not send keys or focus/click page elements. It reads a bounded set of top-level DOM attributes and geometry and captures the visible tab for an in-memory screenshot. Selecting a potential issue adds a temporary, non-interactive outline over the matching element for about six seconds; it does not focus or scroll the page. Page scripts can observe that DOM addition and removal. If the element is offscreen, scroll manually and select the finding again. Page names and screenshots can contain sensitive content. Use **Clear results** when finished; no page data is stored or sent to a remote service.

To try the active test, use **only a non-production test page**, such as this local fixture. Select **Arrow keys (active)**, read the warning, check the confirmation, and select **Start arrow-key test**. The test focuses controls and sends arrow keys. Those actions can change selections or data, scroll, and trigger site actions, including click handlers, even though the extension does not send pointer clicks, Enter, Space, or Tab. Use **Stop arrow-key test** to stop after the current Chrome operation. The status and Stop control stay visible when switching tabs. The fixture's counters and radio buttons help observe behavior; the browser may synthesize events as a consequence of its native control behavior.

## Known limitations

- The route is an estimate based on a snapshot, not Chrome's actual Tab sequence.
- Embedded frames, closed shadow roots, dynamic keyboard handlers, and browser/platform behavior are not fully assessed.
- The screenshot only represents the viewport at capture time. Results may be stale if the page changes.
- A finding needs human review. No findings does not mean the page conforms to an accessibility standard.
- The active test checks at most 40 eligible controls in the top-level document. It reports limited focus, checked/ARIA state, and page scroll observations, not whether arrow behavior is correct. It does not read form values, detect every change, or guarantee that actions can be undone.
