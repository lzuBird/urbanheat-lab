# UrbanHeat Lab

**Interactive Urban Heat Island Simulation and Spatial Analysis Platform**  
城市热岛效应交互式模拟与空间分析平台

UrbanHeat Lab is an offline scientific workspace for exploring how land cover and surface reflectivity affect **modeled daytime land surface temperature**. Its fictional test city, Aster Basin, is explicitly labeled **Synthetic Data**.

## Run

1. Extract the project ZIP.
2. Open `index.html` in Chrome, Edge, or another modern browser with JavaScript enabled. The delivered app was exercised in Chrome. Double-clicking the file is sufficient.
3. For a quick demonstration, choose **Combined**, then **Side by side** or **Change**. Click a cell to see both temperatures and cover values. Use **Analysis** for the distributions and sensitivity table and **Planning** to locate hot clusters and compare two equal-area greening layouts.

The standalone HTML contains all application code and visual rendering. No installation, network, credentials, database, or runtime packages are needed. Scientific references are optional links.

## Explore and export

- Inspect temperature, temperature change, vegetation, impervious cover and land use. Baseline and scenario use identical color scales. Arrow keys inspect cells when a map has keyboard focus.
- Adjust four land-surface parameters in developed districts, all land, or one land-use class. Presets act in the selected area. Restore Baseline resets sliders and intervention area.
- Compare land mean surface temperature, land share at or above **48 °C**, and nearest-rank P95. Water is excluded from land metrics.
- Compare equally sized greening interventions, reveal treatment sites and jump to the hottest cell of each of up to eight leading clusters.
- Download a cell-level CSV and a standalone HTML analysis report. Open the downloaded report in a browser to read it or use the browser print dialog to save a PDF.

## Develop and verify

Run from the project directory with Node.js 18 or later. There are no package dependencies. Release checks used Node.js 24.

```text
node tools/build.js
node --test tests/model.test.js
```

| Path | Purpose |
| --- | --- |
| `index.html` | Release entry point, also suitable for static hosting |
| `src/model.js` | Seeded landscape, energy balance, numerical solver and grid analytics |
| `src/strings.js` | English and Simplified Chinese text |
| `src/graphics.js` | Canvas raster maps and statistical charts |
| `src/app.js` | State, interaction, reporting and downloads |
| `src/page.html`, `src/styles.css` | Page structure and responsive styling |
| `tools/build.js`, `tests/model.test.js` | Standalone build and science checks |
| `screenshots/` | PNG captures of the running app |

The model is an illustrative energy-balance experiment. Air temperature is a fixed forcing. Synthetic patterns and numerical checks support internal reproducibility. Observational calibration, causality, and real-world predictive accuracy remain outside the model’s scope.

See [Methodology](METHODOLOGY.md), [Data Dictionary](DATA_DICTIONARY.md), [Test Report](TEST_REPORT.md), [Competition Story](PROJECT_DESCRIPTION.md), [AI Disclosure](AI_DISCLOSURE.md) and the [Chinese Submission Guide](SUBMISSION_GUIDE.md).
