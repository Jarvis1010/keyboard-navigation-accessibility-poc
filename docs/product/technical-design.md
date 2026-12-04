# Keyboard navigation POC: technical design

Status: Draft for review. This describes the product's first implementation direction, not a development plan.

## Goal and constraints

Create a Chrome extension in TypeScript that helps anyone inspect the current page for potentially unreachable interactive elements and elements that may be inappropriate keyboard focus targets. Show a navigation visualization and an element-specific report, with an accessible ordered list.

All page and test data stays on the device. The extension must not send page data to a remote service. The estimated review does not dispatch input or focus controls. A separate, explicitly confirmed arrow-key test is active and must be used only on non-production test pages; it can change page state or trigger actions.

No extension can guarantee that inspecting an arbitrary page has zero side effects. Reading the DOM and capturing a screenshot can still consume resources or coincide with page changes. The extension must describe its limits rather than promise zero side effects.

## Key decision: estimated navigation by default

On a live page, estimate the sequential focus order from the current page's DOM and present it as an **approximation**, not as a recorded or simulated real Tab sequence. Animate or step through the estimated order in a local screenshot, highlighting each visible target and drawing a path between visible targets. Explain prominently that the browser's real navigation can differ.

Do not send Tab, Enter, Space, or pointer clicks. Even focus changes and arrow keys can run site handlers, trigger click handlers, change values, or submit data. The separate active test uses CDP arrow input only after the user confirms the warning for a non-production test page.

## Active arrow-key test

The test captures at most 40 visible, focusable controls from the top-level document and keeps references to those exact elements rather than reusing snapshot ordinals. It checks the active tab, page URL, target identity, and eligibility before input, then focuses each control and sends up to four arrow keys. If focus moves, it stops sending keys to that control. A stop button, navigation and tab-change listeners, and debugger detachment handle interruption; partial results and cleanup errors are shown. Browser operations already in flight cannot be recalled.

The report identifies controls by tag and available label and notes observed focus movement, changes to checked or selected ARIA state, and page scrolling; it does not read form values. Labels can contain sensitive content and remain in panel memory only. These observations are incomplete: nested scrolling, other state changes, frames, shadow roots, delayed effects, and expected behavior are not assessed. A lack of observed change is not a pass. Existing estimates are marked stale when the active test starts.

## Components

1. **Extension action and side panel:** The user opens the extension for a tab, starts a test, and views progress, the visualization, ordered list, and report. The side panel is keyboard operable and screen-reader accessible.
2. **Session coordinator:** A Manifest V3 service worker manages one user-initiated test for the chosen tab. It handles permission and restricted-page errors, cancellation, tab changes, and reporting of incomplete results. It must not depend on permanent service-worker memory.
3. **Page inspector:** A short-lived script reads the top-level page's current DOM and layout. It returns bounded, serializable element descriptors and geometry and retains weak references to the inspected elements for this review; it does not modify the page.
4. **Estimator and rules:** Pure TypeScript logic estimates order and produces potential findings from the snapshot. Findings carry reasons and limitations, not conformance verdicts.
5. **Visualization and report:** The side panel captures a single visible-tab screenshot locally and renders the estimated path over that screenshot. The ordered list and report provide a nonvisual alternative. On explicit finding selection only, the extension can add a temporary, non-interactive outline to the live page.

The screenshot is an image of the viewport, not a live view of the page. Coordinates must be mapped from viewport CSS pixels to screenshot pixels. Targets outside the captured viewport remain available in the list and report, but cannot be accurately shown on the image. If the tab or viewport changes between inspection and capture, mark the visualization as potentially stale or stop the test rather than present it as current.

## Test flow

1. The user invokes the extension on an eligible Chrome tab and opens its side panel. Explain that the test is a static estimate, is local, and does not send input to the page.
2. The user starts the test. Capture the selected tab identity, inspect its current top-level document, and capture the visible viewport. Fail explicitly if access or capture is unavailable.
3. Estimate likely focusable elements and their order. Exclude elements that are provably unavailable for sequential focus; preserve uncertain cases for review instead of asserting they are unreachable.
4. Present the ordered list and a screenshot visualization. Highlight targets in estimated order and connect visible targets. Provide pause and a nonanimated way to inspect the sequence; respect reduced-motion preferences.
5. Show potential findings with an element identifier, a short reason, and a limitation or review guidance. Selecting a finding highlights the screenshot and attempts to outline the same, still-valid element in the live viewport. Do not scroll or focus the page; explain when the element is offscreen, hidden, stale, or cannot be accessed.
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

- Use `activeTab`, `scripting`, `sidePanel`, and `debugger` as required permissions. The side panel requests an optional host permission only for the current HTTP(S) host when a review or active test starts; it does not request all-sites host access.
- Chrome does not allow `debugger` to be optional. It grants powerful debugging capability beyond a single site and may cause a Chrome installation or update warning. The extension attaches only while the user runs the separately confirmed active test; the read-only review does not attach.
- Do not persist screenshots, element descriptors, or reports by default. No analytics, network transmission, or remote processing of page data.
- Restrict work to the user-selected tab and explicit test action. Restricted pages, unavailable captures, permissions denied, tab navigation, cancellation, and worker interruption must produce a visible explanation, not an empty success report.
- The side panel owns the in-memory results while open; if it closes or the worker restarts during a test, cancel safely or clearly report the interruption. Do not silently resume against a different page.
- A finding outline inserts a pointer-transparent, assistive-technology-hidden overlay into the page DOM and schedules its removal after six seconds. It is removed earlier when the target moves or changes, another target is selected, or results are cleared; browser timer throttling can delay removal. Page mutation observers may react to insertion or removal. Element references are weak and checked against the reviewed document, parent, and identifying attributes before outlining.

## Feasibility and validation

- Build a controlled fixture with native controls, positive and negative `tabindex`, hidden and disabled examples, decorative focus targets, and an intentionally keyboard-unreachable interactive element.
- Compare the estimate against manually observed Chrome Tab navigation on the fixture. Document differences, and verify that the report labels uncertain and unsupported cases.
- Validate CDP arrow input, cancellation, cleanup, and observations on the controlled fixture first. Do not treat fixture behavior as proof of safety on arbitrary sites.
- Verify that the estimated inspection does not dispatch input, focus or click elements, submit forms, change values, scroll, or insert elements into the page. Verify that explicitly selecting a finding adds and removes only the temporary outline and does not send input or move focus.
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
