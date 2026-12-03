# Product plan

**Status:** Collaborative draft. This is a product plan, not a development plan.

## Product goal

Help anyone testing a web page understand which areas may be unreachable by keyboard and which elements may receive keyboard focus when they should not.

## Intended audience

Anyone who wants to test keyboard navigation. The proof of concept should not assume the user is an accessibility expert.

## First experience

1. The user starts a test on the current page in Chrome.
2. The extension automatically simulates keyboard navigation, highlights each element as the test runs, and draws a path between elements.
3. The user sees a report of potential issues, with enough information to identify each affected element and understand why it was flagged.
4. The user reviews the findings in the context of the page.

The ability to faithfully simulate real keyboard navigation from a Chrome extension is an open feasibility question. The visualization must not be presented as an actual keyboard path if it is only an approximation.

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
- Automatic navigation should not inadvertently activate controls, submit forms, or change data.
- The feasibility and limits of automatic navigation need to be established before making promises about fidelity or coverage.

## Open product questions

- How should the drawn path remain understandable on complex pages and accessible to people who cannot perceive the visualization?
- What details should identify an affected element in the report?
- How should the extension communicate uncertain or incomplete results?
- Which page states, embedded content, and custom controls should the POC support?
- What representative test page and examples should demonstrate success?
- Should reports be saved or exported, and if so, how?

## Next step

Refine these product decisions together before creating a development plan or writing implementation code.
