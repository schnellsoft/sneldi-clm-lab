# SNELDI CLM Laboratory

Isolated experimental laboratory for SNELDI's Component Logical Model (CLM).

This repository is **not** production SNELDI code.

## LAB-01

Prove that independently instantiated Lit Web Components can discover or create a compatible logical environment without a dedicated physical root Web Component.

See [docs/LAB-01.md](docs/LAB-01.md).

## Requirements

- Node `26.14.0` (see `.nvmrc`)
- pnpm `12.6.0`

## Scripts

```bash
pnpm install
pnpm exec playwright install chromium
pnpm dev
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm check
```
