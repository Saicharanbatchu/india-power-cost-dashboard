/* Indian power plant cost data — dashboard logic
   Developed by BATCHU SAI CHARAN
   All figures are illustrative sample values. */
(function () {
  'use strict';

  const PLANTS = window.PLANTS;
  const STATES_GEO = window.INDIA_STATES;
  const YEARS = window.COST_YEARS;
  const DEFAULT_YEAR = YEARS[YEARS.length - 1];

  const FUELS = ['Coal', 'Gas/oil', 'Hydro', 'Solar', 'Wind', 'Biomass', 'Nuclear'];
  const FUEL_COLOR = {
    'Coal': '#4b4b4b', 'Gas/oil': '#cf8030', 'Hydro': '#2f7fb5',
    'Solar': '#e6b53c', 'Wind': '#3fa07c', 'Biomass': '#7e9a37', 'Nuclear': '#9a59b6'
  };

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);
  const uniqueSorted = (arr) => Array.from(new Set(arr)).sort((a, b) => String(a).localeCompare(String(b)));
  const fmt = (x, dp) => (x == null || isNaN(x)) ? '\u2013' : Number(x).toFixed(dp);

  function valFor(p, year) {
    return p.series[year] || p.series[DEFAULT_YEAR];
  }
  // capacity-weighted average of a per-year metric over a plant list
  function wAvg(list, metric, year) {
    let num = 0, den = 0;
    list.forEach((p) => {
      const v = valFor(p, year)[metric];
      num += v * p.mw; den += p.mw;
    });
    return den ? num / den : null;
  }
  function leadFuel(list) {
    if (!list.length) return null;
    const cap = {};
    list.forEach((p) => { cap[p.fuel] = (cap[p.fuel] || 0) + p.mw; });
    let best = null, bv = -1;
    Object.keys(cap).forEach((f) => { if (cap[f] > bv) { bv = cap[f]; best = f; } });
    const total = Object.values(cap).reduce((a, b) => a + b, 0);
    return { fuel: best, share: total ? bv / total : 0 };
  }

  // sequential ramp light -> dark for state total-cost choropleth
  const RAMP = ['#eef6f2', '#cfe9dd', '#a7d6c2', '#74bca1', '#469a7e', '#26755f', '#0e5142'];
  function hexToRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rampColor(t) {
    t = Math.max(0, Math.min(1, t));
    const seg = t * (RAMP.length - 1);
    const i = Math.floor(seg), f = seg - i;
    if (i >= RAMP.length - 1) return RAMP[RAMP.length - 1];
    const a = hexToRgb(RAMP[i]), b = hexToRgb(RAMP[i + 1]);
    const c = a.map((v, k) => Math.round(v + (b[k] - v) * f));
    return 'rgb(' + c.join(',') + ')';
  }

  // ---------- state ----------
  const filters = {
    state: 'all', fuel: 'all', sector: 'all', owner: 'all',
    vintageMin: null, vintageMax: null, costMax: null, year: DEFAULT_YEAR
  };
  let selection = null; // null | {type:'state',state} | {type:'plant',id}
  let sortKey = 'total', sortDir = -1;

  // fixed colour domain from all-data state averages (so colour meaning is stable across filters)
  const stateAvgDomain = (function () {
    const byState = {};
    PLANTS.forEach((p) => { (byState[p.state] = byState[p.state] || []).push(p); });
    const avgs = Object.values(byState).map((l) => wAvg(l, 'total', DEFAULT_YEAR)).filter((v) => v != null);
    return [Math.min(...avgs), Math.max(...avgs)];
  })();

  // ---------- build filter controls ----------
  function fillSelect(el, values, allLabel) {
    el.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'all'; optAll.textContent = allLabel;
    el.appendChild(optAll);
    values.forEach((v) => {
      const o = document.createElement('option');
      o.value = v; o.textContent = v; el.appendChild(o);
    });
  }
  fillSelect($('fState'), uniqueSorted(PLANTS.map((p) => p.state)), 'All states');
  fillSelect($('fFuel'), FUELS.filter((f) => PLANTS.some((p) => p.fuel === f)), 'All fuels');
  fillSelect($('fSector'), uniqueSorted(PLANTS.map((p) => p.sector)), 'All sectors');
  fillSelect($('fOwner'), uniqueSorted(PLANTS.map((p) => p.ownership)), 'All owners');
  YEARS.forEach((y) => {
    const o = document.createElement('option');
    o.value = y; o.textContent = y; if (y === DEFAULT_YEAR) o.selected = true;
    $('fYear').appendChild(o);
  });

  const vMinAll = Math.min(...PLANTS.map((p) => p.vintage));
  const vMaxAll = Math.max(...PLANTS.map((p) => p.vintage));
  filters.vintageMin = vMinAll; filters.vintageMax = vMaxAll;
  const vMin = $('fVintageMin'), vMax = $('fVintageMax');
  [vMin, vMax].forEach((el) => { el.min = vMinAll; el.max = vMaxAll; el.step = 1; });
  vMin.value = vMinAll; vMax.value = vMaxAll;

  const costCeil = Math.ceil(Math.max(...PLANTS.map((p) => valFor(p, DEFAULT_YEAR).total)) * 10) / 10;
  const costFloor = Math.floor(Math.min(...PLANTS.map((p) => valFor(p, DEFAULT_YEAR).total)) * 10) / 10;
  filters.costMax = costCeil;
  const fCost = $('fCost');
  fCost.min = costFloor; fCost.max = costCeil; fCost.step = 0.1; fCost.value = costCeil;

  function syncReadouts() {
    $('vintageReadout').textContent = filters.vintageMin + '\u2013' + filters.vintageMax;
    $('costReadout').textContent = '\u2264 ' + filters.costMax.toFixed(1) + ' \u20B9/kWh';
  }

  // fuel legend
  $('fuelLegend').innerHTML = FUELS.map((f) =>
    '<span class="lg-item"><span class="lg-dot" style="background:' + FUEL_COLOR[f] + '"></span>' + f + '</span>'
  ).join('');
  $('costRamp').style.background = 'linear-gradient(90deg,' + RAMP.join(',') + ')';

  // ---------- core filtering ----------
  function passes(p) {
    if (filters.fuel !== 'all' && p.fuel !== filters.fuel) return false;
    if (filters.sector !== 'all' && p.sector !== filters.sector) return false;
    if (filters.owner !== 'all' && p.ownership !== filters.owner) return false;
    if (p.vintage < filters.vintageMin || p.vintage > filters.vintageMax) return false;
    if (valFor(p, filters.year).total > filters.costMax + 1e-9) return false;
    return true;
  }
  // plants passing the filter strip (ignores map state-selection)
  function filteredAll() { return PLANTS.filter(passes); }
  // plants in the active geographic scope (state selection narrows further)
  function scopePlants() {
    let list = filteredAll();
    if (filters.state !== 'all') list = list.filter((p) => p.state === filters.state);
    return list;
  }

  // ---------- map ----------
  const INDIA_BOUNDS = L.latLngBounds([[6.5, 68.0], [35.8, 97.6]]);
  const map = L.map('map', { zoomControl: true, attributionControl: true, minZoom: 4 });
  map.fitBounds(INDIA_BOUNDS);
  map.attributionControl.addAttribution('Tiles: none &middot; Boundaries: open GeoJSON &middot; Illustrative sample data');

  const stateLayers = {}; // name -> layer
  let stateAvgNow = {};    // name -> weighted total (current filters)

  function stateStyle(feature) {
    const name = feature.properties.state;
    const v = stateAvgNow[name];
    let fill = '#eceee9';
    if (v != null) {
      const t = (v - stateAvgDomain[0]) / (stateAvgDomain[1] - stateAvgDomain[0] || 1);
      fill = rampColor(t);
    }
    return { color: '#ffffff', weight: 1, fillColor: fill, fillOpacity: v == null ? 0.5 : 0.9 };
  }

  const geoLayer = L.geoJSON(STATES_GEO, {
    style: stateStyle,
    onEachFeature: function (feature, layer) {
      const name = feature.properties.state;
      stateLayers[name] = layer;
      layer.on('mouseover', function () { layer.setStyle({ weight: 2.2, color: '#5f6b62' }); layer.bringToFront(); });
      layer.on('mouseout', function () { geoLayer.resetStyle(layer); });
      layer.on('click', function () { selectState(name); });
    }
  }).addTo(map);

  const markerLayer = L.layerGroup().addTo(map);
  const markerById = {};

  function markerRadius(mw) { return Math.max(3.5, Math.min(18, Math.sqrt(mw) / 6 + 3)); }

  function drawMarkers(list) {
    markerLayer.clearLayers();
    for (const k in markerById) delete markerById[k];
    list.forEach((p) => {
      const v = valFor(p, filters.year);
      const m = L.circleMarker([p.lat, p.lon], {
        radius: markerRadius(p.mw),
        fillColor: FUEL_COLOR[p.fuel], color: '#ffffff', weight: 1, fillOpacity: 0.85
      });
      m.bindTooltip(
        '<b>' + p.name + '</b><br>' +
        '<span class="tip-row"><span class="tip-swatch" style="background:' + FUEL_COLOR[p.fuel] + '"></span>' +
        p.fuel + ' &middot; ' + p.mw + ' MW</span><br>' +
        '<span class="tip-row">Total ' + v.total.toFixed(2) + ' \u20B9/kWh</span>',
        { className: 'plant-tip', direction: 'top' }
      );
      m.on('click', function (e) { L.DomEvent.stopPropagation(e); selectPlant(p.id); });
      m.addTo(markerLayer);
      markerById[p.id] = m;
    });
  }

  // ---------- KPI tiles ----------
  function renderTiles() {
    let list, fuelTxt, plantsTxt;
    if (selection && selection.type === 'plant') {
      const p = PLANTS.find((x) => x.id === selection.id);
      const v = valFor(p, filters.year);
      $('kTotal').textContent = fmt(v.total, 2);
      $('kFixed').textContent = fmt(v.fc, 2);
      $('kVar').textContent = fmt(v.vc, 2);
      setCapacity(p.mw);
      $('kFuel').textContent = p.fuel;
      $('kPlants').textContent = '1';
      return;
    }
    list = scopePlants();
    $('kTotal').textContent = fmt(wAvg(list, 'total', filters.year), 2);
    $('kFixed').textContent = fmt(wAvg(list, 'fc', filters.year), 2);
    $('kVar').textContent = fmt(wAvg(list, 'vc', filters.year), 2);
    setCapacity(list.reduce((a, p) => a + p.mw, 0));
    const lf = leadFuel(list);
    $('kFuel').textContent = lf ? lf.fuel + ' (' + Math.round(lf.share * 100) + '%)' : '\u2013';
    $('kPlants').textContent = String(list.length);
  }
  function setCapacity(mw) {
    if (!mw) { $('kCap').textContent = '\u2013'; $('kCapUnit').textContent = 'GW'; return; }
    if (mw >= 1000) { $('kCap').textContent = (mw / 1000).toFixed(1); $('kCapUnit').textContent = 'GW'; }
    else { $('kCap').textContent = String(Math.round(mw)); $('kCapUnit').textContent = 'MW'; }
  }

  // ---------- selection panel ----------
  function renderSelectionHead() {
    if (selection && selection.type === 'plant') {
      const p = PLANTS.find((x) => x.id === selection.id);
      $('selTitle').textContent = p.name;
      $('selSub').textContent = p.state + ' \u00B7 ' + p.fuel + ' \u00B7 ' + p.ownership + ' \u00B7 commissioned ' + p.vintage;
    } else if (filters.state !== 'all') {
      $('selTitle').textContent = filters.state;
      $('selSub').textContent = 'State weighted averages across selected filters.';
    } else {
      $('selTitle').textContent = 'India';
      $('selSub').textContent = 'National weighted averages across selected filters.';
    }
  }

  // ---------- charts ----------
  Chart.defaults.font.family = "'Inter',system-ui,sans-serif";
  Chart.defaults.font.size = 11;
  Chart.defaults.color = '#6e6f69';

  const timeChart = new Chart($('timeChart'), {
    type: 'bar',
    data: { labels: YEARS.slice(), datasets: [
      { label: 'Fixed', data: [], backgroundColor: '#9fc3bd', stack: 's', borderRadius: 2 },
      { label: 'Variable', data: [], backgroundColor: '#14505c', stack: 's', borderRadius: 2 }
    ] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 12, boxHeight: 12, padding: 14 } },
        tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + c.parsed.y.toFixed(2) + ' \u20B9/kWh' } }
      },
      scales: {
        x: { stacked: true, grid: { display: false } },
        y: { stacked: true, beginAtZero: true, title: { display: true, text: '\u20B9/kWh' },
             grid: { color: '#eef0ec' } }
      }
    }
  });

  let supplyMeta = [];
  const supplyChart = new Chart($('supplyChart'), {
    type: 'line',
    data: { datasets: [{
      label: 'Total cost', data: [],
      borderColor: '#14505c', borderWidth: 1.6, pointRadius: 0,
      fill: true, backgroundColor: 'rgba(20,80,92,.08)', tension: 0, stepped: false
    }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          mode: 'nearest', intersect: false,
          callbacks: {
            title: (items) => { const m = supplyMeta[items[0].dataIndex]; return m ? m.name : ''; },
            label: (item) => {
              const m = supplyMeta[item.dataIndex];
              if (!m) return '';
              return [m.fuel + ' \u00B7 ' + m.mw + ' MW',
                      'Total ' + m.total.toFixed(2) + ' \u20B9/kWh',
                      'Cumulative ' + Math.round(m.cum) + ' MW'];
            }
          }
        }
      },
      scales: {
        x: { type: 'linear', title: { display: true, text: 'Cumulative capacity (MW)' }, grid: { color: '#eef0ec' } },
        y: { beginAtZero: true, title: { display: true, text: '\u20B9/kWh' }, grid: { color: '#eef0ec' } }
      }
    }
  });

  function renderTimeChart() {
    let scope;
    if (selection && selection.type === 'plant') scope = [PLANTS.find((x) => x.id === selection.id)];
    else scope = scopePlants();
    const fc = YEARS.map((y) => { const v = wAvg(scope, 'fc', y); return v == null ? 0 : +v.toFixed(3); });
    const vc = YEARS.map((y) => { const v = wAvg(scope, 'vc', y); return v == null ? 0 : +v.toFixed(3); });
    timeChart.data.datasets[0].data = fc;
    timeChart.data.datasets[1].data = vc;
    timeChart.update();
  }

  function buildSupply() {
    const list = scopePlants().slice().sort((a, b) =>
      valFor(a, filters.year).total - valFor(b, filters.year).total);
    const points = []; const meta = []; let cum = 0;
    list.forEach((p) => {
      const t = valFor(p, filters.year).total;
      const start = cum, end = cum + p.mw;
      points.push({ x: start, y: t }); meta.push({ name: p.name, fuel: p.fuel, mw: p.mw, total: t, cum: end });
      points.push({ x: end, y: t }); meta.push({ name: p.name, fuel: p.fuel, mw: p.mw, total: t, cum: end });
      cum = end;
    });
    return { points, meta, totals: list.map((p) => valFor(p, filters.year).total) };
  }
  function percentile(arr, q) {
    if (!arr.length) return 0;
    const s = arr.slice().sort((a, b) => a - b);
    const idx = Math.min(s.length - 1, Math.floor(q * (s.length - 1)));
    return s[idx];
  }
  function renderSupply() {
    const built = buildSupply();
    supplyMeta = built.meta;
    supplyChart.data.datasets[0].data = built.points;
    const focus = $('chkFocusY').checked;
    if (focus && built.totals.length) {
      supplyChart.options.scales.y.max = Math.ceil(percentile(built.totals, 0.9) * 10) / 10;
    } else {
      supplyChart.options.scales.y.max = built.totals.length
        ? Math.ceil(Math.max.apply(null, built.totals) * 1.05 * 10) / 10 : undefined;
    }
    supplyChart.update();
  }

  // ---------- table ----------
  function rowData(p) {
    const v = valFor(p, filters.year);
    return {
      id: p.id, name: p.name, state: p.state, fuel: p.fuel, sector: p.sector,
      ownership: p.ownership, vintage: p.vintage, mw: p.mw,
      fc: v.fc, vc: v.vc, total: v.total,
      loc: p.lat.toFixed(2) + ', ' + p.lon.toFixed(2), approx: p.approx
    };
  }
  function renderTable() {
    const rows = scopePlants().map(rowData);
    rows.sort((a, b) => {
      let av = a[sortKey], bv = b[sortKey];
      if (sortKey === 'loc') { av = a.name; bv = b.name; }
      if (typeof av === 'string') return av.localeCompare(bv) * sortDir;
      return (av - bv) * sortDir;
    });
    const body = $('plantBody');
    if (!rows.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="11">No plants match the current filters.</td></tr>';
    } else {
      body.innerHTML = rows.map((r) => {
        const active = (selection && selection.type === 'plant' && selection.id === r.id) ? ' row-active' : '';
        return '<tr class="' + active.trim() + '" data-id="' + r.id + '">' +
          '<td>' + r.name + '</td>' +
          '<td>' + r.state + '</td>' +
          '<td><span class="fuel-tag"><span class="lg-dot" style="background:' + FUEL_COLOR[r.fuel] + '"></span>' + r.fuel + '</span></td>' +
          '<td>' + r.sector + '</td>' +
          '<td>' + r.ownership + '</td>' +
          '<td class="cell-num">' + r.vintage + '</td>' +
          '<td class="cell-num">' + r.mw + '</td>' +
          '<td class="cell-num">' + r.fc.toFixed(2) + '</td>' +
          '<td class="cell-num">' + r.vc.toFixed(2) + '</td>' +
          '<td class="cell-num">' + r.total.toFixed(2) + '</td>' +
          '<td>' + (r.approx ? '<span class="approx">\u2248 </span>' : '') + r.loc + '</td>' +
          '</tr>';
      }).join('');
      Array.prototype.forEach.call(body.querySelectorAll('tr'), (tr) => {
        tr.addEventListener('click', () => selectPlant(Number(tr.dataset.id)));
      });
    }
    // header arrows
    Array.prototype.forEach.call(document.querySelectorAll('#plantTable th'), (th) => {
      const k = th.dataset.key;
      const base = th.textContent.replace(/[\u25B2\u25BC]\s*$/, '').trim();
      th.innerHTML = base + (k === sortKey ? ' <span class="arrow">' + (sortDir > 0 ? '\u25B2' : '\u25BC') + '</span>' : '');
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#plantTable th'), (th) => {
    th.addEventListener('click', () => {
      const k = th.dataset.key;
      if (k === sortKey) sortDir *= -1; else { sortKey = k; sortDir = (k === 'name' || k === 'state' || k === 'fuel' || k === 'sector' || k === 'ownership' || k === 'loc') ? 1 : -1; }
      renderTable();
    });
  });

  // ---------- recompute / orchestration ----------
  function recolorStates() {
    const all = filteredAll();
    stateAvgNow = {};
    const byState = {};
    all.forEach((p) => { (byState[p.state] = byState[p.state] || []).push(p); });
    Object.keys(byState).forEach((s) => { stateAvgNow[s] = wAvg(byState[s], 'total', filters.year); });
    geoLayer.setStyle(stateStyle);
  }

  function recompute() {
    syncReadouts();
    $('recordCount').textContent = String(filteredAll().length);
    recolorStates();
    drawMarkers(filteredAll());
    renderSelectionHead();
    renderTiles();
    renderTimeChart();
    renderSupply();
    renderTable();
  }

  // ---------- selection actions ----------
  function selectState(name) {
    selection = { type: 'state', state: name };
    filters.state = name; $('fState').value = name;
    if (stateLayers[name]) map.fitBounds(stateLayers[name].getBounds(), { padding: [24, 24], maxZoom: 8 });
    recompute();
  }
  function selectPlant(id) {
    selection = { type: 'plant', id: id };
    const p = PLANTS.find((x) => x.id === id);
    if (p) {
      const z = Math.max(map.getZoom(), 6);
      map.setView([p.lat, p.lon], z, { animate: true });
      const m = markerById[id]; if (m) m.openTooltip();
    }
    recompute();
  }

  // ---------- control wiring ----------
  $('fState').addEventListener('change', (e) => {
    filters.state = e.target.value;
    selection = filters.state === 'all' ? null : { type: 'state', state: filters.state };
    if (filters.state === 'all') map.fitBounds(INDIA_BOUNDS);
    else if (stateLayers[filters.state]) map.fitBounds(stateLayers[filters.state].getBounds(), { padding: [24, 24], maxZoom: 8 });
    recompute();
  });
  $('fFuel').addEventListener('change', (e) => { filters.fuel = e.target.value; dropPlantSel(); recompute(); });
  $('fSector').addEventListener('change', (e) => { filters.sector = e.target.value; dropPlantSel(); recompute(); });
  $('fOwner').addEventListener('change', (e) => { filters.owner = e.target.value; dropPlantSel(); recompute(); });
  $('fYear').addEventListener('change', (e) => { filters.year = e.target.value; recompute(); });

  vMin.addEventListener('input', () => {
    let lo = +vMin.value, hi = +vMax.value;
    if (lo > hi) { lo = hi; vMin.value = lo; }
    filters.vintageMin = lo; dropPlantSel(); recompute();
  });
  vMax.addEventListener('input', () => {
    let lo = +vMin.value, hi = +vMax.value;
    if (hi < lo) { hi = lo; vMax.value = hi; }
    filters.vintageMax = hi; dropPlantSel(); recompute();
  });
  fCost.addEventListener('input', () => { filters.costMax = +fCost.value; dropPlantSel(); recompute(); });
  $('chkFocusY').addEventListener('change', renderSupply);

  function dropPlantSel() {
    if (selection && selection.type === 'plant') {
      selection = filters.state === 'all' ? null : { type: 'state', state: filters.state };
    }
  }

  $('btnResetZoom').addEventListener('click', () => {
    if (filters.state !== 'all' && stateLayers[filters.state]) {
      map.fitBounds(stateLayers[filters.state].getBounds(), { padding: [24, 24], maxZoom: 8 });
      selection = { type: 'state', state: filters.state };
    } else {
      map.fitBounds(INDIA_BOUNDS); selection = null;
    }
    recompute();
  });

  $('btnReset').addEventListener('click', () => {
    filters.state = 'all'; filters.fuel = 'all'; filters.sector = 'all'; filters.owner = 'all';
    filters.vintageMin = vMinAll; filters.vintageMax = vMaxAll; filters.costMax = costCeil; filters.year = DEFAULT_YEAR;
    $('fState').value = 'all'; $('fFuel').value = 'all'; $('fSector').value = 'all'; $('fOwner').value = 'all';
    $('fYear').value = DEFAULT_YEAR; vMin.value = vMinAll; vMax.value = vMaxAll; fCost.value = costCeil;
    $('chkFocusY').checked = false;
    selection = null;
    map.fitBounds(INDIA_BOUNDS);
    recompute();
  });

  // ---------- exports ----------
  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime || 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  }
  function csvEscape(v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  $('btnSupplyCSV').addEventListener('click', () => {
    const rows = scopePlants().map(rowData)
      .sort((a, b) => a.total - b.total);
    const header = ['plant', 'state', 'fuel', 'sector', 'ownership', 'vintage', 'mw', 'fixed_cost', 'variable_cost', 'total_cost', 'cost_year', 'lat', 'lon', 'approx'];
    let cum = 0;
    const lines = rows.map((r) => {
      cum += r.mw;
      const loc = r.loc.split(', ');
      return [r.name, r.state, r.fuel, r.sector, r.ownership, r.vintage, r.mw,
        r.fc.toFixed(3), r.vc.toFixed(3), r.total.toFixed(3), filters.year,
        loc[0], loc[1], r.approx ? 'yes' : 'no'].map(csvEscape).join(',');
    });
    download('plants_in_view_' + filters.year + '.csv', header.join(',') + '\n' + lines.join('\n'), 'text/csv');
  });

  $('btnTimeCSV').addEventListener('click', () => {
    const scope = (selection && selection.type === 'plant')
      ? [PLANTS.find((x) => x.id === selection.id)] : scopePlants();
    const header = ['cost_year', 'fixed_cost', 'variable_cost', 'total_cost'];
    const lines = YEARS.map((y) => {
      const fc = wAvg(scope, 'fc', y), vc = wAvg(scope, 'vc', y);
      return [y, fc == null ? '' : fc.toFixed(3), vc == null ? '' : vc.toFixed(3),
        (fc == null ? '' : (fc + vc).toFixed(3))].join(',');
    });
    download('cost_over_time.csv', header.join(',') + '\n' + lines.join('\n'), 'text/csv');
  });

  $('btnTimePNG').addEventListener('click', () => pngFrom(timeChart, 'cost_over_time.png'));
  $('btnSupplyPNG').addEventListener('click', () => pngFrom(supplyChart, 'supply_curve.png'));
  function pngFrom(chart, name) {
    const a = document.createElement('a');
    a.href = chart.toBase64Image('image/png', 1); a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }

  // ---------- go ----------
  recompute();
})();
