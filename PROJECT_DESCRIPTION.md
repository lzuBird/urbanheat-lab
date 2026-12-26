# UrbanHeat Lab

**Full title** — UrbanHeat Lab — Interactive Urban Heat Island Simulation and Spatial Analysis Platform  
**Tagline** — Explore urban surface heat, compare cooling scenarios, and test where equal-area greening has the greatest modeled effect.

## Inspiration

Urban thermal maps show where different surfaces are hot. Planning also requires a way to ask how a particular change would affect the pattern and where to allocate a limited intervention. UrbanHeat Lab turns that question into a reproducible experiment in a fictional city, where assumptions, inputs and outputs are visible.

## What it does

The simulator displays a 6,144-cell city with a centre, residential and industrial areas, parks, a river, a lake and a green fringe. Users can inspect individual cells, move between land-cover layers, and compare baseline and scenario surface temperatures on a fixed color scale. Four controls change vegetation, building footprint, impervious cover and albedo across selected districts. The app computes temperature distributions, land-use means, vegetation–temperature correlation, and local parameter sensitivity. It identifies connected hot areas and compares equal-area greening strategies, with CSV and standalone HTML exports.

## How we built it

A dependency-free JavaScript model generates Aster Basin with a fixed seed and spatially structured land-cover priors. HTML, CSS and Canvas render the bilingual workspace, maps and charts. A small Node.js build script packages source into a single HTML file that runs offline. The runtime makes its calculations on the user’s device.

## Challenges

Land-cover changes must respect shared space. Building footprint counts toward impervious cover, and the vegetation and impervious fractions cannot exceed the cell area. Ordered constraints make these relations explicit, even at slider extremes. Another challenge was making allocation comparisons fair. Both greening plans get exactly the same conversion budget and baseline forcing, so the interaction isolates the effect of allocating treatments to different cells within the model.

## Accomplishments

In the fixed-seed example, the combined preset for developed districts reduced modeled mean land surface temperature from 42.68 °C to 38.55 °C. The land share at or above the illustrative 48 °C threshold changed from 19.43% to 0%. In the separate equal-area experiment, converting 0.432 km² in each plan yielded mean changes of −0.147 °C for hottest-first and −0.141 °C for dispersed greening. The modeled hot-land share changed by 0.000 and −0.225 percentage points, respectively. Different goals therefore favor different spatial allocations in this experiment.

The release includes a fully offline build, mobile-responsive views, both language modes, documentation, numerical tests, and real browser captures. The included test report records the scope of verification.

## Scientific methodology

The steady daytime model balances absorbed shortwave and net longwave radiation against latent cooling, heat uptake and sensible exchange, with a building-related heat source. A bracketed bisection solver returns the surface temperature for each cell. Uniform reference air temperature, incoming radiation and illustrative parameter values are held constant across scenarios. Area shares use equal-area land cells. Local sensitivity changes one requested value at a time within the active scope. Numerical checks cover residuals, feasible cover fractions, all slider corners, and hotspot and treatment accounting. Scientific background and coefficient definitions are recorded in METHODOLOGY.md.

## Limitations

The synthetic data and illustrative coefficients encode model assumptions. No measured city, calibrated forecast, air-temperature estimate or real-world causal effect is represented. Weather evolves neither in time nor across the grid. The model does not resolve wind advection, urban-canyon radiation, soil moisture or social vulnerability. The example threshold supports scenario comparison and has no health-standard interpretation.

## What's next

Evaluate the model against quality-screened satellite surface temperature and independent land-cover and weather data, use spatial and temporal holdouts, and report errors and parameter uncertainty. For planning, layer in feasibility, canopy establishment, irrigation constraints, costs and population exposure before interpreting outcomes for real locations.

## Built with

HTML5, CSS, JavaScript, Canvas API, Node.js development tools, raster spatial analysis, bisection and numerical energy-balance modeling.

## AI disclosure

OpenAI Codex was used to generate and revise the implementation, numerical experiments, tests and documentation from the project brief. Browser captures and test outputs came from executing the software. See AI_DISCLOSURE.md for details.
