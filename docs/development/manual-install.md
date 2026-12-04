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
7. Select **Start page review**. If Chrome asks for access, allow access to the current host to continue.
8. Review the estimate, limitations, and potential findings.

The extension requests `activeTab`, `scripting`, and `sidePanel`. When you start a review, Chrome may ask for permission to inspect the current HTTP(S) host. The request is limited to that host; the extension does not request access to all websites or use the debugger API. Chrome may retain the granted host permission until you revoke it in the extension's site-access settings or remove the extension. Chrome does not allow inspection of certain internal or restricted pages.

## Reload after changes

After running `npm run build`, return to `chrome://extensions` and select the extension's **Reload** button. Refresh the page under test if the page-inspection code changed, then open a new review.

## Test fixture

To exercise the estimate, start the local Vite server:

```sh
npm run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173/tests/fixtures/keyboard-navigation.html`. Compare the displayed estimated order with manual Tab navigation. The fixture includes positive and negative `tabindex`, native and ARIA-disabled controls, a generic focus target, a control hidden from assistive technology, an offscreen control, and an interactive-looking element without a Tab stop.

The extension does not send keys or focus/click page elements. It reads a bounded set of top-level DOM attributes and geometry and captures the visible tab for an in-memory screenshot. Page names and screenshots can contain sensitive content. Use **Clear results** when finished; no page data is stored or sent to a remote service.

## Known limitations

- The route is an estimate based on a snapshot, not Chrome's actual Tab sequence.
- Embedded frames, closed shadow roots, dynamic keyboard handlers, and browser/platform behavior are not fully assessed.
- The screenshot only represents the viewport at capture time. Results may be stale if the page changes.
- A finding needs human review. No findings does not mean the page conforms to an accessibility standard.
