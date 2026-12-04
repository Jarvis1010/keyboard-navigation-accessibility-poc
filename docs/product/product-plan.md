# Product plan

**Status:** Collaborative draft. This is a product plan, not a development plan.

## Product goal

Help anyone testing a web page understand which areas may be unreachable by keyboard and which elements may receive keyboard focus when they should not.

## Intended audience

Anyone who wants to test keyboard navigation. The proof of concept should not assume the user is an accessibility expert.

## First experience

1. The user opens the extension on the current page and starts a review.
2. The extension inspects a bounded snapshot and captures the visible page without sending keys, moving focus, scrolling, or changing page content.
3. It estimates the sequential focus order and steps through that estimate on a local screenshot, with controls to pause and inspect targets.
4. The user can also review an accessible ordered list and element-specific findings.
5. The extension explains that this is an estimate, not a real Tab test or an accessibility verdict.

Selecting a potential finding can add a temporary, non-interactive outline to the corresponding page element. This does not focus or scroll the page, but it does add an overlay to the DOM, which page scripts may observe. The outline is not added automatically during the review.

On the first review for a site, Chrome may ask the user to grant access to that HTTP(S) host. The extension does not request an all-sites host permission, but its required debugger permission provides broad debugging capability.

Separately, the user can explicitly confirm an active arrow-key test for a non-production test page. This focuses controls and sends arrow keys, which can change data or trigger actions, including click handlers. It does not dispatch pointer clicks, Enter, or Space. The test reports limited observations rather than determining whether behavior is correct. The extension requires Chrome's broad debugger permission to provide this feature.

## Findings to explore

- Interactive areas that may not be reachable by keyboard.
- Elements that may receive focus inappropriately, including decorative elements and hidden or disabled controls.

These are potential issues, not automatic accessibility verdicts. For example, some disabled controls are intentionally focusable, and whether an element is decorative or reachable can depend on context and page state. The report should explain uncertainty and support human review rather than claim conformance.

## POC scope

- **Browser:** Chrome.
- **Test target:** The current page and its current state, not a multi-page journey.
- **Output:** A visualization of navigation and a report tied to the elements in question.
- **Privacy:** Keep test data on the user's device; do not send page or test data to a remote service.

## Success criterion

On a representative test page, the extension visualizes navigation and reports example unreachable and potentially inappropriate focus targets for a person to review.

## Boundaries and risks

- Automated checks cannot reliably identify every keyboard-navigation problem or determine accessibility conformance.
- Page state, custom controls, embedded content, and browser behavior may affect what can be tested.
- Arrow keys and focus may activate site-specific actions or change data even without sending clicks. Use the active test only on non-production test pages and confirm the warning before each run.
- The feasibility and limits of automatic navigation need to be established before making promises about fidelity or coverage.

## Open product questions

- How should the drawn path remain understandable on complex pages and accessible to people who cannot perceive the visualization?
- What details should identify an affected element in the report?
- How should the extension communicate uncertain or incomplete results?
- Which page states, embedded content, and custom controls should the POC support?
- What representative test page and examples should demonstrate success?
- Should reports be saved or exported, and if so, how?

## Next step

Use the technical design and development plan to guide implementation and validation. The estimate remains read-only; the separately confirmed arrow-key sweep is active and intended only for non-production test pages.
