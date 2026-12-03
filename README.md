# Keyboard Navigation Accessibility POC

An open-source, vibe-coded proof of concept for a browser extension that helps people test keyboard navigation for accessibility.

## Status

The initial TypeScript Chrome extension estimates the current page's focus order without sending keyboard input or changing page content. Findings are prompts for human review, not accessibility verdicts.

## Development

- [Product overview](docs/product/overview.md)
- [Product plan](docs/product/product-plan.md)
- [Technical design](docs/product/technical-design.md)
- [Development plan](docs/development/development-plan.md)
- [Manual installation for development and testing](docs/development/manual-install.md)

To build and test locally, install dependencies with `npm install`, then run `npm run typecheck`, `npm test`, and `npm run build`.

## License

[MIT](LICENSE)
