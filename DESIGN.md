<!-- SEED: Re-run the design documentation pass once the extension UI exists to capture its actual tokens and components. -->
---
name: Keyboard Navigation Accessibility POC
description: A calm, local-first Chrome tool for reviewing estimated keyboard navigation.
---

# Design System: Keyboard Navigation Accessibility POC

## 1. Overview

**Creative North Star: "The Local Test Bench"**

The interface should feel like a practical inspection tool that helps people reason about keyboard access without presenting uncertain estimates as verdicts. Its character is calm, clear, and nonjudgmental, with restrained slate neutrals and a small cyan accent.

Use the familiar task clarity of Linear, the calm utility of Apple Preview, and the developer context of Chrome DevTools as references. This is not a request to copy their visual language. The interface should be useful and direct, not flashy or gamified.

**Key Characteristics:**
- Local-first and transparent about uncertainty.
- Ordered information that works without visual interpretation.
- Quiet motion limited to communicating state changes.

## 2. Colors

Use restrained, warm slate neutrals with a small clear-cyan accent. Final color values will be selected and checked for WCAG AA contrast during implementation.

**The Evidence-First Rule.** Color may reinforce focus, issue category, and status; never use color alone to communicate meaning.

## 3. Typography

Use a single humanist sans direction with the platform's system sans-serif fallbacks. Choose actual font sizes and weights during implementation for the compact browser side panel.

**The Readable-At-A-Glance Rule.** Keep labels and explanations legible at common browser zoom levels; distinguish headings, controls, and report details with clear size and weight hierarchy.

## 4. Elevation

Keep the surface flat by default. Use simple tonal differences and clear spacing to separate the test controls, visualization, ordered sequence, and findings. Reserve elevation for a meaningful transient state, not decoration.

## 5. Components

No components exist yet. Define accessible controls, result list items, report findings, and the visualization during implementation; document their actual states and tokens in a later scan.

## 6. Do's and Don'ts

### Do:
- **Do** make focus order and findings understandable without the visual path.
- **Do** keep reduced-motion preferences and keyboard operation in view.
- **Do** present estimates and limitations clearly.
- **Do** verify color contrast against WCAG AA.

### Don't:
- **Don't** make the interface flashy or gamified.
- **Don't** imply an estimate is a definitive accessibility verdict.
- **Don't** rely on color or animation alone to communicate sequence or issue status.
