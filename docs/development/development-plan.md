# Development plan

**Status:** In progress. Completed work is checked off; remaining validation is listed in the final phases.

The unpacked extension is loaded in Chrome. After the toolbar action was updated and the extension reloaded, a review of the local fixture displayed a screenshot, eight estimated targets, and five potential issues. Permission-prompt behavior for a site without existing access remains to be verified.

## Goal

Deliver an open-source Chrome extension proof of concept that helps people inspect an estimated keyboard focus order on the current page. The interface must distinguish estimates from real keyboard testing, provide an accessible ordered list and potential findings, and keep page data local.

## Product and technical constraints

- Inspect only the user-selected tab after an explicit action.
- The estimated review does not send input or move focus. The separate, explicitly confirmed active test focuses controls and sends arrow keys only on non-production test pages; it can change data or trigger actions. Do not dispatch pointer clicks, Enter, Space, or Tab, and do not read form values.
- Present the route as an estimate, not a real Tab sequence or conformance verdict.
- Keep screenshots and page descriptors in panel memory only. Do not persist or transmit them.
- Treat offscreen, hidden, disabled, ARIA, and custom controls as evidence for human review, not automatic verdicts.
- Respect reduced-motion preferences and provide controls and an ordered list that do not depend on animation or color.
- Request optional host access only for the current HTTP(S) host. The required, broad debugger permission enables the explicitly confirmed active test; the estimated review does not attach the debugger.

## Phases and tasks

### Phase 1: Product decisions and design

- [x] Define the audience, first-page scope, local-only handling, and nonjudgmental language in [product-plan.md](../product/product-plan.md).
- [x] Record the read-only inspection approach, estimation limits, data lifecycle, and validation strategy in [technical-design.md](../product/technical-design.md).
- [x] Establish the extension interface direction in [DESIGN.md](../../DESIGN.md).

### Phase 2: Extension foundation

- [x] Set up the TypeScript, Vite, and Vitest project structure.
- [x] Add the Manifest V3 side-panel entry and a minimal permission set.
- [x] Add a local fixture for representative keyboard-navigation cases.
- [x] Document build, unpacked installation, reload, fixture use, permissions, and limitations in [manual-install.md](./manual-install.md).

### Phase 3: Page analysis

- [x] Inspect a bounded set of top-level page elements without interacting with them.
- [x] Estimate focus order, including positive `tabindex` ordering, and retain evidence for potential findings.
- [x] Cover native disabled controls, ARIA-disabled controls, hidden or offscreen targets, and generic focus targets.
- [x] Add focused estimator tests in [estimate.test.ts](../../tests/estimate.test.ts).

### Phase 4: Review interface

- [x] Show an in-memory screenshot, estimated route, selectable targets, and an accessible ordered list.
- [x] Present findings with an element description and human-review guidance.
- [x] Provide route controls, reduced-motion handling, stale-result messaging, and a clear-results action.
- [x] Keep the interface responsive at narrow side-panel widths.

### Phase 5: Verification and release readiness

- [x] Run type checking, unit tests, production build, and dependency audit.
- [x] Exercise result display, target selection, stale-page messaging, and clearing with a mocked Chrome API.
- [x] Check representative text, control, and focus-indicator color pairs for WCAG AA contrast.
- [x] Load the built extension unpacked in Chrome; confirm it is enabled and its toolbar button is visible.
- [x] Smoke test the side panel, current-tab access, and screenshot behavior on the local fixture.
- [ ] Verify granting and denying the site permission on a host without existing access.
- [ ] Compare the estimate with manual Tab navigation on the controlled fixture and record observed differences.
- [ ] Check keyboard-only operation and screen-reader access in Chrome; verify the reduced-motion experience with the browser preference enabled.
- [ ] Review the findings against the fixture, including false-positive risk for hidden, offscreen, and ARIA-disabled elements.
- [ ] Re-run the manual-install steps from a clean checkout and update any instructions that do not match Chrome's current behavior.

### Phase 6: Active arrow-key test

- [x] Add an explicit non-production warning and per-run confirmation, bounded control sweep, stop control, and observed results.
- [x] Add focused tests for arrow-only input, cancellation, invalid targets, focus movement, and debugger cleanup errors.
- [x] Exercise the active sweep and stop behavior in Chrome on the controlled fixture. The user observed focus and checked-state changes on the radio controls and a partial result after stopping.
- [x] Confirm debugger detachment after cancellation in Chrome; the stopped status reported no cleanup error.
- [ ] Confirm debugger detachment after completion and panel closure in Chrome.
- [ ] Verify keyboard-only and screen-reader access to the active-test controls and observations.

## Completion criteria

- The extension builds and loads as an unpacked Chrome extension, and the guide enables a developer to repeat that process.
- Estimated inspection does not send input or alter the page. Selecting a finding can insert a temporary page outline, which may be observed by page scripts. The separately confirmed active test clearly describes its risks and limitations.
- The estimated route and findings are understandable without relying on animation, color, or the screenshot.
- Automated checks pass, and remaining differences from real Tab behavior are documented from the controlled fixture.

## Implementation evidence

| Area | Evidence |
| --- | --- |
| Extension setup and permissions | [manifest.json](../../public/manifest.json), [background.ts](../../src/background.ts) |
| Bounded inspection and route estimation | [inspect.ts](../../src/analysis/inspect.ts), [estimate.ts](../../src/analysis/estimate.ts) |
| Side-panel experience | [main.ts](../../src/panel/main.ts), [sidepanel.html](../../sidepanel.html) |
| Automated checks and fixture | [estimate.test.ts](../../tests/estimate.test.ts), [keyboard-navigation.html](../../tests/fixtures/keyboard-navigation.html) |
| Developer installation | [manual-install.md](./manual-install.md) |
