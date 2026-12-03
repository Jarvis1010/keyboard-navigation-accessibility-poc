# Product

## Register

product

## Users

Anyone testing keyboard navigation on a web page, including people who are not accessibility specialists. They want to understand which interactive areas may be unreachable by keyboard and which elements may receive focus unexpectedly.

## Product Purpose

Provide a local Chrome extension that estimates the current page's keyboard focus order, visualizes that estimate, and reports potential issues for human review. Success means a person can use the proof of concept on a representative page to understand the estimated path and investigate example findings.

## Brand Personality

Clear, practical, and nonjudgmental. Findings should describe evidence and uncertainty rather than blame the user or declare a page inaccessible.

## Anti-references

No specific visual anti-references were identified. Avoid presenting a heuristic estimate as a definitive keyboard test or accessibility conformance verdict.

## Design Principles

- Practice the accessibility behaviors the extension helps people inspect.
- Show evidence and uncertainty; do not overstate what an automated estimate can prove.
- Keep page data local and minimize interaction with the page under test.
- Make the ordered findings useful without relying on the visualization alone.

## Accessibility & Inclusion

Target WCAG AA for the extension interface. Support keyboard operation, clear focus indication, screen-reader-accessible findings and navigation order, sufficient contrast, and reduced motion. Do not rely on color or animation alone to communicate sequence or issue status.
