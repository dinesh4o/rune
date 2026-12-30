# Contributing to Rune

Thanks for contributing to **Rune**!

## Getting Started

```bash
git clone https://github.com/dinesh4o/rune.git
cd rune
npm install --legacy-peer-deps
cp .env.example .env
npm run dev
```

## Checks Before Opening a PR

```bash
npm run lint
npm run build
```

- Keep changes focused and minimal.
- Respect both **Warm Light** (`#F7F7F5`) and **Obsidian Dark** (`#07070A`) themes.
- Never commit `.env` files, API secrets, or signing keystores.
