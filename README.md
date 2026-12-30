# Cosmos · Phase 1

A standalone, local 3D solar system explorer built with Vite, React, TypeScript, Three.js, React Three Fiber, and Drei. No accounts, database, API keys, paid services, or remote runtime assets. This directory is its own project; it does not depend on or modify another website.

## Run locally

Use Node.js 22.12+ (tested with Node 26) and npm.

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. For the production build:

```sh
npm run build
npm run preview
```

The build is written to `dist/`. Serve it over HTTP; do not open `index.html` with a `file://` URL. No deployment or push is part of Phase 1.

## Explore

- Drag with the mouse or one finger to orbit. Scroll or pinch with two fingers to zoom.
- Click a planet in the scene or select it in the bottom strip. The camera smoothly focuses and follows its orbit; dragging interrupts the focus animation.
- Reset view returns to the overview. The close button on a fact panel does the same.
- Pause/play stops or resumes both orbital motion and axial rotation. Speed offers 0.25× through 10× relative to the illustrative animation.
- Display settings control quality, labels, and orbital paths. Low quality is the mobile default; it reduces star count, sphere segments, and pixel ratio. Balanced is the desktop default.
- Tab through HUD controls; use Enter/Space to activate. Space outside interactive controls toggles playback; Escape closes overlays and resets the camera.
- Reduced-motion preferences start the simulation paused. Camera focus still uses a short transition.
- On narrow screens, horizontally scroll the planet strip to reach the outer planets.

WebGL 2 is required for 3D. If it is unavailable or the context is lost, Cosmos shows recovery advice and keeps the planet facts accessible. Enable browser hardware acceleration or try another WebGL 2-capable browser, then use Retry.

## Science and visual model

**Not to scale.** Planet radii and orbital distances are independently compressed for readability. Circular, coplanar paths omit eccentricity and inclination. Initial positions are artistic and do not represent a date. Orbital and axial periods are compressed with different power curves; speed is a visual multiplier, not a real-time calendar. This is an educational visual explorer, not an astronomical predictor or physics simulation. Lighting has ambient fill for legibility; no realistic irradiance, eclipses, or mutual shadows are modeled.

All surface maps are original deterministic procedural textures generated locally in `src/materials.ts`. Continents, craters, cloud bands, and storms are artistic impressions, not scientific maps. Saturn's three ring bands approximate the appearance of its rings. No third-party image, font, video, audio, or texture assets are fetched. The thumbnail illustrations are original CSS.

Numerical facts in `src/data.ts` are transcribed from NASA NSSDCA:

- [Planetary Fact Sheet — Metric](https://nssdc.gsfc.nasa.gov/planetary/factsheet/): equatorial diameter, orbital period in Earth days, mean distance from the Sun in millions of kilometers, axial tilt, and rotation period. Table last updated November 13, 2026; checked December 30, 2026.
- [Fact Sheet Notes](https://nssdc.gsfc.nasa.gov/planetary/factsheet/planetfact_notes.html): definitions, including equatorial diameters and orbital-period conventions.
- [Venus–Earth–Sun Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/ves.html): Sun diameter 1,392,000 km and equatorial rotation 609.1 hours (shown as approximately 25.4 Earth days). The Sun rotates differentially.
- [NASA Sun facts](https://science.nasa.gov/sun/facts/): solar context.

Planet descriptions are short original summaries. Volatile moon counts are intentionally omitted. Each fact panel links directly to its NASA numerical source. NASA has not endorsed this project.

## Verification

```sh
npm run build
npm test
```

The Playwright suite tests the served **production build**, not a mocked scene. It currently launches installed Microsoft Edge (Chromium) using software WebGL for repeatability. If Edge is unavailable, install Playwright Chromium (`npx playwright install chromium`) and remove `channel: 'msedge'` from `playwright.config.ts`.

Coverage includes real canvas rendering, all nine selections, scene mesh raycasting, paused versus moving frames, mouse orbit and zoom, touch drag and two-finger pinch, mobile panel/toolbar separation, quality and visibility settings, reset, keyboard operation, reduced motion, and the WebGL fallback. Touch is browser emulation, not a physical device test. Screenshots are stored in `screenshots/`; test failure artifacts are ignored by Git.

Phase 1 verification: production build passed; all 4 browser tests passed. Visually reviewed at 1440×960, 390×844, and 375×667. Vite reports a non-blocking bundle-size warning: the Three.js-based application is approximately 331 KB gzipped. Low-quality mode reduces rendering cost, not download size.

## Project map

- `src/Scene.tsx`: orbit and rotation animation, lighting, rings, stars, camera focus and tracking.
- `src/materials.ts`: seeded procedural texture generation.
- `src/data.ts`: bodies, visual parameters, NASA numerical facts and sources.
- `src/main.tsx`: canvas lifecycle, controls, fact panels, fallback.
- `src/style.css`: responsive glass HUD and local CSS planet thumbnails.
- `tests/explorer.spec.ts`: browser interaction tests.

Phase 1 intentionally stops at the solar system explorer: no moons, missions, realistic ephemerides, persistent settings, audio, backend, deployment, or analytics.
