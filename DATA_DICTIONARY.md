# Data dictionary

## Dataset

**Synthetic Data**. Aster Basin contains 6,144 modeled cells. Seed 20261226 is fixed in the UI. Rows in the CSV are ordered north to south, west to east within a row. Each row describes one cell with baseline and active scenario values. Local coordinates do not identify any real city. The CSV is UTF-8 with a header row.

| Field | Unit or type | Description |
| --- | --- | --- |
| `dataset` | Text | Provenance label, Synthetic Data |
| `seed` | Integer | Synthetic landscape seed |
| `cell_id` | Integer | Zero-based identifier `row_0 × 96 + col_0` |
| `row_0`, `col_0` | Integer | Cell row 0–63, column 0–95 |
| `easting_m`, `northing_m` | m | Local cell centre measured from southwest grid corner |
| `cell_area_m2` | m² | 10,000 m² for every cell |
| `land_use` | Category | `core`, `residential`, `industrial`, `park`, `water`, or `fringe` |
| `baseline_surface_c`, `scenario_surface_c` | °C | Surface temperature computed independently for the baseline and working scenario |
| `delta_surface_c` | °C | Scenario minus baseline surface temperature |
| `baseline_hot_land`, `scenario_hot_land` | 0 or 1 | One for eligible land at or above the hot threshold. Water is zero |
| `baseline_veg_fraction`, `scenario_veg_fraction` | fraction | Vegetation proportion of cell area |
| `baseline_impervious_fraction`, `scenario_impervious_fraction` | fraction | Impervious proportion, including building footprint |
| `baseline_building_fraction`, `scenario_building_fraction` | fraction | Building footprint divided by whole cell area |
| `baseline_albedo_fraction`, `scenario_albedo_fraction` | fraction | Effective shortwave reflectance |
| `scope` | Category | Requested target `developed`, `land`, `core`, `residential`, `industrial`, `park`, or `fringe` |
| `requested_veg_pp`, `requested_building_pp`, `requested_impervious_pp`, `requested_albedo_pp` | percentage points | Slider inputs, repeated per row. Compare actual fractions for realized changes after scope and bounds |
| `hot_threshold_c` | °C | Illustrative land surface threshold of 48 °C |

CSV values have six decimal places for temperatures and fractions. Flags use the unrounded temperature. A temperature extremely close to the threshold could round to the displayed cutoff while its flag retains the original classification.

## Aggregates and display

- Mean, P95 and hot land proportion are computed over land only. Water is shown on maps, has estimated surface temperature and appears as a separate land-use group.
- UI cover values are shown as percentages. A change from 25% to 35% is +10 percentage points.
- The analysis report follows the active scenario. The planning treatment map visualizes benchmark locations on the fixed baseline. It does not replace the working scenario or alter its exports.
