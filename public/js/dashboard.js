const $ = (selector) => document.querySelector(selector);
const state = { city: 'London', weather: null, reports: [], sortKey: 'observationDate', sortDirection: 'desc', selectedReport: null, charts: {}, range: 24 };

const weatherDescriptions = { 0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Dense drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Rain showers', 81: 'Rain showers', 82: 'Heavy showers', 95: 'Thunderstorm' };

function weatherLabel(code) { return weatherDescriptions[code] || 'Variable conditions'; }
function iconFor(code) { if ([0, 1].includes(code)) return 'sun'; if ([2, 3, 45, 48].includes(code)) return 'cloud-sun'; if (code >= 71 && code <= 77) return 'cloud-snow'; if (code >= 95) return 'cloud-lightning'; if (code >= 51) return 'cloud-rain'; return 'cloud'; }
function showToast(message, type = 'success') { const toast = document.createElement('div'); toast.className = `toast ${type}`; toast.textContent = message; $('#toast-region').append(toast); setTimeout(() => toast.remove(), 3600); }
async function api(url, options = {}) { const response = await fetch(url, options); const data = response.status === 204 ? null : await response.json(); if (!response.ok) throw new Error(data?.details?.join(' ') || data?.error || 'Request failed.'); return data; }
function localTime(value, options = {}) { return value ? new Intl.DateTimeFormat(undefined, options).format(new Date(value)) : '--:--'; }

async function loadWeather(city = state.city) {
  state.city = city;
  $('#refresh-weather').classList.add('is-loading');
  try {
    const data = await api(`/api/weather/current?city=${encodeURIComponent(city)}`);
    state.weather = data;
    renderWeather(data);
    renderForecast(data.daily, data.location?.timezone);
    renderCharts(data.hourly);
    $('#city-input').value = data.location?.name || city;
  } catch (error) { showToast(error.message, 'error'); }
  finally { $('#refresh-weather').classList.remove('is-loading'); }
}

function renderWeather(data) {
  const current = data.current;
  const todayIndex = Math.max(0, (data.daily?.time || []).findIndex((date) => date === current.time?.slice(0, 10)));
  const high = data.daily?.temperatureMax?.[todayIndex];
  const low = data.daily?.temperatureMin?.[todayIndex];
  const place = [data.location?.name, data.location?.country].filter(Boolean).join(', ');
  $('#location-name').textContent = place || state.city;
  $('#current-temperature').textContent = Math.round(current.temperature ?? 0);
  $('#condition-text').textContent = weatherLabel(current.weatherCode);
  $('#feels-like').textContent = `${Math.round(current.apparentTemperature ?? current.temperature ?? 0)}°`;
  $('#hero-summary').textContent = current.isDay === 0 ? 'A calm night across your local station' : 'Local conditions from Open-Meteo';
  $('#high-temperature').textContent = `${Math.round(high ?? current.temperature ?? 0)}°`;
  $('#low-temperature').textContent = `${Math.round(low ?? current.temperature ?? 0)}°`;
  $('#range-fill').style.width = `${Math.max(20, Math.min(95, 50 + ((high || 0) - (low || 0)) * 3))}%`;
  $('#metric-temperature').textContent = Math.round(current.temperature ?? 0);
  $('#metric-feels').textContent = `${Math.round(current.apparentTemperature ?? current.temperature ?? 0)}°`;
  $('#metric-humidity').textContent = Math.round(current.relativeHumidity ?? 0);
  $('#metric-wind').textContent = Number(current.windSpeed ?? 0).toFixed(1);
  $('#metric-pressure').textContent = Math.round(current.pressure ?? 0);
  $('#metric-rain').textContent = Number(current.precipitation ?? 0).toFixed(1);
  $('#metric-uv').textContent = Number(current.uvIndex ?? 0).toFixed(0);
  $('#uv-fill').style.width = `${Math.min(100, (current.uvIndex || 0) / 11 * 100)}%`;
  $('#uv-label').textContent = current.uvIndex < 3 ? 'Low' : current.uvIndex < 6 ? 'Moderate' : current.uvIndex < 8 ? 'High' : 'Very high';
  const today = data.daily?.time?.[todayIndex];
  $('#sunrise').textContent = `Sunrise ${data.daily?.sunrise?.[todayIndex] ? localTime(data.daily.sunrise[todayIndex], { hour: '2-digit', minute: '2-digit', timeZone: data.location?.timezone }) : '--:--'}`;
  $('#sunset').textContent = `Sunset ${data.daily?.sunset?.[todayIndex] ? localTime(data.daily.sunset[todayIndex], { hour: '2-digit', minute: '2-digit', timeZone: data.location?.timezone }) : '--:--'}`;
  $('#updated-at').textContent = `Updated ${localTime(current.time, { hour: '2-digit', minute: '2-digit' })}`;
  $('#data-source').textContent = data.source === 'live' ? 'LIVE DATA' : 'DEMO DATA';
  $('#data-source').classList.toggle('demo', data.source !== 'live');
  $('#weather-notice').hidden = !data.notice;
  $('#weather-notice').textContent = data.notice || '';
  const hero = $('.weather-hero');
  hero.dataset.condition = current.weatherCode;
  $('#today-label').textContent = `WEATHER STATION / ${localTime(current.time, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}`;
}

function renderForecast(daily, timezone) {
  if (!daily?.time?.length) { $('#forecast-list').innerHTML = '<div class="forecast-loading">Forecast unavailable.</div>'; return; }
  const today = state.weather?.current?.time?.slice(0, 10);
  const start = Math.max(0, daily.time.findIndex((date) => date === today));
  $('#forecast-list').innerHTML = daily.time.slice(start, start + 7).map((date, offset) => {
    const index = start + offset;
    const day = index === 0 ? 'Today' : localTime(`${date}T12:00:00`, { weekday: 'short', timeZone: timezone });
    const code = daily.weatherCode?.[index] ?? 2;
    return `<article class="forecast-day"><span>${day}</span><i data-lucide="${iconFor(code)}"></i><span class="forecast-temp">${Math.round(daily.temperatureMax?.[index] ?? 0)}° <span style="color:#a4aeb8;font-weight:400">${Math.round(daily.temperatureMin?.[index] ?? 0)}°</span></span><span class="forecast-rain">${daily.precipitationProbabilityMax?.[index] ?? 0}% rain</span></article>`;
  }).join('');
  window.lucide?.createIcons();
}

function renderCharts(hourly = {}) {
  if (!window.Chart) return;
  const count = state.range === 24 ? 24 : state.range === 7 ? 168 : 30 * 24;
  const allTimes = hourly.time || [];
  const currentTime = state.weather?.current?.time;
  let end = currentTime ? allTimes.findIndex((time) => time >= currentTime) : -1;
  if (end < 0) end = allTimes.length;
  const start = Math.max(0, end - count);
  const times = allTimes.slice(start, end);
  const labels = times.map((time, index) => state.range === 24 ? (index % 4 === 0 ? localTime(time, { hour: 'numeric' }) : '') : (index % (state.range === 7 ? 24 : 72) === 0 ? localTime(time, { weekday: 'short', month: 'numeric', day: 'numeric' }) : ''));
  const temperature = (hourly.temperature || []).slice(start, end);
  const humidity = (hourly.humidity || []).slice(start, end);
  const rainfall = (hourly.precipitation || []).slice(start, end);
  const wind = (hourly.windSpeed || []).slice(start, end);
  $('#humidity-chart-value').textContent = `${Math.round(state.weather?.current?.relativeHumidity || 0)}%`;
  $('#rain-chart-value').textContent = `${Number(state.weather?.current?.precipitation || 0).toFixed(1)} mm`;
  $('#wind-chart-value').textContent = `${Number(state.weather?.current?.windSpeed || 0).toFixed(1)} km/h`;
  const common = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { backgroundColor: '#183b46', padding: 10, titleFont: { family: 'DM Sans' }, bodyFont: { family: 'DM Sans' } } }, scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: '#9aa6b2', maxTicksLimit: 6, font: { family: 'DM Sans', size: 9 } } }, y: { grid: { color: '#edf1f3' }, border: { display: false }, ticks: { color: '#9aa6b2', maxTicksLimit: 4, font: { family: 'DM Sans', size: 9 } } } } };
  Object.values(state.charts).forEach((chart) => chart.destroy());
  state.charts.temperature = new Chart($('#temperature-chart'), { type: 'line', data: { labels, datasets: [{ data: temperature, borderColor: '#319b95', backgroundColor: 'rgba(49,155,149,.10)', fill: true, tension: .36, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2 }] }, options: { ...common, interaction: { intersect: false, mode: 'index' } } });
  state.charts.humidity = new Chart($('#humidity-chart'), { type: 'line', data: { labels, datasets: [{ data: humidity, borderColor: '#548bb3', backgroundColor: 'rgba(84,139,179,.12)', fill: true, tension: .36, pointRadius: 0, borderWidth: 2 }] }, options: { ...common, scales: { ...common.scales, y: { ...common.scales.y, min: 0, max: 100 } } } });
  state.charts.rain = new Chart($('#rain-chart'), { type: 'bar', data: { labels, datasets: [{ data: rainfall, backgroundColor: 'rgba(105,157,187,.7)', borderRadius: 3, maxBarThickness: 12 }] }, options: common });
  state.charts.wind = new Chart($('#wind-chart'), { type: 'line', data: { labels, datasets: [{ data: wind, borderColor: '#c18a5c', backgroundColor: 'rgba(193,138,92,.12)', fill: true, tension: .36, pointRadius: 0, borderWidth: 2 }] }, options: common });
}

async function loadReports() {
  try { const result = await api('/api/reports'); state.reports = result.reports; renderReports(); }
  catch (error) { showToast(error.message, 'error'); }
}

function renderReports() {
  const query = $('#report-search').value.trim().toLowerCase();
  const date = $('#report-date').value;
  const rows = state.reports.filter((report) => (!query || `${report.stationId} ${report.stationName} ${report.city}`.toLowerCase().includes(query)) && (!date || report.observationDate.slice(0, 10) === date));
  rows.sort((a, b) => String(a[state.sortKey]).localeCompare(String(b[state.sortKey]), undefined, { numeric: true }) * (state.sortDirection === 'asc' ? 1 : -1));
  $('#report-count').textContent = `${rows.length} ${rows.length === 1 ? 'report' : 'reports'}`;
  if (!rows.length) { $('#report-rows').innerHTML = `<tr><td class="empty-table" colspan="8">${state.reports.length ? 'No reports match these filters.' : 'No reports yet. Add the first station observation.'}</td></tr>`; return; }
  $('#report-rows').innerHTML = rows.map((report) => `<tr><td><span class="station-cell"><i class="station-dot"></i>${escapeHtml(report.stationId)}</span></td><td>${escapeHtml(report.city)}</td><td>${Number(report.temperature).toFixed(1)}°C</td><td>${report.humidity}%</td><td>${Number(report.windSpeed).toFixed(1)} km/h</td><td>${localTime(report.observationDate, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td><span class="status-chip"><i></i>Verified</span></td><td><button class="row-action" data-report-id="${report.id}" aria-label="View report details" title="View details"><i data-lucide="arrow-up-right"></i></button></td></tr>`).join('');
  window.lucide?.createIcons();
}

function escapeHtml(value) { const element = document.createElement('span'); element.textContent = value; return element.innerHTML; }
function openReportDialog() { $('#report-form').reset(); $('#form-error').hidden = true; $('#report-dialog').showModal(); const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset()); $('#report-form').elements.observationDate.value = now.toISOString().slice(0, 16); }

function openReportDetail(id) {
  const report = state.reports.find((item) => item.id === id);
  if (!report) return;
  state.selectedReport = report;
  $('#detail-title').textContent = `${report.stationId} · ${report.city}`;
  const fields = [['Station name', report.stationName], ['Weather condition', report.condition], ['Temperature', `${report.temperature} °C`], ['Humidity', `${report.humidity}%`], ['Wind speed', `${report.windSpeed} km/h`], ['Pressure', `${report.pressure} hPa`], ['Rainfall', `${report.rainfall} mm`], ['Observed', localTime(report.observationDate, { dateStyle: 'medium', timeStyle: 'short' })]];
  $('#detail-content').innerHTML = `<div class="detail-grid">${fields.map(([label, value]) => `<div class="detail-item"><small>${label}</small><strong>${escapeHtml(String(value))}</strong></div>`).join('')}</div>${report.notes ? `<p class="detail-note">${escapeHtml(report.notes)}</p>` : ''}`;
  $('#detail-dialog').showModal();
}

$('#city-search').addEventListener('submit', (event) => { event.preventDefault(); const city = $('#city-input').value.trim(); if (city) loadWeather(city); });
$('#refresh-weather').addEventListener('click', () => loadWeather(state.city));
$('.notification-button').addEventListener('click', () => showToast(state.weather?.notice || 'You are all caught up. Station network is operational.'));
$('#report-search').addEventListener('input', renderReports);
$('#report-date').addEventListener('change', renderReports);
$('#report-rows').addEventListener('click', (event) => { const button = event.target.closest('[data-report-id]'); if (button) openReportDetail(button.dataset.reportId); });
document.querySelectorAll('[data-sort]').forEach((button) => button.addEventListener('click', () => { const key = button.dataset.sort; state.sortDirection = state.sortKey === key && state.sortDirection === 'asc' ? 'desc' : 'asc'; state.sortKey = key; renderReports(); }));
document.querySelectorAll('.filter-pill').forEach((button) => button.addEventListener('click', () => { document.querySelectorAll('.filter-pill').forEach((item) => item.classList.toggle('active', item === button)); state.range = Number(button.dataset.range); renderCharts(state.weather?.hourly); }));
$('#open-report').addEventListener('click', openReportDialog);
$('#add-report').addEventListener('click', openReportDialog);
$('#close-dialog').addEventListener('click', () => $('#report-dialog').close());
$('#close-details').addEventListener('click', () => $('#detail-dialog').close());
$('#dismiss-details').addEventListener('click', () => $('#detail-dialog').close());
$('#reset-form').addEventListener('click', () => { $('#report-form').reset(); $('#form-error').hidden = true; });
$('#delete-report').addEventListener('click', async () => { if (!state.selectedReport) return; try { await api(`/api/reports/${state.selectedReport.id}`, { method: 'DELETE' }); $('#detail-dialog').close(); showToast('Station report deleted.'); await loadReports(); } catch (error) { showToast(error.message, 'error'); } });
$('#report-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const button = $('#submit-report');
  button.disabled = true;
  button.querySelector('span').textContent = 'Submitting...';
  $('#form-error').hidden = true;
  const values = Object.fromEntries(new FormData(form));
  for (const key of ['temperature', 'humidity', 'windSpeed', 'pressure', 'rainfall']) values[key] = Number(values[key]);
  try { await api('/api/reports', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(values) }); $('#report-dialog').close(); showToast('Weather report submitted successfully.'); await loadReports(); }
  catch (error) { $('#form-error').textContent = error.message; $('#form-error').hidden = false; }
  finally { button.disabled = false; button.querySelector('span').textContent = 'Submit report'; }
});
$('#theme-toggle').addEventListener('click', () => { document.body.classList.toggle('dark'); const dark = document.body.classList.contains('dark'); localStorage.setItem('weather-theme', dark ? 'dark' : 'light'); $('#theme-toggle').innerHTML = `<i data-lucide="${dark ? 'sun' : 'moon'}"></i>`; window.lucide?.createIcons(); });
$('#menu-toggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
document.querySelectorAll('.primary-nav a').forEach((link) => link.addEventListener('click', () => { document.querySelectorAll('.primary-nav a').forEach((item) => item.classList.toggle('active', item === link)); $('#sidebar').classList.remove('open'); }));

if (localStorage.getItem('weather-theme') === 'dark') { document.body.classList.add('dark'); $('#theme-toggle').innerHTML = '<i data-lucide="sun"></i>'; }
window.lucide?.createIcons();
loadWeather();
loadReports();