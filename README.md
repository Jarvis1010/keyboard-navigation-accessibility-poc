# Keyboard Navigation Accessibility POC

An open-source, vibe-coded proof of concept for a browser extension that helps people test keyboard navigation for accessibility.

## Status

The TypeScript Chrome extension offers an estimate of focus order and a separate, explicitly confirmed arrow-key test. Selecting a finding can temporarily add a visual outline to the page; page scripts may detect that DOM change. **Use the active test only on non-production test pages:** focus and arrow keys can change page state or trigger actions. The extension requires Chrome's broad debugger permission for the active test. Findings and observations need human review; they are not accessibility verdicts.

## Development

- [Product overview](docs/product/overview.md)
- [Product plan](docs/product/product-plan.md)
- [Technical design](docs/product/technical-design.md)
- [Development plan](docs/development/development-plan.md)
- [Manual installation for development and testing](docs/development/manual-install.md)

To build and test locally, install dependencies with `npm install`, then run `npm run typecheck`, `npm test`, and `npm run build`.

## License

[MIT](LICENSE)
