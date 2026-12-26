# Release test report

**Run date** — 26 December 2026.  
**Environment** — Windows, Node.js 24.19.0, headless Chrome 159.0.8154.113. Desktop viewport 1440 × 900 CSS pixels. Mobile emulation 390 × 844 CSS pixels with touch enabled.

## Numerical tests passed

| Check | Observed result |
| --- | --- |
| Fixed seed and grid identity | All 6,144 cells regenerated identically. A second seed produced a different grid. Six classes were present and cell IDs reconciled with row and column. |
| Boundary and solver checks | All 16 slider corners in each of seven land scopes passed coverage bounds and the bisection sign check. Absolute energy residuals stayed below 10⁻⁶ W/m² at these settings. Water and the checked out-of-scope classes remained unchanged. |
| Independent numerical sample | A sample cell’s computed root satisfied a separately evaluated balance within 10⁻⁶ W/m². |
| Ordering, identity and sensitivity | Default output matched the baseline. Developed class means, park and water followed the expected ordering for the inputs. The four one-at-a-time test moves cooled the mean in this baseline. Step reversal was exercised at the bounds. |
| Statistical totals and hotspot connectivity | The land histogram and connected-component counts reconciled with 5,790 land cells and 1,125 hot land cells. Diagonally touching hot cells were recognized as separate components. |
| Equal-area allocation | Both plans converted 0.432 km² in 360 distinct cells per plan, preserving footprint, albedo and water. The two layouts selected different cells and produced different aggregate responses. |

Six test cases passed. Numeric checks verify model implementation under its assumptions.

## Browser integration checks passed

- Opened the delivered index.html through a file URL with browser network emulation offline. Confirmed default results and Synthetic Data label. Observed zero HTTP(S) requests from the page and zero captured page runtime exceptions, console warnings/errors or error-level page log entries.
- Rendered five distinct layer rasters, selected the baseline view, exercised cell inspection by pointer and keyboard, and verified the working view and side-by-side comparison.
- Moved each slider with keyboard input, changed intervention area, used all three presets, and restored the default. Corrected a preset highlight issue found when preserving a nondefault intervention scope, then reran the checks successfully.
- Opened the analysis and methodology views, checked the statistical table sizes and graph render, exercised both greening overlay controls, checked the no-hotspots state, and used the hotspot controls to highlight a peak cell on the map.
- Downloaded the 6,144-row CSV and compared every row’s ID, synthetic label, baseline and scenario temperatures and active hotspot flag with model computations. Downloaded and opened the HTML report offline and verified its displayed output and embedded map.
- Switched between English and Simplified Chinese, used emulated touch to select a cell, and checked that the mobile simulator, analysis and planning pages had no document-wide horizontal overflow. Data tables can scroll within their containers.
- Captured five PNGs from the running pages. Reviewed the map, comparison, statistics, hotspot planning and mobile layout. The mobile capture was refreshed after removing a transient download message on language switches.

## Example regression values

| Run | Mean land surface °C | Hot land share | Land surface P95 °C |
| --- | ---: | ---: | ---: |
| Baseline | 42.677 | 19.430% | 53.012 |
| Combined preset, developed districts | 38.552 | 0.000% | 44.711 |

These are deterministic synthetic outputs. The benchmark does not estimate predictive error.

## Not verified

- Real observations, field performance, site-specific retrofit results or health outcomes.
- Physical phones, Safari, Firefox or Edge, and complete screen-reader conformance.
- Browser print-to-PDF layouts across devices.
- GitHub Pages deployment, the signed-in competition submission form, uploads, organizer eligibility decisions or acceptance.

## Reproduce

From the extracted project folder, run:

~~~powershell
node tools/build.js
node --test tests/model.test.js
node tests/browser.cjs
~~~

The browser checks use an installed Chromium browser and a temporary test profile. On machines with a different executable path, set URBANHEAT_CHROME to the full path. This restricted Windows workspace needed URBANHEAT_TEST_ISOLATED=1 to start the headless instance inside the host sandbox. The check then ran against local files with offline network emulation. The optional --screenshots argument refreshes the five delivered captures.
