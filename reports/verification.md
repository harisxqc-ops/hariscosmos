# Phase 3 verification

Verified locally against the production build, extending `922911d`.

## Results

- `npm run build`: passed TypeScript and Vite production compilation. JavaScript 1,267.06 kB / 349.34 kB gzip; CSS 37.67 kB / 8.84 kB gzip. Vite's non-blocking bundle-size warning remains.
- `npm test`: full 18-test run passed with no failed tests. Original 11 retained, six Phase 3 tests added, plus one performance measurement. The final Playwright run state reported `passed` with an empty failure list.
- `git diff --check`: passed.

The original suite covers Observatory selection, movement, camera orbit/zoom, touch/pinch, fallback, reduced motion, swept collision/recovery, all source/destination warp routes (now 100 with Moon), legacy Saturn mission, scanning/persistence, actual keyboard/mouse flight, boost/brake, chase/cockpit switching, reset, mobile controls and denied/malformed storage.

New checks cover tilted band collision versus unobstructed gap transit; blocked unsafe landing; Moon and Mars descent, actual walking, timed surveys, samples, takeoff, mission completion and persistent facts after reload; manual Saturn gap crossing and timed stopped scanning; previously paused log/handbook closure, held-key recovery, cancelled pointer input, blur/tab handling and reset; a mobile lunar mission including touch braking, survey/sample/takeoff at 390×844 and 375×667. Headless tab visibility is supplemented by explicit blur-event testing because window managers differ.

Actual screenshots reviewed: `screenshots/phase3/cockpit.png`, `lunar-terrain.png`, `mars-terrain.png`, `saturn-gap.png`, `mobile-moon.png`, `mobile-compact.png`. Regression captures are under `screenshots/phase3-regression/`. Five PNG modifications already present when this work began were preserved as found and included in the checkpoint; earlier Phase 2 captures were not overwritten.

## Local Low-quality performance

PC reports AMD Radeon HD 8490, 1 GB, driver 15.201.1151.1008. **Default headless Edge selected ANGLE SwiftShader, not the Radeon hardware renderer.** The measurements below are real on this PC, but do not establish hardware-accelerated GPU performance or physical-phone performance.

1440×960 viewport, 900×600 drawing buffer, 89 requestAnimationFrame intervals after warmup per scene:

| Scene | Average FPS | Median frame | 95th percentile | Draw calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Space, Low | 28.6 | 33.3 ms | 50.0 ms | 53 | 11,256 |
| Moon, Low | 26.2 | 33.3 ms | 50.1 ms | 7 | 18,500 |

Raw measurements and renderer string: `performance.json`. These are short stationary samples, not a long soak test. The standard regression suite deliberately forces SwiftShader; the performance test does not force it. Low-mode pixel/shadow/shader reductions and bounded simulation substeps resolved the initially observed slow descent under software rendering. Balanced/High FPS has not been benchmarked.

## Exact scope and remaining improvements

Playable: both existing modes, original Saturn round trip, detailed original ship/live cockpit, enhanced procedural planets/rings/clouds, warp and orbit assistance, Moon/Mars guided landing and local walking, action-driven fieldwork and takeoff, actual tilted-band ring protection, manual gap expedition, optional arcade attraction, persistent cited science and revised mobile HUD/input recovery.

Limitations: surface entry uses a short fade into one bounded training patch per destination; no global terrain streaming or arbitrary landing. Moon/Mars reuse a generator with variation, and contain one landmark/sample each. Atmosphere and lighting are approximations; no physical scattering or astronomical-scale dynamics. Ring gaps are intentionally widened, particles omitted. The cockpit/ship and textures remain procedural game art rather than photoreal assets. Low sacrifices shadows and resolution. Hardware-accelerated Radeon performance, physical phones, long-session memory stability and Balanced/High frame rates still need dedicated validation. Existing bundle-size warning remains.

No deployment, push, backend, remote runtime service, paid API or account integration was performed. Work stops after Phase 3.
