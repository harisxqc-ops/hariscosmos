# Cosmos: Odyssey · Phase 2

A standalone, local 3D solar system explorer and arcade flight game built with Vite, React, TypeScript, Three.js, React Three Fiber, and Drei. Phase 2 extends the existing Phase 1 checkpoint `d6edf66` in place, sharing its solar system, procedural planet materials, and NASA fact data. No accounts, database, API keys, paid services, or remote runtime assets. This directory is its own project; it does not depend on or modify another website.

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

The build is written to `dist/`. Serve it over HTTP; do not open `index.html` with a `file://` URL. No deployment or push is part of either phase.

## Observatory Mode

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

The Phase 1 explorer remains available as Observatory Mode. Phase 2 adds the following local game without replacing that scene.

## Pilot Mode — the Wayfarer expedition

Select **Launch Pilot Mode** in the observatory header. The original Wayfarer scout starts near Earth, with Saturn selected. It has a procedural mesh hull, canopy, wings, twin engines, navigation lights, and animated exhaust trails. Switch between a trailing third-person camera and a first-person view with an illustrated cockpit frame. No downloaded spaceship or visual assets are used.

| Control | Action |
| --- | --- |
| W / S | Increase / decrease throttle; forward thrust persists until reduced or braked |
| A / D | Strafe left / right |
| Q / E | Descend / ascend |
| Drag the sky / arrow keys | Steer in yaw and pitch; no pointer lock required |
| Hold Shift / Space | Boost / brake |
| C | Toggle camera |
| O | Enter or leave safe orbit when in range |
| F | Scan while orbit assist is active |
| P / Escape | Pause or resume flight |

On phones, use the steering pad or drag the sky, adjust the throttle slider, and hold Boost or Brake. Camera, pause/reset, navigation, orbit, and scanning buttons work on both desktop and mobile. Pointer cancellation and window blur release held inputs. Changing tabs pauses flight. Opening the handbook or discovery log pauses flight; closing the panel resumes it.

**First expedition:** launch near Earth → warp or fly to Saturn → enter orbit → scan rings → select Earth and return. The mission advances from actual position and scan completion. After finishing, free exploration continues. Reset flight cancels warp/scans, clears motion and input, resets the mission, and returns safely near Earth. Switching to Observatory unloads the flight scene; returning starts a fresh flight.

The navigation selector and radar refer to the same world coordinates as the ship. Align course turns the ship toward its destination and stops the throttle; raise throttle afterwards to fly toward it. Warp follows a smooth elevated route with a controlled arrival outside the protected zone. The star streaks are procedural and disabled under reduced-motion preferences.

## Fictional flight model and safety

- **All movement, speeds, distances, warp travel, protective zones, and orbit assistance are fictional/illustrative.** HUD `u` and `u/s` are arbitrary game units, never kilometers or real spacecraft performance. The footer labels the compressed scale.
- Pilot Mode holds the planetary centers at their illustrative Phase 1 starting positions so navigation remains predictable. Axial rotation continues. Observatory Mode retains its animated orbital model.
- Smooth acceleration, drag, strafing and boost are arcade mechanics, not aerospace simulation. There is no fuel, combat, damage, landing, or flight below a planet’s surface.
- Manual flight, warp and orbit assist all use segment/sphere collision checks, including overlap recovery. Protected spheres enclose each planet and the ship; Saturn’s sphere encloses its entire ring system. The chase camera has separate surface protection. Approaches trigger caution and throttle limiting; turning, strafing, warp, or reset can move the ship away.
- A soft boundary at 100 game units keeps the scene navigable. Warp and reset remain available there. These limits are intentionally generous for this compressed solar system.
- Scan requires orbit assist. Manual input, changing destinations or starting warp cancels an incomplete scan. Pause freezes flight, warp and scan progress. Camera selection remains available while paused.
- Quality is shared between modes for the current session. Low defaults on narrow screens, uses fewer stars and simpler meshes, renders at 1× pixel ratio and omits added atmospheric glow. No postprocessing pipeline or external media downloads are required.

## Local discoveries and scientific records

Approaching a body marks it visited; completing its scan unlocks a scientific record in **Discovery log**. Records reuse the NASA facts and source links above. Saturn’s ring survey also cites [NASA’s Saturn facts — Rings](https://science.nasa.gov/saturn/facts/), checked December 30, 2026. Scan animations and gameplay measurements are fictional; the explicitly labeled NASA record contains the scientific information.

The discovery log uses only `localStorage`, under `cosmos.odyssey.discoveries.v1`, storing a visited/scanned boolean for each body. It persists across reloads and flight resets in the same browser and origin. Different localhost ports are different origins. Private browsing or storage restrictions can prevent persistence; the log reports this and remains usable for the session. Malformed data is validated and ignored safely. Mission and flight state are session-only. No information is sent anywhere. NASA links only open when selected.

## Phase 2 verification and files

Final Phase 2 result: `npm run build` passed and `npm test` passed **all 11 tests** (four Observatory browser tests, three physics tests, four Pilot browser tests). The final suite completed in 6.9 minutes using software WebGL. The Saturn round trip and discovery persistence after a real page reload passed. Desktop, cockpit, archive, and 390×844 / 375×667 touch layouts were captured and visually reviewed. The production JavaScript bundle is approximately 340 KB gzipped; Vite's size warning is non-blocking.

Run `npm run build` before `npm test`; browser tests serve that production build. The existing four observatory tests still run, with screenshot output redirected to `screenshots/phase2-observatory/` so previously edited Phase 1 screenshots are preserved. Pilot captures are in `screenshots/phase2/`.

- `tests/flight-physics.spec.ts`: continuous high-speed collision, inside-sphere recovery, all 81 warp routes with per-frame clearance checks, orbit safety, interrupted scans, paused progress, mission completion, and reset.
- `tests/pilot.spec.ts`: browser keyboard/mouse flight, boost/brake, camera switching, real collision approach, warp/recovery, scanning, the Saturn round trip, discovery persistence, mobile touch input, compact layout, WebGL fallback and storage failures.
- `src/flight/model.ts`: deterministic flight/mission model, collision protection and local journal validation.
- `src/flight/FlightScene.tsx`: original ship, thrusters, camera follow, warp streaks and shared solar system.
- `src/flight/PilotMode.tsx` and `pilot.css`: flight HUD, navigation map, mobile steering, cockpit frame, manual and discovery archive.

Browser touch tests emulate devices; they are not physical-phone performance measurements. Software WebGL testing can run slowly. Vite’s non-blocking bundle-size warning remains because the Three.js application is bundled locally. Phase 2 stops here: no deployment, push, backend, external API, multiplayer, audio, or monetization.
