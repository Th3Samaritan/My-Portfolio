# Cube Lab

A browser-local 3D cube workshop for MAST Games. Includes CFOP, Roux, ZZ and the published 2.51-second Xuanyi Geng reconstruction, plus free play. There are no accounts, server calls or analytics in the game.

`index.html`, `style.css` and the checked-in `app.js` bundle run directly on GitHub Pages. Paths are relative to support the portfolio's `/My-Portfolio/` base path. Three.js is bundled locally; no runtime module CDN is required. Fonts use a system fallback if Google Fonts is unavailable.

## Development

```sh
npm ci
npm test
npm run build
```

Commit the source and regenerated `app.js` / `app.js.LEGAL.txt`. Do not commit `node_modules`.

The integer cubie model in `core.mjs` is authoritative. Three.js interpolates a temporary layer pivot; a completed turn restores the exact next model state. Camera orbiting never modifies cube notation or state. The free-play timer starts on the first move after a scramble; generated scrambles are for practice and are not WCA random-state scrambles.

CFOP and Roux are constructed teaching cases, not general solvers. ZZ uses Conrad Rider's example. Record study uses Stewy's published reconstruction, with standardized colours and teaching-speed playback. Source links are provided in the interface. Record information was checked on 10 October 2026; it is not a live record feed.

## Verification

`core.test.mjs` checks legal piece positions, inverse turns, solved finishes and stage goals (crosses, Roux blocks/corners, ZZ line and record XXCross). The deployment environment lacked a supported browser preview, so visual browser QA was not performed there.

Three.js is MIT-licensed; see `THIRD_PARTY_LICENSE.txt`.
