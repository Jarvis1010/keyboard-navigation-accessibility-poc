# Keyboard navigation POC: technical design

Status: Draft for review. This describes the product's first implementation direction, not a development plan.

## Goal and constraints

Create a Chrome extension in TypeScript that helps anyone inspect the current page for potentially unreachable interactive elements and elements that may be inappropriate keyboard focus targets. Show a navigation visualization and an element-specific report, with an accessible ordered list.

All page and test data stays on the device. The extension must not send page data to a remote service. A live-page test must not dispatch keyboard or pointer input, call focus or click, activate controls, submit forms, change field values, or scroll the page.

No extension can guarantee that inspecting an arbitrary page has zero side effects. Reading the DOM and capturing a screenshot can still consume resources or coincide with page changes. The extension must describe its limits rather than promise zero side effects.

## Key decision: estimated navigation by default

On a live page, estimate the sequential focus order from the current page's DOM and present it as an **approximation**, not as a recorded or simulated real Tab sequence. Animate or step through the estimated order in a local screenshot, highlighting each visible target and drawing a path between visible targets. Explain prominently that the browser's real navigation can differ.

Do not send Tab to arbitrary pages. Even a Tab key event or focus change can run site handlers that modify data. Investigate Chrome DevTools Protocol (CDP) Tab input only against a locally controlled fixture with no side-effecting handlers. The result is a feasibility experiment, not permission to enable real input on live pages.

## Components

1. **Extension action and side panel:** The user opens the extension for a tab, starts a test, and views progress, the visualization, ordered list, and report. The side panel is keyboard operable and screen-reader accessible.
2. **Session coordinator:** A Manifest V3 service worker manages one user-initiated test for the chosen tab. It handles permission and restricted-page errors, cancellation, tab changes, and reporting of incomplete results. It must not depend on permanent service-worker memory.
3. **Page inspector:** A short-lived script reads the top-level page's current DOM and layout. It returns bounded, serializable element descriptors and geometry; it does not register page listeners or modify the page.
4. **Estimator and rules:** Pure TypeScript logic estimates order and produces potential findings from the snapshot. Findings carry reasons and limitations, not conformance verdicts.
5. **Visualization and report:** The side panel captures a single visible-tab screenshot locally and renders the estimated path and highlight over that screenshot, not into the page DOM. The ordered list and report provide a nonvisual alternative.

The screenshot is an image of the viewport, not a live view of the page. Coordinates must be mapped from viewport CSS pixels to screenshot pixels. Targets outside the captured viewport remain available in the list and report, but cannot be accurately shown on the image. If the tab or viewport changes between inspection and capture, mark the visualization as potentially stale or stop the test rather than present it as current.

## Test flow

1. The user invokes the extension on an eligible Chrome tab and opens its side panel. Explain that the test is a static estimate, is local, and does not send input to the page.
2. The user starts the test. Capture the selected tab identity, inspect its current top-level document, and capture the visible viewport. Fail explicitly if access or capture is unavailable.
3. Estimate likely focusable elements and their order. Exclude elements that are provably unavailable for sequential focus; preserve uncertain cases for review instead of asserting they are unreachable.
4. Present the ordered list and a screenshot visualization. Highlight targets in estimated order and connect visible targets. Provide pause and a nonanimated way to inspect the sequence; respect reduced-motion preferences.
5. Show potential findings with an element identifier, a short reason, and a limitation or review guidance. Make a finding selectable from the list so the corresponding visible target can be highlighted in the screenshot.
6. Discard in-memory test data when the session is cleared or ends. If the page navigates, the tab closes, or the snapshot becomes invalid, stop or mark the results stale and explain why.

## Estimation and findings

- Use native element semantics, relevant attributes such as `tabindex`, disabled and inert state, visibility, document order, and rendered geometry as inputs. Estimate positive `tabindex` ordering separately from default and zero `tabindex` ordering.
- Treat interactive-looking elements excluded from the estimated sequential order as **potentially unreachable**, not proven inaccessible. A control may intentionally use arrow keys or programmatic focus.
- Flag likely inappropriate focus targets, such as focusable elements that appear hidden, decorative, or disabled, only when supported by observable evidence. `aria-disabled` elements may intentionally remain focusable; do not flag all disabled-looking controls as errors.
- Do not infer accessibility conformance or a complete absence of issues. The report distinguishes observed attributes from conclusions and explains uncertainty.
- Initial coverage is the top-level document and its current state. Frames, closed shadow roots, dynamic changes, custom keyboard handlers, browser chrome, and platform-specific focus behavior may be missed. Clearly list unassessed areas instead of treating them as passed.
- Stop estimation on limits such as excessive element count or processing time; show partial results and the reason.

Each result should include an approximate element description (tag and available accessible label or short text), a page location or other useful identifier where available, issue category, evidence, and review guidance. Never read or report input values, passwords, or hidden form data. Element names and screenshots may still contain sensitive content, so keep them in memory only, do not log them, and explain this to the user.

## Permissions, privacy, and lifecycle

- Use `activeTab`, `scripting`, and `sidePanel` as required permissions. The side panel requests an optional permission for only the current HTTP(S) host when the user starts a review; do not request all-sites access.
- No debugger permission is needed for the default live-page estimate. If the controlled-fixture experiment requires `debugger`, keep it out of the default live-page workflow and document its broad access and user consent requirements.
- Do not persist screenshots, element descriptors, or reports by default. No analytics, network transmission, or remote processing of page data.
- Restrict work to the user-selected tab and explicit test action. Restricted pages, unavailable captures, permissions denied, tab navigation, cancellation, and worker interruption must produce a visible explanation, not an empty success report.
- The side panel owns the in-memory results while open; if it closes or the worker restarts during a test, cancel safely or clearly report the interruption. Do not silently resume against a different page.

## Feasibility and validation

- Build a controlled fixture with native controls, positive and negative `tabindex`, hidden and disabled examples, decorative focus targets, and an intentionally keyboard-unreachable interactive element.
- Compare the estimate against manually observed Chrome Tab navigation on the fixture. Document differences, and verify that the report labels uncertain and unsupported cases.
- Separately evaluate CDP `Input.dispatchKeyEvent` with the Chrome debugger on the controlled fixture; check focus order and failure modes. Do not treat feasibility on the fixture as proof of safety on arbitrary sites.
- Verify that the live-page workflow does not dispatch input, focus or click elements, submit forms, change values, scroll, or insert elements into the page.
- Verify screenshot alignment, offscreen and stale states, keyboard-only operation, screen-reader list and report, reduced motion, cancellation, and restricted-page errors.
- Include developer documentation for building the extension and manually loading the generated extension directory with Chrome's **Load unpacked** flow. Document reload steps, test fixture, permissions, and known limitations.

## Open design questions

- Which exact heuristic evidence is sufficient to flag decorative or hidden elements without overwhelming users with false positives?
- How should the extension identify a changed page or viewport reliably between inspection and screenshot capture?
- Which minimum Chrome version and TypeScript build tool should the implementation target?
- Should test results ever be exportable? Export must remain user initiated and local.

## References

- [Chrome debugger API](https://developer.chrome.com/docs/extensions/reference/api/debugger): debugger permission, supported protocol domains, attachment, and limitations.
- [Chrome activeTab permission](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab): temporary access and restricted pages.
- [Chrome extension tutorial](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world): loading and reloading an unpacked extension.
