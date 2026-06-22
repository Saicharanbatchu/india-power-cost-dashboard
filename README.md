# ⚡ Indian Power Plant Cost Dashboard

An interactive, single-page web dashboard that visualises **fixed and variable
electricity-generation costs** across India — broken down by plant location, fuel
type, sector, ownership and commissioning vintage.

Built by **Batchu Sai Charan**.

> The figures in this build are **illustrative sample values**. The data *structure*
> faithfully mirrors a CEA / ICED (NITI Aayog) power-purchase dataset, so every
> layout, calculation and interaction behaves exactly as it would with production
> data — only the underlying numbers, plant names and coordinates are synthetic.
> To make it real, drop genuine records into `js/plants-data.js` (format documented
> below) and everything else just works.

---

## Table of contents

- [What is this project?](#what-is-this-project)
- [Why does it exist?](#why-does-it-exist)
- [What does it show?](#what-does-it-show)
  - [The map](#1-the-state-cost-map)
  - [The filter strip](#2-the-filter-strip)
  - [KPI tiles](#3-kpi-tiles)
  - [Cost-over-time chart](#4-fixed--variable-cost-over-time)
  - [Supply curve](#5-supply-curve)
  - [Plants-in-view table](#6-plants-in-view-table)
  - [Exports](#7-exports)
- [How it works under the hood](#how-it-works-under-the-hood)
- [Key concepts & how the numbers are calculated](#key-concepts--how-the-numbers-are-calculated)
- [Project structure](#project-structure)
- [Tech stack](#tech-stack)
- [Running the project locally](#running-the-project-locally)
- [Cloning the repository](#cloning-the-repository)
- [Deploying it](#deploying-it)
- [Swapping in real data](#swapping-in-real-data)
- [Troubleshooting](#troubleshooting)
- [Roadmap ideas](#roadmap-ideas)
- [Sources & credits](#sources--credits)

---

## What is this project?

The **Indian Power Plant Cost Dashboard** is a self-contained, browser-based analytics
tool for exploring the economics of power generation in India. It puts a map of the
country, a set of interactive filters, key-performance tiles, two analytical charts and
a sortable data table on a single screen — all wired together so that changing any one
control instantly updates every other view.

There is **no backend, no database and no build step**. The entire application runs in
the browser from three plain JavaScript files plus a stylesheet. The data ships embedded
as JavaScript globals, which means you can literally double-click the HTML file and it
works offline (the only thing fetched from the network is the mapping/charting libraries
and the web fonts, served from CDNs).

It currently visualises **95 sample power-plant records** across Indian states, each with
**six years** of cost history (`2019-20` through `2024-25`) covering seven fuel types:
Coal, Gas/oil, Hydro, Solar, Wind, Biomass and Nuclear.

---

## Why does it exist?

Power-purchase cost data in India is published by bodies like the **CEA** (Central
Electricity Authority) and surfaced through **ICED** (India Climate & Energy Dashboard,
NITI Aayog). That data is rich but hard to *feel* — it lives in spreadsheets and API
responses, not in a form where you can quickly answer questions like:

- *Which states have the most expensive electricity, and why?*
- *How has the fixed-vs-variable cost split shifted over the last six years?*
- *If I stack every plant from cheapest to most expensive, what does the supply curve
  look like — and where does the costly tail begin?*
- *What does the cost picture look like if I only consider, say, private coal plants
  commissioned after 2010?*

This dashboard exists to make those questions answerable in **seconds, visually**. It is
designed as a clean, presentation-ready analytics surface that an analyst, student or
policy reader can drive without any technical knowledge — and that a developer can fork,
point at real data, and ship.

---

## What does it show?

The interface is one continuous page with the following regions, all kept in sync.

### 1. The state cost map

A **Leaflet** map of India rendered as a **choropleth**: each state is shaded by its
**capacity-weighted average total cost** (₹/kWh).

- **Lighter fill = lower average cost**, **darker fill = higher** (a green sequential
  colour ramp). The colour scale is anchored to the full dataset, so a shade *means the
  same thing* no matter how you filter — states don't change colour identity just because
  you narrowed the view.
- **Plant markers** are drawn on top as circles: **radius scales with installed MW**, and
  **colour encodes fuel type** (see the fuel legend below the map).
- **Hover** a marker for a tooltip with the plant name, fuel, capacity and total cost.
- **Click a state** to drill into it — the map zooms to that state, and every other panel
  (tiles, charts, table) re-scopes to its plants.
- **Click a marker** to inspect a single plant — the whole dashboard focuses on it.
- **Reset zoom** returns to the national or current-state view.

### 2. The filter strip

A row of controls that defines which plants are "in play". Changing any of them
recomputes the whole dashboard live:

| Filter | What it does |
| --- | --- |
| **State** | Restrict to one state (or *All states*). |
| **Fuel** | Coal, Gas/oil, Hydro, Solar, Wind, Biomass, Nuclear. |
| **Sector** | Central, State or Private. |
| **Ownership** | The operating entity (e.g. NTPC, a state genco, a private IPP). |
| **Vintage** | A dual-handle slider over commissioning years. |
| **Cost threshold** | Hide plants whose total cost exceeds a ₹/kWh ceiling. |
| **Cost year** | Which year's cost figures to display (`2019-20` … `2024-25`). |
| **Reset** | Clear every filter and return to the national view. |

A live **record counter** in the header shows how many plants currently pass the filters.

### 3. KPI tiles

Six summary tiles for the current selection (national, a single state, or a single plant):

- **Total cost** (₹/kWh) — capacity-weighted average
- **Fixed cost** (₹/kWh)
- **Variable cost** (₹/kWh)
- **Capacity** — total installed MW/GW (auto-switches units)
- **Lead fuel** — the fuel with the largest capacity share, plus its % share
- **Plants** — number of plants in the current selection

When a single plant is selected, the tiles show that plant's own figures instead of an
average.

### 4. Fixed & variable cost over time

A **stacked bar chart** (Chart.js) showing, for every year in the dataset, the
capacity-weighted **fixed cost** (lower segment) and **variable cost** (upper segment) of
the current selection. This is where the year-on-year story lives — e.g. variable costs
climbing while fixed costs stay flat. Exportable as CSV or PNG.

### 5. Supply curve

A classic **merit-order / supply curve**: every plant in the current scope is ordered from
cheapest to most expensive total cost and plotted as a step line against **cumulative
installed capacity (MW)** on the x-axis. This shows how much cheap capacity exists before
costs start to rise, and how long the expensive tail runs.

A **"Focus Y-axis"** toggle clips the chart to the 90th percentile of cost so the bulk of
the curve isn't squashed by a few very expensive outliers. (The full data is always kept
in the CSV export regardless of the toggle.)

### 6. Plants-in-view table

A sortable table of every plant in the current scope, with columns for plant name, state,
fuel, sector, ownership, vintage, MW, fixed/variable/total cost and location. Click any
**column header** to sort; click any **row** to select that plant and chart it across all
years. Coordinates flagged as approximate are marked with a `≈`.

### 7. Exports

- **CSV** — export the filtered plant rows (with cumulative capacity) or the
  cost-over-time series.
- **PNG** — export either chart as an image, ready to drop into a slide or report.

---

## How it works under the hood

The dashboard is a single immediately-invoked function in [`js/app.js`](js/app.js). The
data flow is deliberately simple and unidirectional:

```
        user changes a filter / clicks the map
                       │
                       ▼
              filters / selection state
                       │
                       ▼
                  recompute()
        ┌──────────────┼───────────────┬───────────────┬──────────────┐
        ▼              ▼               ▼               ▼              ▼
  recolor states   draw markers    KPI tiles     time + supply     table
                                                    charts
```

- `passes(plant)` decides whether a plant clears the filter strip.
- `filteredAll()` is every plant that passes; `scopePlants()` narrows that further to the
  selected state if one is active.
- `recompute()` is the single orchestrator — any interaction ends by calling it, and it
  refreshes the record count, map colours, markers, tiles, both charts and the table in
  one pass. This keeps every view guaranteed-consistent with no manual syncing.

---

## Key concepts & how the numbers are calculated

- **Capacity-weighted averages.** Every "average cost" you see is weighted by installed MW,
  not a plain mean — a 2,600 MW plant moves the average far more than a 50 MW one. This is
  the standard way to summarise generation cost for a region.
- **Stable colour domain.** The map's colour scale is computed once from the full dataset's
  per-state averages, so colours stay comparable across any filter combination.
- **Lead fuel.** Determined by which fuel holds the most installed capacity in the current
  selection (not by plant count), reported with its capacity share.
- **Supply curve cumulative capacity.** Plants are sorted by ascending total cost; each
  plant's MW is added to a running total to produce the x-axis position, giving the
  characteristic stepped merit-order shape.
- **Per-year cost record.** Each plant carries a `series` keyed by financial year, each with
  fixed cost (`fc`), variable cost (`vc`) and `total`. The "Cost year" filter picks which
  year feeds the map, tiles, supply curve and table.

---

## Project structure

```
india-power-cost-dashboard/
├── index.html              # Page markup + CDN library tags
├── styles.css              # All styling and design tokens
├── README.md               # This file
├── js/
│   ├── app.js              # Map, filters, charts, table, exports — all the logic
│   ├── plants-data.js      # window.PLANTS + window.COST_YEARS  ← EDIT THIS for real data
│   └── india-states.js     # window.INDIA_STATES (state boundary GeoJSON)
└── data/                   # Standalone JSON copies (if you prefer fetch-based loading)
    ├── plants.json
    ├── india_states.geojson
    └── state_centroids.json
```

> The `js/*.js` data files are what the app actually loads (as global variables, so it
> works straight off the filesystem). The `data/*.json` files are clean source copies you
> can use if you'd rather refactor the app to `fetch()` data over HTTP instead.

---

## Tech stack

- **HTML5 + vanilla JavaScript** — no framework, no bundler, no transpiler.
- **[Leaflet 1.9.4](https://leafletjs.com/)** — the interactive map and choropleth.
- **[Chart.js 4](https://www.chartjs.org/)** — the cost-over-time and supply-curve charts.
- **CSS custom properties** — design tokens for a clean, consistent look.
- **Google Fonts** — Inter (UI) and IBM Plex Mono (numbers).

Leaflet, Chart.js and the fonts are loaded from public CDNs, so an internet connection is
needed for the map and charts to render. Everything else is local.

---

## Running the project locally

This is a **static site**, so "running" it just means getting the files in front of a
browser. Pick whichever option suits you.

### Option A — just open the file (zero setup)

Because the data is embedded as JavaScript globals, the site works directly from disk.

1. Open the `india-power-cost-dashboard` folder.
2. **Double-click `index.html`** (or right-click → *Open with* → your browser).

That's it. The map and charts will load from their CDNs as long as you're online.

### Option B — serve it over a local HTTP server (recommended)

Serving over `http://localhost` avoids any `file://` quirks and is closer to how it will
behave when deployed. Use any one of these:

**Python (if installed):**

```bash
# from inside the india-power-cost-dashboard folder
python -m http.server 8000
# then open http://localhost:8000
```

**Node.js (if installed):**

```bash
npx serve .          # or:  npx http-server -p 8000
# then open the URL it prints
```

**VS Code — Live Server extension (best for editing):**

1. Open the folder in VS Code.
2. Install the **Live Server** extension.
3. Right-click `index.html` → **Open with Live Server**.
   It auto-reloads the page every time you save a file.

**Windows PowerShell (no Python/Node needed):**

This repo includes a tiny zero-dependency static server, `serve.ps1`, that uses the
built-in .NET `HttpListener`. From the repository root:

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1 -Port 8000
# then open http://localhost:8000
```

(It serves the folder it lives in by default; pass `-Port` to change the port or
`-Root` to serve a different directory.)

---

## Cloning the repository

If the project lives in a Git repository, grab it like this:

```bash
# 1. Clone
git clone <repository-url>

# 2. Enter the project
cd india-power-cost-dashboard

# 3. Run it using any option from the section above, e.g.:
python -m http.server 8000
#   ...then open http://localhost:8000

# (No npm install, no build — there are no dependencies to fetch.)
```

If you downloaded the project as a ZIP instead, just extract it and follow the
[Running the project locally](#running-the-project-locally) steps — there's nothing to
install.

---

## Deploying it

Because it's fully static, it deploys anywhere that serves files.

**Vercel (no configuration):**

```bash
npm i -g vercel
vercel        # run from inside the project folder, accept the defaults
```

Or drag the folder onto the Vercel dashboard. Framework preset = **Other**, build command
= **none**, output directory = **root**.

**GitHub Pages / Netlify / Cloudflare Pages / any S3 bucket:** point them at the project
folder with no build command. The site is the files themselves.

---

## Swapping in real data

Everything the app draws comes from [`js/plants-data.js`](js/plants-data.js), which defines
two globals: `window.PLANTS` (an array of plant records) and `window.COST_YEARS` (the list
of financial years). Each plant looks like this:

```js
{
  id: 0,
  name: "Korba TPS",
  state: "Chhattisgarh",     // MUST match a state name in india-states.js
  fuel: "Coal",               // Coal | Gas/oil | Hydro | Solar | Wind | Biomass | Nuclear
  sector: "Central",          // Central | State | Private
  ownership: "NTPC",
  vintage: 2008,              // commissioning year
  mw: 2600,                   // installed capacity (MW)
  lat: 22.35, lon: 82.68,     // map position
  approx: false,              // true => coordinate is approximate (shows ≈ in the table)
  series: {                   // per-year cost in ₹/kWh
    "2019-20": { fc: 1.10, vc: 2.30, total: 3.40 },
    // ...one entry per year...
    "2024-25": { fc: 1.14, vc: 2.62, total: 3.76 }
  }
}
```

Rules to keep it working:

- **`state` strings must exactly match** `properties.state` in `js/india-states.js`,
  otherwise the choropleth can't colour that state.
- The **keys inside each `series`** should match the entries in `window.COST_YEARS`.
- **`fuel`** should be one of the seven recognised fuel types (so it gets a legend colour).
- `fc + vc` should equal `total` for each year.

Update `window.COST_YEARS` if your data covers a different set of years — the year dropdown,
the time chart and all the per-year logic read from it automatically.

---

## Troubleshooting

- **Map area is blank / charts don't appear.** You're probably offline or a CDN is blocked.
  Leaflet, Chart.js and the fonts load from the network — check your connection or your
  ad/script blocker.
- **A state isn't shaded.** Its `state` string in `plants-data.js` doesn't match the GeoJSON
  property name. Fix the spelling to match `js/india-states.js`.
- **Nothing shows for a filter combination.** That combination simply has no matching plants
  — the table will say so. Hit **Reset**.
- **`file://` looks slightly off.** Serve it over `http://localhost` (Option B) instead.

---

## Roadmap ideas

- Wire the app to load `data/*.json` via `fetch()` instead of embedded globals.
- Add a basemap tile layer behind the choropleth for geographic context.
- Per-fuel and per-sector stacked breakdowns in the time chart.
- URL-encoded filter state so a particular view can be shared by link.
- Plant-level cost decomposition (capital, O&M, fuel) when the data supports it.

---

## Sources & credits

- **Cost data structure:** modelled after the **ICED / NITI Aayog** power-purchase API and
  the ICED plant master, plus **CEA** classifications. (Values in this build are
  illustrative samples.)
- **Boundaries:** open district-level India GeoJSON
  (`udit-001/india-maps-data`), dissolved to state level and simplified.
- **Libraries:** Leaflet 1.9.4 and Chart.js 4, both via CDN.

Developed by **Batchu Sai Charan**.
