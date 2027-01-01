# Cosmos: Odyssey · Final (Phase 4)

A 3D explorer and arcade game extending checkpoint `922911d` in place with Vite, React, TypeScript, Three.js, React Three Fiber and Drei. Observatory, Pilot, the original Saturn mission and existing discovery records are preserved. The app has no user accounts, backend, paid services or remote runtime assets. [Play the published version](https://hariscosmos.vercel.app/) or run it locally below.

Phase 4 continues from checkpoint `e8dd350`. A short first-launch tutorial advances from actual flight actions and can be dismissed; completion is saved locally. Procedural engine hum, launch, warp, orbit, alert, scan, landing, takeoff and footsteps effects use the Web Audio API. The header has mute and volume controls, saved per browser. Browsers require a user gesture before audio starts. There is no music or downloaded sound. Reduced-motion preference keeps camera field of view steady and suppresses warp streaks. Moon and Mars terrain now use multiscale local procedural textures and a modeled survey instrument. Low quality uses 256-pixel terrain tiles; other settings use 512-pixel tiles.

## Run

Use Node.js 22.12+ and npm (tested with Node 26).

```sh
npm ci
npm run dev
```

Open Vite's localhost URL. Production and verification:

```sh
npm run build
npm run preview
npm test
```

Build before testing. Tests serve `dist/` on port 4173; stop a separate preview on that port first. Do not open the build via `file://`. Browser tests use installed Microsoft Edge. Alternatively install Playwright Chromium and remove `channel: 'msedge'` in the configuration.

## Observatory and flight

Observatory: drag to orbit, scroll/pinch to zoom, select a body to focus/follow, reset for overview. Pause/speed control illustrative orbital motion and rotation. Settings control quality, labels and paths. Moon is Earth's satellite. Space toggles playback outside controls; Escape resets/closes overlays. WebGL failure leaves facts accessible with recovery advice.

Launch Pilot Mode to fly the original Wayfarer near Earth. The detailed procedural ship includes metal panels, nacelles, vents, canopy, navigation lights and exhaust. The modeled cockpit shows live speed, throttle, range and flight state, with working brake/orbit controls.

| Control | Space | Surface |
| --- | --- | --- |
| W / S | Raise / lower persistent throttle | Walk forward / backward |
| A / D | Strafe | Strafe |
| Q / E | Descend / ascend | No action |
| Drag sky / arrows | Steer | Look around |
| Shift / Space | Boost / brake | Brake stops touch walking throttle |
| C | Chase / cockpit | Surface remains first person |
| O / F | Orbit assist / planetary scan | Use field survey buttons |
| P / Escape | Pause / resume | Pause / resume |

Touch uses a steering pad or sky drag, throttle slider, Brake/Boost and labeled navigation buttons. On foot the slider walks forward; Brake stops it. Takeoff returns you to the parked ship. Reset recovers to Earth and retains discoveries.

Opening the handbook/log pauses; closing restores the previous paused state. Tab changes pause. Pause, reset, blur and pointer cancellation clear held keys, mouse and touch input. Resume begins at zero throttle; release and engage controls again to move.

## Expeditions and discoveries

- **Original Saturn mission:** launch, reach Saturn, enter orbit, scan rings, return to Earth.
- **Moon:** warp, enter orbit, stabilize below 0.8 u/s, land, walk at least 12 local metres to the crater beacon, stop within 6 metres, survey for three seconds, collect a sample, take off.
- **Mars:** the same action-driven fieldwork at an outcrop, with body-specific terrain variation, coloration and haze.
- **Saturn ring gap:** reach Saturn, plot approach, then manually fly through both markers on the plotted heading using gentle throttle (about 20%). Brake after crossing and perform a stopped three-second survey. Saturn has no landing option.

Progress requires actual position, movement, survey time and samples, never a Complete button. Surveys cancel on movement. Early takeoff is possible but does not earn a completed field expedition. The interactive science archive unlocks cited facts and completed survey/sample/return records.

Planet records use localStorage `cosmos.odyssey.discoveries.v1`; field science uses `cosmos.odyssey.science.v3`. Existing data is retained. Persistence depends on browser/origin, including localhost port. Denied storage limits it to the session; malformed data is ignored. Active flight/mission state is session-only. Nothing is transmitted.

## Scale, safety and limitations

**Not to scale.** Sizes/distances are independently compressed; Observatory uses simplified circular orbits. Pilot centers are fixed. HUD `u` and `u/s` are fictional units. Surface metres are approximate scene units. Optional gravity is a gentle arcade attraction, not Newtonian mechanics.

Landing transitions under a brief fade into a bounded 360-metre terrain patch with a roughly 155-metre exploration radius. This is a guided safe landing corridor, not arbitrary global landing or continuous full-scale planet streaming. Walking follows terrain and avoids rocks; takeoff/reset provide recovery. No fuel, damage, weather simulation or chemical sample analysis is modeled.

Planet hulls use swept collision and overlap recovery. Saturn uses tilted annular protection matching its rendered bands, replacing the oversized sphere. Fly through the deliberately widened major gap or above/below the rings. Smaller real gaps are not ship-sized; real rings contain particles and the Cassini Division is not empty. Markers, margins and gap width are gameplay aids. Cameras have separate smaller safety volumes.

Atmospheres use a day-lit rim approximation, not physical scattering. Continents, clouds, craters and terrain are original artistic impressions, not scientific maps. Moon/Mars share a crater-based generator with body-specific variation and one survey/sample site per destination. The ship is detailed procedural geometry, not a photoreal production model.

## Quality and performance

Low uses fewer stars, planet LOD, simpler terrain/rocks, Lambert ground shading, contact shading, no dynamic shadow maps/atmospheric rim and a desktop drawing-buffer width capped at 800 pixels. Balanced/High add geometry, bump detail and terrain shadows. Rocks are instanced and textures cached. Bounded physics substeps prevent ordinary slow rendering from stretching flight time; stalls beyond 250 ms still slow simulation for safety.

Start on Low with this PC's Radeon HD 8490 (1 GB). Balanced/High are not promised to sustain 60 FPS. `reports/performance.json` records real headless Edge frame timings, actual renderer, draw calls and triangles. Regression tests force SwiftShader; performance measurement uses Edge's default renderer selection. Touch emulation is not physical-phone performance testing. See `reports/final-verification.md` for final results.

## Sources and asset licenses

All visual assets are original local code/CSS: spacecraft, textures, terrain, rocks, rings, stars, effects and UI. **No copied game assets or downloaded NASA images.** Project code uses ISC as declared in package.json; dependency licenses remain with their packages. NASA informs factual text only and does not endorse the project.

- [NASA planetary fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) and [notes](https://nssdc.gsfc.nasa.gov/planetary/factsheet/planetfact_notes.html): diameters, periods, distances and tilts. Moon's period is around Earth; its solar distance approximates Earth's.
- [Venus–Earth–Sun sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/ves.html) and [Sun facts](https://science.nasa.gov/sun/facts/): solar diameter and approximate equatorial rotation; the Sun rotates differentially.
- [Moon facts](https://science.nasa.gov/moon/facts/) and [lunar craters](https://science.nasa.gov/moon/lunar-craters/): impacts, regolith and basaltic maria.
- [Mars facts](https://science.nasa.gov/mars/facts/): iron oxidation, thin carbon-dioxide atmosphere and wetter ancient conditions.
- [Saturn facts](https://science.nasa.gov/saturn/facts/), [ring fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html) and [Cassini ring science](https://science.nasa.gov/mission/cassini/science/rings/): ring structure and gaps.

Facts are concise original summaries with clickable citations in the logs. Samples/sites are fictional training assets. No music or downloaded media is included.

## Verification and files

The 18 Phase 3 tests remain. The route test covers 100 combinations including Moon. Final checks add boost/brake physics and browser tests for the tutorial, audio preferences, reduced motion, cockpit and compact mobile header. The full 21-test suite passed; four targeted checks passed after the final mobile and Low refinements. Details are in `reports/final-verification.md`.

Final real captures: `screenshots/phase4/`. Regression captures: `screenshots/phase3-regression/`. Earlier archives are preserved. Build output and failure artifacts are ignored by Git.

- `src/Scene.tsx`, `materials.ts`, `data.ts`: shared solar system, LOD, maps and facts.
- `src/flight/model.ts`, `rings.ts`: flight, missions and collision protection.
- `Spacecraft.tsx`, `FlightScene.tsx`: ship, cockpit, cameras and warp.
- `terrain.ts`, `SurfaceScene.tsx`: terrain and field records.
- `PilotMode.tsx`, `ExplorationHUD.tsx`, `pilot.css`, `phase3.css`: controls, responsive HUD and science archive.
- `tests/`: regressions, Phase 3 interactions and performance.

The final local project stops after Phase 4.
