# Scientific methodology

## Objective and spatial domain

UrbanHeat Lab tests how **modeled daytime surface temperature** responds when surface properties change under the same meteorological forcing. Its urban core and vegetated fringe produce a synthetic urban–fringe contrast within the grid. The fringe is a model land-use class, with no measured rural reference or geographic identity.

Aster Basin is a 96-column × 64-row equal-area raster. A cell is 100 m × 100 m conceptually, so the 6,144 cells span 9.6 × 6.4 km. The origin is the southwest grid corner. E and N refer to a local Cartesian plane with no geographic CRS. Cell centre coordinates are (100(x+0.5), 100(64-y-0.5)) metres for zero-based column (x) and north-to-south row (y).

## Reproducible synthetic geography

A 32-bit linear congruential generator with multiplier 1664525, increment 1013904223 and default seed 20261226 produces a coarse noise grid and cell-level grain. Smooth interpolation supplies spatial correlation. Analyst-defined ellipses and a sinusoidal river generate the dense centre, industrial district, linked residential fabric, parks, fringe, river and lake. Class membership is resolved in this order: water, park, industrial, centre, fringe, residential. A stylized road grid mildly increases imperviousness.

| Class | Nominal vegetation | Nominal impervious | Nominal building | Nominal albedo |
| --- | ---: | ---: | ---: | ---: |
| City centre | 0.10 | 0.88 | 0.53 | 0.16 |
| Residential | 0.32 | 0.59 | 0.29 | 0.21 |
| Industrial | 0.085 | 0.88 | 0.46 | 0.17 |
| Park | 0.77 | 0.12 | 0.025 | 0.19 |
| Water | 0 | 0 | 0 | 0.08 |
| Green fringe | 0.63 | 0.20 | 0.065 | 0.22 |

These are design priors. Shared spatial noise raises imperviousness and depresses vegetation in the same places. Building footprint is a subset of impervious cover. On land, the remaining fraction describes open permeable cover. Water uses a separate parameterization. No observed inputs enter the experiment.

## Surface energy balance

Solve the residual below for (T_s) in °C. Only the fourth-power radiation term uses absolute temperature.

```text
F(Ts) = (1 − α) S↓ (1 − 0.22 v)
        + ε [L↓ − σ (Ts + 273.15)⁴]
        + QF − LE − G − h (Ts − Ta) = 0
```

For land, let (v) be vegetation, (p) impervious cover, (b) building footprint, and (o = 1-v-p) open cover. Let (α) be effective surface albedo.

| Term | Implemented assumption | Units |
| --- | --- | --- |
| (S↓), (L↓), (T_a) | 760 incident shortwave, 395 downwelling longwave, 30 reference air temperature for all cells | W/m², W/m², °C |
| (σ) | Stefan–Boltzmann constant 5.670374419 × 10⁻⁸ | W m⁻² K⁻⁴ |
| (ε) | Land 0.94p + 0.98v + 0.96o. Water 0.985 | dimensionless |
| 0.22v | Fractional reduction in effective incident shortwave from vegetation shading | dimensionless |
| (LE) | Land 22p + 325v + 83o. Water 365 | W/m² |
| (G) | Positive daytime heat uptake. Land 95p + 38v + 65o. Water 225 | W/m² |
| (Q_F) | Building-linked heat source 45b. Water zero | W/m² |
| (h) | Effective sensible exchange coefficient. Land 15 − 4b. Water 13 | W m⁻² K⁻¹ |

The separate shade and latent terms represent complementary cooling mechanisms. The parameterization adopts energy-balance structure and qualitative mechanisms from the sources below. Numerical inputs are illustrative choices made for a daytime experiment, with the exception of the physical constant. In particular, the independent fixed latent and storage terms approximate one state and do not react to changes in moisture, time of day or radiative forcing. The building term provides a simplified signal for heat release and effective exchange. It does not resolve building height or the competing effects of canyon geometry.

For physical temperatures the residual strictly decreases with (T_s), since its derivative is (-4 ε σ(T_s+273.15)^3-h). The 32-step bisection brackets the root on [−30, 115] °C. The final interval is about (3.4 × 10^{-8}) °C wide. That width measures numerical resolution only. The release tests check brackets and residuals across all slider corners and scopes.

## Scenarios and constraints

Sliders request changes in percentage points relative to the immutable baseline. For eligible cells the order is building footprint, impervious cover, vegetation, then albedo. Building is clamped to [0,1], impervious cover to [building,1], vegetation to [0,1−impervious], and albedo to [0.05,0.90]. Impervious area includes buildings. Changing a limit can affect another variable through these constraints. Requested changes and realized fractions are exported separately. Water is unchanged. Region classifications remain fixed for comparisons. 

## Statistics and planning

- Equal-area land cells contribute equally to the mean, nearest-rank 95th percentile and share at or above 48 °C. This threshold is an illustrative analytical cutoff for the synthetic land surface. It carries no implication about air temperature or human heat stress.
- Histograms use fixed 3 °C intervals with end bins absorbing underflow and overflow. The scatter plots every fifth land cell in row-major order and reports Pearson r over **all** active land cells. Groups include water explicitly.
- One-at-a-time sensitivity requests +10 percentage points of vegetation or albedo, or −10 points of building footprint or impervious cover, at the current settings and in the current intervention area. The step is reversed at bounds. Reported changes are finite scenario differences after feasibility constraints.
- Hotspots are four-edge connected components of thresholded land. Components are ranked by area, then peak. The displayed area uses equal cell area. Delta is averaged across the same cells relative to their baseline temperatures.
- The planning benchmark evaluates two independent layouts from baseline. Eligible cells in the centre, industrial and residential classes have at least 0.12 non-building impervious fraction. Each plan selects up to 360 cells and converts exactly 0.12 per cell from non-building impervious cover to vegetation, preserving building footprint and albedo. Hottest-first ranks by baseline surface temperature. Dispersed uses systematic midpoint sampling across the row-major eligible list. Green-area budget is 0.432 km² for each strategy in the fixed seed. This is a simple experimental allocation, with no cost, tree survival, population or accessibility model.

## Limitations and next validation

The platform models surface temperature under one prescribed daytime forcing. Air temperature remains an input. The model omits weather evolution, inter-cell advection, terrain, humidity response, water availability, urban-canyon geometry and real-world calibration. Geographic patterns inherit generator assumptions, and correlation does not establish causality. Modeled magnitudes cannot be interpreted as real-city forecasts, retrofit guarantees, health effects, or validated accuracy.

A future empirical study could align cloud-screened Landsat surface temperature, vegetation cover, imperviousness, albedo and weather inputs on a real common grid. Separate calibration and held-out validation by date and spatial blocks, report bias and error with uncertainty, then examine calibration sensitivity. Any air-temperature evaluation would require independent sensor records and a distinct atmospheric model.

## Verified background sources

- U.S. Environmental Protection Agency. *What Are Heat Islands?* Background on surface versus atmospheric heat islands and surface mechanisms. [EPA overview](https://www.epa.gov/heatislands/what-are-heat-islands)
- U.S. Environmental Protection Agency. *Benefits of Trees and Vegetation.* Background on shading and evapotranspiration. [EPA vegetation guidance](https://www.epa.gov/heatislands/benefits-trees-and-vegetation)
- Oke, T. R. (1982). *The energetic basis of the urban heat island.* Quarterly Journal of the Royal Meteorological Society, 108(455), 1–24. Background on urban energy budgets. [Publisher record](https://doi.org/10.1002/qj.49710845502)
- National Institute of Standards and Technology. *2022 CODATA Recommended Values*, NIST SP 959. [Stefan–Boltzmann constant](https://physics.nist.gov/cuu/pdf/wallet_2022.pdf#page=1)
