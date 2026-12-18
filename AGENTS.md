# AGENTS.md - rules for any coding agent (Codex, Claude Code, others) working on this repository

This file is for tools. People should start with `README.md` and `docs/DEVELOPMENT.md`.

## What this is

The Dusur Production & Client Portal: a **serverless** static site on GitHub Pages. Two pages: the public client page (`index.html`, `assets/`) and a private admin page in a folder named `admin-<random>` (written `<admin>` below; never print, guess or commit its real name in public text). Data lives in the same repository as JSON files, encrypted in the browser (CryptoJS AES-256 for client files, WebCrypto AES-GCM with PBKDF2 310,000 for the sealed files). The only "backend" is the GitHub REST API called from the admin's browser. There is no database and no server.

Version in use: see `docs/CHANGELOG.md`. Planned next: 4.11 IT hub and team tools (in progress), 4.12 storage, backup and financial statements, then 4.13 platform upgrade (TypeScript, Vite, React, Tailwind, built by GitHub Actions, done gradually) and 4.14 design restructuring (see `docs/FEATURES.md`). **Until the platform upgrade starts, the rules below hold as written.**

## Rules that must never be broken

1. **No secrets in code or docs.** Never write a token, password, key, repository name or the real admin folder name into a file. Secrets are typed into the app only. Never ask the owner to paste one into a chat.
2. **The client page must never call `api.github.com`**, nor the three picture hosts (`commons.wikimedia.org`, `upload.wikimedia.org`, `api.openverse.org`). `tools/check.py` and the tests (`s03`, `s05`, `s56`) enforce it.
3. **Zero cost.** No feature may need a paid plan, a card or a paid API. At a free limit the app stops with a message; it never upgrades anything. A new outside service is listed in `docs/CHANGELOG.md` with its free limit and the date it was checked.
4. **Roles are app-level only.** Anything under `data/` that the browser can fetch is public; protection is encryption, so passwords and keys must be long. Do not describe app roles as server security.
5. **Strict CSP**: no inline script, no inline event handlers, no `eval`. Build DOM with `h()` and DOM calls, not parsed HTML strings.
6. **Say honestly what was not tested** (see the end of this file).

## Code conventions (checked by `tools/check.py`)

- Classic `<script defer>` files sharing one global scope. No modules, no bundler yet. Every top-level name is unique across the files of a page; a name must not equal a `window` property (`name`, `status`, `top`, `event`...).
- **ES2018 only**: no `?.`, no `??`. The checker parses with a bundled acorn.
- Every file starts with a header comment that includes a `Loaded by:` line.
- Text for people goes through `t('key')` with a dictionary in **both** English and Arabic (`i18n/*.en.js` and `*.ar.js`); the two dictionaries have the same keys and the same `{placeholders}`, and no key appears in two dictionaries. Dynamic keys follow a documented prefix (for example `'ver.' + id`).
- On-demand code lives in `js/lazy.js` (`LAZY` parts). The first visit of the admin page has a budget (96 files, 372 KB gzip, test `s20_audit`); new screens are loaded on demand.
- Every screen must work in English and Arabic (right to left), dark and light themes, on a 360 px phone without sideways scroll, with names on every control, tap targets of 40 px and 16 px fields on a phone.

## How to check your work

```
python3 tools/check.py                    # all static checks; must print "all checks passed (0 warning(s))"
python3 tools/check.py --write-codemap    # regenerate docs/CODEMAP.md after any change to a page's file list or a file header
cd tests/e2e && python3 run.py            # all browser suites against a simulated GitHub (about 35 minutes)
python3 run.py s01_admin_setup s53_sections   # selected suites; they build on each other, keep the order
python3 boot.py                           # start-up resilience
python3 ../tools/test_get_fonts.py        # the font tool
```

`tests/README.md` lists every suite. Needs Python 3, Playwright with Chromium, and for some suites `openpyxl`, LibreOffice and the poppler tools. Rules learned the hard way, because the suites share one browser page and one repository: a "code was not read yet" check holds only for the first suite that opens a screen (the first-visit rule is in `s20_audit`); a hook stacked on a page function gets its own array name; `page.pdf()` must be preceded by `emulate_media(media='print')`; a suite that changes something the page also keeps in memory resets the memory as well as `localStorage`; a suite that adds a `dialog` handler removes it at its end.

When you change behaviour: add or update a suite, update `docs/CHANGELOG.md`, `docs/FEATURES.md` and the user guide, regenerate `docs/CODEMAP.md`, and run the whole run before calling it done.

## Not testable without the real thing (say so; do not claim it works)

Real Google Fonts downloads, Safari/iPhone behaviour, the live Wikimedia Commons and Openverse sites and their limits, Google Apps Script (the ratings inbox), Gemini, WhatsApp, a real printer, a real label or barcode scanner, the phone camera and share sheet, a finger on a real touch screen, Cloudflare, and the real GitHub (everything runs against `tests/e2e/mockgh.py`).
