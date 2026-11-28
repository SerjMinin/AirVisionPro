/*
 * Copyright (c) 2026 Минин Сергей Александрович.
 * Licensed under the GNU Affero General Public License v3.0.
 * See LICENSE file in the project root for full license information.
 */
/*
 * AirVisionPro — 3-day forecast for the internet sources.
 */
/*
 * =====================================================================
 *  FILE STRUCTURE
 * =====================================================================
 *  Loads the hourly forecast straight from the weather services
 *  (the browser asks the service directly, nothing is stored in the
 *  database) and keeps it in a cache.
 *
 *  PUBLIC FUNCTION
 *    loadWeatherForecast(source, param) -> [{ ts, val }, ...]
 *      source — "open-meteo" | "open-meteo-air" | "owm"
 *      param  — the parameter name inside that source (as in the
 *               source's own map, e.g. "temperature_2m")
 *      ts is UNIX seconds (UTC), val is a number.
 *      Returns an empty list if the source has no such parameter.
 *
 *  Used by app.js: the parameter charts (dashed forecast part), the
 *  "feels like" line, the AV_AQI line, the advice checks.
 *
 *  INTERNAL FUNCTIONS
 *    fetchWxForecast(source)  — chooses the loader for a source.
 *                               Returns null when the request failed,
 *                               {} when there is simply nothing to ask.
 *    fetchOMForecast(...)     — Open-Meteo weather and Open-Meteo Air
 *                               Quality (hourly data, one request).
 *    fetchOWMForecast()       — OpenWeatherMap 5-day / 3-hour forecast
 *                               (needs the user's key from settings).
 *
 *  RULES
 *    - Horizon is 3 days: points are kept only from the current full
 *      hour up to (current hour + 3 days). Open-Meteo is asked for 4
 *      days so that the last of the 3 days is always complete.
 *    - Missing hourly values (null) are dropped. They must never be
 *      turned into 0, otherwise a chart falls to zero after the point
 *      where the source has no more data (CH4 and CO2 have a shorter
 *      forecast than the other gases).
 *    - Cache: one entry per source, lost on page reload.
 *      A good answer lives 1 hour (WX_FCST_TTL_OK); a failed request
 *      is remembered only 1 minute (WX_FCST_TTL_FAIL), so a short
 *      network problem does not remove the forecast for a whole hour.
 *    - Which parameters are requested comes from the user's source map
 *      (SETTINGS.weather_sources[source].map); if it is empty, the
 *      default map of the source is used.
 *    - Units: Open-Meteo wind speed is requested in m/s; OWM in
 *      metric units (m/s, °C).
 *
 *  DEPENDS ON (must be loaded before this file is used)
 *    SETTINGS (settings.js, filled at start-up), OPENMETEO_DEFAULT_MAP
 *    (openmeteo.js), AIRQUALITY_DEFAULT_MAP (airquality.js),
 *    owmFlatten() (OpenWeatherMap helper, defined outside this file).
 *
 *  HOW TO ADD A SOURCE
 *    Write fetchXxxForecast() that returns { param: [{ts,val}, ...] }
 *    limited to the 3-day horizon (or null on failure), and add one
 *    line for it to fetchWxForecast().
 * =====================================================================
 */

const WX_FCST_TTL_OK   = 3600 * 1000;   // good answer: keep 1 hour
const WX_FCST_TTL_FAIL = 60 * 1000;     // failed request: retry after 1 minute

let wxFcstCache = {};   // source -> { time, ttl, data: { param:[{ts,val}] } }

async function loadWeatherForecast(source, param){
  const c = wxFcstCache[source];
  if (!c || Date.now() - c.time > c.ttl){
    const data = await fetchWxForecast(source);
    wxFcstCache[source] = data
      ? { time: Date.now(), ttl: WX_FCST_TTL_OK,   data: data }
      : { time: Date.now(), ttl: WX_FCST_TTL_FAIL, data: {} };
  }
  const d = wxFcstCache[source].data || {};
  return d[param] || [];
}

async function fetchWxForecast(source){
  try{
    if (source === "open-meteo")
      return await fetchOMForecast("https://api.open-meteo.com/v1/forecast", source,
        (typeof OPENMETEO_DEFAULT_MAP!=="undefined"?OPENMETEO_DEFAULT_MAP:{}));
    if (source === "open-meteo-air")
      return await fetchOMForecast("https://air-quality-api.open-meteo.com/v1/air-quality", source,
        (typeof AIRQUALITY_DEFAULT_MAP!=="undefined"?AIRQUALITY_DEFAULT_MAP:{}));
    if (source === "owm")
      return await fetchOWMForecast();
    return {};
  }catch(e){
    console.warn("[forecast]", source, e);
    return null;
  }
}

/* Open-Meteo and Air Quality: hourly forecast */
async function fetchOMForecast(baseUrl, source, defMap){
  const gs = (SETTINGS.weather_sources && SETTINGS.weather_sources[source]) || {};
  const wmap = (gs.map && Object.keys(gs.map).length) ? gs.map : defMap;
  const fields = Object.keys(wmap).filter(k => wmap[k] !== "no");
  if (!fields.length) return {};
  const url = `${baseUrl}?latitude=${SETTINGS.lat}&longitude=${SETTINGS.lon}`
            + `&hourly=${fields.join(",")}&forecast_days=4&timezone=UTC${baseUrl.includes("api.open-meteo.com") ? "&wind_speed_unit=ms" : ""}`;
  const r = await fetch(url, {cache:"no-store"});
  const j = await r.json();
  if (!j.hourly) return null;                       // error answer from the service
  const time = j.hourly.time || [];
  const nowH = Math.floor(Date.now()/1000/3600)*3600;
  const lim3 = nowH + 3*24*3600;
  const out = {};
  fields.forEach(f => {
    const arr = j.hourly[f];
    if (!arr) return;
    out[f] = time.map((tt,i) => ({
                ts: Math.floor(Date.parse(tt+":00Z")/1000),
                val: (arr[i] === null || arr[i] === undefined) ? NaN : Number(arr[i])
              }))
              .filter(x => !isNaN(x.val) && !isNaN(x.ts) && x.ts >= nowH && x.ts <= lim3);
  });
  return out;
}

/* OpenWeatherMap: 5-day forecast, 3-hour step */
async function fetchOWMForecast(){
  const gs = (SETTINGS.weather_sources && SETTINGS.weather_sources["owm"]) || {};
  const key = gs.key;
  if (!key) return {};
  const url = `https://api.openweathermap.org/data/2.5/forecast`
            + `?lat=${SETTINGS.lat}&lon=${SETTINGS.lon}&appid=${key}&units=metric`;
  const r = await fetch(url, {cache:"no-store"});
  const j = await r.json();
  if (String(j.cod) !== "200") return null;         // wrong key or service error
  const nowH = Math.floor(Date.now()/1000/3600)*3600;
  const lim3 = nowH + 3*24*3600;
  const list = j.list || [];
  const out = { temp:[], feels_like:[], humidity:[], pressure:[], clouds:[],
                wind_speed:[], wind_gust:[], wind_deg:[], visibility:[], grnd_level:[] };
  list.forEach(it => {
    const ts = Number(it.dt);
    if (ts < nowH || ts > lim3) return;
    const f = owmFlatten(it);
    for (const k in out){ if (f[k] != null) out[k].push({ ts, val: Number(f[k]) }); }
  });
  return out;
}