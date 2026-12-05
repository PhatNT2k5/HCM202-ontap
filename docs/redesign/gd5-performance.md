# GĐ 5 — Load size and offline check

Measured on the production build (`npm run build` + `vite preview`), home page, first visit with
no service worker and an empty cache. Sizes are compressed transfer sizes from the Resource
Timing API. Timings on localhost are not meaningful, so only bytes are compared.

| | Before GĐ 5 | After GĐ 5 |
|---|---|---|
| JS needed for first paint | 224 kB (one chunk) | 209 kB (entry 22 + react 66 + motion 32 + question bank 84 + shared 5) |
| Fonts for first paint | 171 kB, 11 files | 127 kB, 8 files (no latin-ext subset) |
| 3D island chunk (three.js) | 237 kB, requested with the page | 237 kB, requested when the browser is idle after first paint |
| Other pages (quiz, setup, stats…) | inside the entry chunk | own chunks, 1.5–13 kB each, prefetched when idle |
| Service worker precache | 37 entries | 46 entries, 2.4 MB (every page, the island, fonts, icons) |

What changed:

- Each page except home is lazy-loaded behind a `Suspense` fallback and an error boundary
  ("Không mở được trang này" + reload) instead of a blank screen when a chunk cannot be fetched.
- Stable vendor/data chunks (`react`, `motion`, `question-bank`) survive deploys that only touch app code.
- `motion` uses `LazyMotion` + `m` components with `domAnimation` only: 51 kB → 33 kB.
- Fonts declare only the latin and vietnamese subsets. A scan of every source and data file found
  no character that needs latin-ext.
- New app icons drawn from the three-leaf logo (`scripts/make_icons.py`), an SVG favicon, and a
  manifest theme colour that matches the mint canvas.
- Installed apps check for a new version every hour while visible; the update is still applied
  only when the learner presses "Cập nhật" (never during a quiz, where the notice strip is hidden).

Offline check: with the preview server stopped, the app reloaded from the service worker, a quiz
started, graded an answer, loaded its "Vì sao sai?" explanation and the stats page, and the answer
was still in the progress store after the server came back.
