const API_BASE = '/api/opensky';
const REFRESH_SECONDS = 30;
const REGION_PRESETS = {
  europe: { label: 'Europe / Atlantic', coords: '35°N–72°N · 25°W–45°E', bbox: { lamin: 35, lomin: -25, lamax: 72, lomax: 45 }, map: [[35, -25], [72, 45]], zoom: 4 },
  'north-america': { label: 'North America', coords: '15°N–72°N · 170°W–50°W', bbox: { lamin: 15, lomin: -170, lamax: 72, lomax: -50 }, map: [[15, -170], [72, -50]], zoom: 3 },
  'asia-pacific': { label: 'Asia Pacific', coords: '−10°N–62°N · 65°E–175°E', bbox: { lamin: -10, lomin: 65, lamax: 62, lomax: 175 }, map: [[-10, 65], [62, 175]], zoom: 3 },
  global: { label: 'Global view', coords: '−60°N–80°N · all longitudes', bbox: { lamin: -60, lomin: -180, lamax: 80, lomax: 180 }, map: [[-60, -180], [80, 180]], zoom: 2 }
};

const state = {
  allFlights: [],
  filteredFlights: [],
  history: [],
  lastUpdated: null,
  nextRefreshAt: null,
  isLoading: false,
  regionKey: 'europe',
  filters: { search: '', country: 'all', minAltitude: 0, minSpeed: 0 },
  sort: { key: 'altitude', direction: 'desc' },
  markers: [],
  refreshTimer: null,
  countdownTimer: null,
  map: null,
  markerLayer: null
};

const $ = (id) => document.getElementById(id);
const els = {
  dataStatus: $('dataStatus'), lastUpdated: $('lastUpdated'), nextRefresh: $('nextRefresh'), stampState: $('stampState'), windowLabel: $('windowLabel'), windowCoordinates: $('windowCoordinates'), mapRegion: $('mapRegion'), mapCount: $('mapCount'), mapEmpty: $('mapEmpty'),
  trackedAircraft: $('trackedAircraft'), medianAltitude: $('medianAltitude'), medianSpeed: $('medianSpeed'), countryCount: $('countryCount'), coverageValue: $('coverageValue'), coveragePercent: $('coveragePercent'), coverageRing: $('coverageRing'),
  activityChart: $('activityChart'), altitudeChart: $('altitudeChart'), countryChart: $('countryChart'), historyNote: $('historyNote'), visibleCount: $('visibleCount'), tableTotal: $('tableTotal'), tableRange: $('tableRange'), tableBody: $('flightTableBody'), countrySelect: $('countrySelect'), searchInput: $('searchInput'), regionSelect: $('regionSelect'), altitudeRange: $('altitudeRange'), altitudeValue: $('altitudeValue'), speedRange: $('speedRange'), speedValue: $('speedValue'), footerApiState: $('footerApiState'), toast: $('toast')
};

function init() {
  state.map = L.map('flightMap', { zoomControl: true, minZoom: 2, worldCopyJump: true }).setView([52, 8], 4);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles &copy; Esri — Source: Esri, OpenStreetMap, and the GIS User Community', maxZoom: 19 }).addTo(state.map);
  state.markerLayer = L.layerGroup().addTo(state.map);
  bindEvents();
  setRegion('europe', false);
  fetchFlights();
}

function bindEvents() {
  $('refreshButton').addEventListener('click', () => fetchFlights(true));
  $('regionSelect').addEventListener('change', (event) => setRegion(event.target.value, true));
  els.searchInput.addEventListener('input', (event) => { state.filters.search = event.target.value.trim().toLowerCase(); applyFiltersAndRender(); });
  els.countrySelect.addEventListener('change', (event) => { state.filters.country = event.target.value; applyFiltersAndRender(); });
  els.altitudeRange.addEventListener('input', (event) => { state.filters.minAltitude = Number(event.target.value); els.altitudeValue.textContent = `${formatNumber(state.filters.minAltitude)} ft`; applyFiltersAndRender(); });
  els.speedRange.addEventListener('input', (event) => { state.filters.minSpeed = Number(event.target.value); els.speedValue.textContent = `${formatNumber(state.filters.minSpeed)} kt`; applyFiltersAndRender(); });
  $('clearFilters').addEventListener('click', clearFilters);
  document.querySelectorAll('.sort-button').forEach((button) => button.addEventListener('click', () => toggleSort(button.dataset.sort)));
}

function setRegion(key, shouldFetch) {
  state.regionKey = key;
  const region = REGION_PRESETS[key];
  els.windowLabel.textContent = region.label;
  els.windowCoordinates.textContent = region.coords;
  els.mapRegion.textContent = region.label;
  if (state.map) state.map.fitBounds(region.map, { padding: [20, 20], maxZoom: region.zoom });
  if (shouldFetch) fetchFlights(true);
}

async function fetchFlights(manual = false) {
  if (state.isLoading) return;
  state.isLoading = true;
  setLoadingState(manual);
  const region = REGION_PRESETS[state.regionKey];
  const params = new URLSearchParams({ ...region.bbox });
  const requestStarted = Date.now();
  try {
    const response = await fetch(`${API_BASE}?${params.toString()}`, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`OpenSky returned HTTP ${response.status}`);
    const payload = await response.json();
    const flights = (payload.states || []).map(normalizeState).filter((flight) => flight.latitude !== null && flight.longitude !== null);
    state.allFlights = flights;
    state.lastUpdated = new Date();
    state.nextRefreshAt = new Date(Date.now() + REFRESH_SECONDS * 1000);
    state.history.push({ time: state.lastUpdated, count: flights.length });
    if (state.history.length > 12) state.history.shift();
    updateCountryOptions();
    applyFiltersAndRender();
    setConnectedState(flights.length, payload.time ? new Date(payload.time * 1000) : state.lastUpdated, Date.now() - requestStarted);
    clearErrorState();
  } catch (error) {
    setErrorState(error);
  } finally {
    state.isLoading = false;
    scheduleRefresh();
  }
}

function normalizeState(raw) {
  return {
    icao24: raw[0] || '',
    callsign: (raw[1] || '').trim() || 'UNKNOWN',
    country: raw[2] || 'Unknown',
    timePosition: raw[3] ? new Date(raw[3] * 1000) : null,
    lastContact: raw[4] ? new Date(raw[4] * 1000) : null,
    longitude: numberOrNull(raw[5]),
    latitude: numberOrNull(raw[6]),
    baroAltitude: numberOrNull(raw[7]),
    onGround: Boolean(raw[8]),
    velocity: numberOrNull(raw[9]),
    heading: numberOrNull(raw[10]),
    verticalRate: numberOrNull(raw[11]),
    geoAltitude: numberOrNull(raw[13]),
    squawk: raw[14] || ''
  };
}

function numberOrNull(value) { return typeof value === 'number' && Number.isFinite(value) ? value : null; }
function altitudeFeet(flight) { return flight.baroAltitude === null ? null : Math.max(0, flight.baroAltitude * 3.28084); }
function speedKnots(flight) { return flight.velocity === null ? null : Math.max(0, flight.velocity * 1.94384); }
function formatNumber(value) { return Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
function formatDecimal(value) { return Number(value).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
function formatTime(date) { return date ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'; }
function formatAge(date) { if (!date) return '—'; const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000)); return seconds < 60 ? `${seconds}s ago` : `${Math.floor(seconds / 60)}m ago`; }
function median(values) { if (!values.length) return null; const sorted = [...values].sort((a, b) => a - b); const mid = Math.floor(sorted.length / 2); return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2; }
function esc(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char])); }

function setLoadingState(manual) {
  els.dataStatus.textContent = manual ? 'Refreshing live states…' : 'Connecting to API…';
  els.stampState.innerHTML = '<span class="state-dot loading"></span> Reading OpenSky states';
  els.footerApiState.textContent = 'API connection in progress';
  if (!state.allFlights.length) els.tableBody.innerHTML = '<tr class="table-state"><td colspan="7"><div class="table-loading"><span class="spinner"></span> Waiting for live telemetry from OpenSky…</div></td></tr>';
}

function setConnectedState(count, apiTime, duration) {
  els.dataStatus.textContent = `${formatNumber(count)} aircraft received`;
  els.lastUpdated.textContent = `${formatTime(state.lastUpdated)} · ${duration}ms response`;
  els.stampState.innerHTML = '<span class="state-dot"></span> API connected · live data';
  els.footerApiState.textContent = `Live API connected · ${formatTime(state.lastUpdated)}`;
}

function setErrorState(error) {
  const hasPrevious = state.allFlights.length > 0;
  els.dataStatus.textContent = hasPrevious ? 'Showing previous snapshot' : 'API unavailable';
  els.stampState.innerHTML = '<span class="state-dot loading"></span> API connection issue';
  els.footerApiState.textContent = 'API connection issue';
  showToast(`OpenSky could not be reached. ${hasPrevious ? 'The previous snapshot remains visible.' : 'Try refreshing in a moment.'}`);
  if (!hasPrevious) {
    els.tableBody.innerHTML = `<tr class="table-state"><td colspan="7"><div class="table-loading">${esc(error.message)}. No sample data is shown.</div></td></tr>`;
    els.mapEmpty.hidden = false;
  }
}

function clearErrorState() { els.mapEmpty.hidden = state.allFlights.length !== 0 && state.filteredFlights.length !== 0; }

function scheduleRefresh() {
  window.clearTimeout(state.refreshTimer);
  window.clearInterval(state.countdownTimer);
  state.refreshTimer = window.setTimeout(() => fetchFlights(), REFRESH_SECONDS * 1000);
  state.countdownTimer = window.setInterval(() => {
    if (!state.nextRefreshAt) return;
    const remaining = Math.max(0, Math.ceil((state.nextRefreshAt.getTime() - Date.now()) / 1000));
    els.nextRefresh.textContent = `${remaining}s`;
  }, 250);
}

function updateCountryOptions() {
  const countries = [...new Set(state.allFlights.map((flight) => flight.country).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const current = state.filters.country;
  els.countrySelect.innerHTML = '<option value="all">All countries</option>' + countries.map((country) => `<option value="${esc(country)}">${esc(country)}</option>`).join('');
  els.countrySelect.value = countries.includes(current) ? current : 'all';
  if (!countries.includes(current)) state.filters.country = 'all';
}

function applyFiltersAndRender() {
  const { search, country, minAltitude, minSpeed } = state.filters;
  state.filteredFlights = state.allFlights.filter((flight) => {
    const searchable = `${flight.callsign} ${flight.icao24}`.toLowerCase();
    const altitude = altitudeFeet(flight);
    const speed = speedKnots(flight);
    return (!search || searchable.includes(search)) && (country === 'all' || flight.country === country) && (altitude === null || altitude >= minAltitude) && (speed === null || speed >= minSpeed);
  });
  state.filteredFlights.sort((a, b) => compareFlights(a, b, state.sort.key, state.sort.direction));
  renderMetrics();
  renderTable();
  renderMap();
  renderCharts();
}

function compareFlights(a, b, key, direction) {
  const multiplier = direction === 'asc' ? 1 : -1;
  const values = { callsign: [a.callsign, b.callsign], country: [a.country, b.country], altitude: [altitudeFeet(a) ?? -1, altitudeFeet(b) ?? -1], speed: [speedKnots(a) ?? -1, speedKnots(b) ?? -1], heading: [a.heading ?? -1, b.heading ?? -1] };
  const [left, right] = values[key] || values.altitude;
  if (typeof left === 'string') return left.localeCompare(right) * multiplier;
  return (left - right) * multiplier;
}

function renderMetrics() {
  const flights = state.filteredFlights;
  const altitudes = flights.map(altitudeFeet).filter((value) => value !== null);
  const speeds = flights.map(speedKnots).filter((value) => value !== null);
  const countries = new Set(flights.map((flight) => flight.country).filter(Boolean));
  const coords = flights.filter((flight) => flight.latitude !== null && flight.longitude !== null);
  const region = REGION_PRESETS[state.regionKey];
  const width = region.bbox.lomax - region.bbox.lomin;
  const height = region.bbox.lamax - region.bbox.lamin;
  const regionArea = Math.max(1, width * height);
  const lngSpan = coords.length ? Math.max(...coords.map((flight) => flight.longitude)) - Math.min(...coords.map((flight) => flight.longitude)) : 0;
  const latSpan = coords.length ? Math.max(...coords.map((flight) => flight.latitude)) - Math.min(...coords.map((flight) => flight.latitude)) : 0;
  const coverage = Math.min(100, Math.round(((lngSpan * latSpan) / regionArea) * 100));
  els.trackedAircraft.textContent = formatNumber(flights.length);
  els.medianAltitude.textContent = altitudes.length ? `${formatNumber(median(altitudes))} ft` : '—';
  els.medianSpeed.textContent = speeds.length ? `${formatNumber(median(speeds))} kt` : '—';
  els.countryCount.textContent = countries.size ? formatNumber(countries.size) : '—';
  els.coverageValue.textContent = coords.length ? `${formatNumber(coords.length)} positions` : '—';
  els.coveragePercent.textContent = coords.length ? `${coverage}%` : '—';
  els.coverageRing.style.setProperty('--coverage', `${coverage}%`);
  els.visibleCount.textContent = `${formatNumber(flights.length)} visible`;
  els.tableTotal.textContent = formatNumber(flights.length);
}

function renderMap() {
  state.markerLayer.clearLayers();
  const flights = state.filteredFlights;
  flights.forEach((flight) => {
    const marker = L.marker([flight.latitude, flight.longitude], { icon: aircraftIcon(flight.heading), keyboard: false }).bindPopup(`<div class="popup"><strong>${esc(flight.callsign)}</strong><br><span>${esc(flight.country)} · ${esc(flight.icao24)}</span><br><span>${altitudeFeet(flight) === null ? 'Altitude —' : `${formatNumber(altitudeFeet(flight))} ft`} · ${speedKnots(flight) === null ? 'Speed —' : `${formatNumber(speedKnots(flight))} kt`}</span></div>`);
    marker.addTo(state.markerLayer);
  });
  els.mapCount.textContent = `${formatNumber(flights.length)} aircraft plotted`;
  els.mapEmpty.hidden = flights.length > 0 || state.isLoading;
}

function aircraftIcon(heading) {
  const rotation = heading === null ? 0 : heading;
  return L.divIcon({ className: 'aircraft-marker', html: `<span style="transform:rotate(${rotation}deg)">✈</span>`, iconSize: [20, 20], iconAnchor: [10, 10] });
}

function renderTable() {
  const flights = state.filteredFlights;
  if (!flights.length) {
    els.tableBody.innerHTML = `<tr class="table-state"><td colspan="7"><div class="table-loading">No live states match these filters.</div></td></tr>`;
    els.tableRange.textContent = '0–0';
    return;
  }
  els.tableBody.innerHTML = flights.slice(0, 100).map((flight) => `<tr><td><span class="callsign">${esc(flight.callsign)}</span></td><td><span class="country-pill">${esc(flight.country)}</span></td><td class="numeric">${altitudeFeet(flight) === null ? '—' : `${formatNumber(altitudeFeet(flight))} ft`}</td><td class="numeric">${speedKnots(flight) === null ? '—' : `${formatNumber(speedKnots(flight))} kt`}</td><td class="numeric">${flight.heading === null ? '—' : `${formatNumber(flight.heading)}°`}</td><td class="position-cell">${flight.latitude === null ? '—' : `${flight.latitude.toFixed(2)}°, ${flight.longitude.toFixed(2)}°`}</td><td class="identifier">${esc(flight.icao24 || '—')}</td></tr>`).join('');
  els.tableRange.textContent = `1–${Math.min(100, flights.length)}`;
}

function toggleSort(key) {
  if (state.sort.key === key) state.sort.direction = state.sort.direction === 'asc' ? 'desc' : 'asc';
  else { state.sort.key = key; state.sort.direction = key === 'callsign' || key === 'country' ? 'asc' : 'desc'; }
  applyFiltersAndRender();
}

function clearFilters() {
  state.filters = { search: '', country: 'all', minAltitude: 0, minSpeed: 0 };
  els.searchInput.value = '';
  els.countrySelect.value = 'all';
  els.altitudeRange.value = 0;
  els.speedRange.value = 0;
  els.altitudeValue.textContent = '0 ft';
  els.speedValue.textContent = '0 kt';
  applyFiltersAndRender();
}

function renderCharts() {
  drawActivityChart();
  drawAltitudeChart();
  drawCountryChart();
}

function drawActivityChart() {
  const svg = els.activityChart; const width = 760; const height = 190; const left = 28; const top = 15; const right = 14; const bottom = 28; const values = state.history.map((point) => point.count); const max = Math.max(1, ...values); const x = (index) => left + (values.length <= 1 ? 0 : (index / (values.length - 1)) * (width - left - right)); const y = (value) => height - bottom - (value / max) * (height - top - bottom);
  if (!values.length) { svg.innerHTML = '<text x="28" y="105">Waiting for a second refresh to reveal the pulse.</text>'; els.historyNote.textContent = 'Waiting for more snapshots'; return; }
  const line = values.map((value, index) => `${x(index)},${y(value)}`).join(' '); const area = `${left},${height - bottom} ${line} ${x(values.length - 1)},${height - bottom}`;
  svg.innerHTML = `<line class="axis-line" x1="${left}" y1="${height - bottom}" x2="${width - right}" y2="${height - bottom}"/><line class="grid-line" x1="${left}" y1="${y(max / 2)}" x2="${width - right}" y2="${y(max / 2)}"/><polygon class="area" points="${area}"/><polyline class="trend-line" points="${line}"/>${values.map((value, index) => `<circle class="trend-dot" cx="${x(index)}" cy="${y(value)}" r="3.5"/><text x="${x(index)}" y="${height - 8}" text-anchor="middle">${index === values.length - 1 ? 'now' : `−${(values.length - 1 - index) * REFRESH_SECONDS}s`}</text>`).join('')}<text x="${left}" y="${top + 4}">${formatNumber(max)}</text><text x="${left}" y="${height - bottom - 4}">0</text>`;
  els.historyNote.textContent = `${values.length} snapshot${values.length === 1 ? '' : 's'} · ${formatNumber(values[values.length - 1])} now`;
}

function drawAltitudeChart() {
  const bands = [{ label: '0–10k', min: 0, max: 10000 }, { label: '10–20k', min: 10000, max: 20000 }, { label: '20–30k', min: 20000, max: 30000 }, { label: '30–40k', min: 30000, max: 40000 }, { label: '40k+', min: 40000, max: Infinity }];
  const values = bands.map((band) => state.filteredFlights.filter((flight) => { const value = altitudeFeet(flight); return value !== null && value >= band.min && value < band.max; }).length); drawBars(els.altitudeChart, values, bands.map((band) => band.label), 'bar', 'ft');
}

function drawCountryChart() {
  const counts = new Map(); state.filteredFlights.forEach((flight) => counts.set(flight.country, (counts.get(flight.country) || 0) + 1)); const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5); drawBars(els.countryChart, top.map((entry) => entry[1]), top.map((entry) => entry[0]), 'bar-soft', '');
}

function drawBars(svg, values, labels, barClass) {
  const width = 460; const height = 210; const left = 72; const right = 18; const top = 14; const bottom = 32; const chartWidth = width - left - right; const chartHeight = height - top - bottom; const max = Math.max(1, ...values); const gap = 10; const barWidth = (chartWidth - gap * (values.length + 1)) / Math.max(1, values.length);
  if (!values.length) { svg.innerHTML = '<text x="16" y="108">No live data in this view.</text>'; return; }
  svg.innerHTML = `${[0, .5, 1].map((tick) => `<line class="grid-line" x1="${left}" y1="${top + chartHeight * (1 - tick)}" x2="${width - right}" y2="${top + chartHeight * (1 - tick)}"/>`).join('')}<line class="axis-line" x1="${left}" y1="${top + chartHeight}" x2="${width - right}" y2="${top + chartHeight}"/>${values.map((value, index) => { const barHeight = (value / max) * chartHeight; const x = left + gap + index * (barWidth + gap); const y = top + chartHeight - barHeight; return `<rect class="${barClass}" x="${x}" y="${y}" width="${barWidth}" height="${Math.max(1, barHeight)}" rx="2"/><text x="${x + barWidth / 2}" y="${y - 7}" text-anchor="middle">${value}</text><text x="${x + barWidth / 2}" y="${height - 10}" text-anchor="middle">${esc(shortLabel(labels[index]))}</text>`; }).join('')}<text x="${left - 9}" y="${top + 4}" text-anchor="end">${max}</text><text x="${left - 9}" y="${top + chartHeight}" text-anchor="end">0</text>`;
}

function shortLabel(value) { return value.length > 12 ? `${value.slice(0, 11)}…` : value; }
function showToast(message) { els.toast.textContent = message; els.toast.classList.add('show'); window.clearTimeout(showToast.timer); showToast.timer = window.setTimeout(() => els.toast.classList.remove('show'), 4800); }

init();
