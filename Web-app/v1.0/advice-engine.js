/*
 * Copyright (c) 2026 Минин Сергей Александрович.
 * Licensed under the GNU Affero General Public License v3.0.
 * See LICENSE file in the project root for full license information.
 */
/*
 * AirVisionPro — smart advice engine (the advice line at the bottom of the dashboard).
 */
/*
 * =====================================================================
 *  FILE STRUCTURE
 * =====================================================================
 *  This file decides WHICH advice is active right now and SHOWS it in
 *  the bottom line (element #advice). It does not draw charts.
 *
 *  Related files
 *    advice.js    — the catalog of advice texts (ADVICE_LIST: id, crit, color, text).
 *    settings.js  — the "Smart advice" settings window, the settings of every
 *                   topic (gasCfg, luxCfg, uvCfg, ...), ADVICE_READY, ADV_LEVELS.
 *    app.js       — chart drawing (the dashed threshold lines stay there).
 *
 *  LOAD ORDER (dashboard.html):  advice.js ... settings.js, app.js,
 *  advice-engine.js, then startDashboard(). This file must come AFTER
 *  settings.js and app.js.
 *
 *  1. CHECKS (one per topic) ......... ADVICE_CHECKS, filled by advRegister()
 *     A check is  { name, ids, run }  and, optionally, { every, first }.
 *       name  — short topic name (used in console warnings).
 *       ids   — advice ids this check controls. They are added to
 *               ADVICE_READY automatically, so the advice stops being
 *               grey in the settings window.
 *       run   — async function: reads the latest data and sets
 *               advTick.active[id] = true / false for its ids.
 *       every, first — only for checks with their own timer (aurora):
 *               period and first delay in milliseconds.
 *     All other checks run together, every 2 minutes, one after another,
 *     by advRefresh(). A check that throws does not stop the others.
 *
 *  2. HELPERS FOR RULES
 *     advHigh(id, v, thr)   switches on at v >= thr, off only below 90 % of thr.
 *     advLow(id, v, thr)    switches on at v <  thr, off only above 110 % of thr.
 *     advLevels(ids, thr, v, hold, stepDown)  several levels of one value
 *                           (e.g. UV 3 / 6 / 8 / 11); exactly one id is active.
 *     The 90 % / 110 % margin stops an advice from blinking at the border.
 *     A disabled advice (checkbox off in the settings) is always inactive.
 *
 *  3. DATA READERS
 *     advLatestDevice(which, key)   last value (not older than 30 min) of
 *                                   the home ("in") or outdoor ("out") device.
 *     advWebLatest(sources, kind)   last value (not older than 3 h) from the
 *                                   internet sources, by the parameter map.
 *
 *  4. THE LINE ITSELF
 *     advPickNext()  chooses the next advice (important ones first, every
 *                    active advice is shown once before any repeats).
 *     advShow(id)    shows it: "one by one" (fade-in) or "marquee" (running).
 *                    Mode and speed come from SETTINGS.advice and apply at once.
 *     advNext()      shows the next one (async: refreshes the aurora percent).
 *     advWatchdog()  once a second: restores the message if a chart redraw
 *                    erased it, applies a changed mode / speed.
 *
 *  HOW TO ADD ADVICE FOR A NEW TOPIC
 *    1) add the texts to advice.js (take the next free id);
 *    2) write  async function advCheckXxx() { ... }  in section 6 below:
 *       read the value, then call advHigh / advLow / advLevels;
 *    3) add one line  advRegister({ name:"xxx", ids:[...], run:advCheckXxx });
 *       to the table at the end of this file. Nothing else is needed.
 *
 *  DEPENDS ON (must exist when the code runs)
 *    advice.js:    ADVICE_LIST
 *    settings.js:  SETTINGS, ADVICE_READY, ADV_LEVELS, advLevel(), adviceOrdered(),
 *                  gasCfg(), gasDefault(), luxCfg(), solarCfg(), uvCfg(),
 *                  pollenCfg(), POLLEN_KINDS, humCfg(), pmCfg(), PM_KINDS,
 *                  radCfg(), radDevHas(), radStreetExists(), ch4Cfg()
 *    app.js:       client (Supabase), loadWeatherSeries(), TZ_OFFSET, ch4TempRefresh()
 *    units.js:     ch4UgPerPpm(), CH4_T, effectivePressureThresholds()
 *    i18n.js:      t()  (the default text of the line, key "advice_default")
 *    geomag.js:    geomagLat(), normalizeKp(), getForecastJson(), auroraVisible()
 * =====================================================================
 */

/* ============================== 1. STATE ============================== */

const ADV_GAS_IDS = { so2:"a75", o3:"a76", no2:"a77", no:"a78", nh3:"a79", co2:"a80", co:"a81", hcho:"a82" };
const ADV_AUR_COLORS = { a117:"#37d67a", a118:"#37d67a", a119:"#37d67a", a120:"#37d67a", a121:"rgb(8,232,222)" };
const ADV_AUR_FRESH_MIN = 10;   /* an aurora record older than this many minutes is stale */

/* active — which advice is on now; shown — shown in the current round;
   cur — the advice on the screen; timer / anim — the running timer or animation;
   node / sig — the message element and the mode+speed it was built for. */
const advTick = { active:{}, shown:{}, cur:null, timer:null, anim:null, busy:false, nexting:false, node:null, sig:"" };
const advAur = { pct:null, kpFail:0, busyKp:false, busyPct:false };

const ADVICE_CHECKS = [];
function advRegister(check) {
  ADVICE_CHECKS.push(check);
  if (typeof ADVICE_READY !== "undefined") {
    check.ids.forEach(id => { if (ADVICE_READY.indexOf(id) < 0) ADVICE_READY.push(id); });
  }
}

/* ============================ 2. RULE HELPERS ============================ */

function advOff(id) {
  const d = SETTINGS && SETTINGS.advice && SETTINGS.advice.disabled;
  return !!(d && d[id] === true);
}
function advDropAll(ids) { ids.forEach(i => { advTick.active[i] = false; }); }

function advHigh(id, v, thr) {
  if (advOff(id)) { advTick.active[id] = false; return; }
  if (v >= thr) advTick.active[id] = true;
  else if (v < thr * 0.9) advTick.active[id] = false;
}
function advLow(id, v, thr) {
  if (advOff(id)) { advTick.active[id] = false; return; }
  if (v < thr) advTick.active[id] = true;
  else if (v > thr * 1.1) advTick.active[id] = false;
}
/* ids[i] is the advice of level i+1, thr[i] is the value where that level starts.
   hold(t) — the value at which an already shown level is still kept.
   stepDown — when true, a level that was shown may also fall back one level
   at a time instead of dropping straight to the natural level. */
function advLevels(ids, thr, v, hold, stepDown) {
  let lvl = 0;
  thr.forEach((t, i) => { if (v >= t) lvl = i + 1; });
  let was = 0;
  ids.forEach((id, i) => { if (advTick.active[id]) was = i + 1; });
  const from = stepDown ? 1 : was;
  for (let k = was; k >= from && k >= 1; k--) {
    if (lvl < k && v >= hold(thr[k - 1])) { lvl = k; break; }
  }
  ids.forEach((id, i) => { advTick.active[id] = (lvl === i + 1) && !advOff(id); });
}

/* ============================ 3. DATA READERS ============================ */

async function advLatestDevice(which, key) {
  const dev = SETTINGS.devices && SETTINGS.devices[which];
  const sn = which === "out" ? SETTINGS.sn_out : SETTINGS.sn_in;
  const on = SETTINGS.config_items[which === "out" ? "dev_out" : "dev_in"] === true;
  if (!dev || !dev.map || !sn || !on) return null;
  const keys = Object.keys(dev.map).filter(k => dev.map[k] === key);
  if (!keys.length) return null;
  const since = Math.floor(Date.now() / 1000) - 30 * 60;
  const { data } = await client.from("measurements").select("val, ts_device")
    .eq("serial", sn).in("key", keys).gte("ts_device", since)
    .order("ts_device", { ascending: false }).limit(1);
  return (data && data.length) ? Number(data[0].val) : null;
}

/* a device value by the device's own key name (pm1, pm25, pm4, pm10), no parameter map */
async function advLatestDeviceKey(which, devKey) {
  const sn = which === "out" ? SETTINGS.sn_out : SETTINGS.sn_in;
  const on = SETTINGS.config_items[which === "out" ? "dev_out" : "dev_in"] === true;
  if (!sn || !on) return null;
  const since = Math.floor(Date.now() / 1000) - 30 * 60;
  const { data } = await client.from("measurements").select("val, ts_device")
    .eq("serial", sn).eq("key", devKey).gte("ts_device", since)
    .order("ts_device", { ascending: false }).limit(1);
  return (data && data.length) ? Number(data[0].val) : null;
}

/* the first source that has a value for the parameter kind wins */
async function advWebLatest(sources, kind) {
  const now = Math.floor(Date.now() / 1000);
  for (const src of sources) {
    const ws = SETTINGS.weather_sources && SETTINGS.weather_sources[src];
    if (!ws || !ws.map) continue;
    const params = Object.keys(ws.map).filter(p => ws.map[p] === kind);
    for (const p of params) {
      const rows = await loadWeatherSeries(src, p, now - 3 * 3600, now);
      if (rows.length) return Number(rows[rows.length - 1].val);
    }
  }
  return null;
}
/* ----- The source chosen for the advice of a tab ("Источники для советов" in the gear window) -----
   advSourceValue(key) returns ONE number for the tab "key":
   - a sensor chosen by hand: its latest value; if it is gone (no fresh value) — "Авто";
   - "Авто": the first source that has a value, in the order home (In_) → street (Out_) → internet.
   The list of sensors comes from advSrcList() of settings.js. */
async function advWebParamLatest(source, param) {
  const now = Math.floor(Date.now() / 1000);
  const rows = await loadWeatherSeries(source, param, now - 3 * 3600, now);
  return rows.length ? Number(rows[rows.length - 1].val) : null;
}
async function advSourceRead(it) {
  if (it.dk) return advLatestDeviceKey(it.which, it.dk);
  return advWebParamLatest(it.source, it.param);
}
async function advSourceValue(key) {
  const list = advSrcList(key);
  const chosen = SETTINGS.adv_src && SETTINGS.adv_src[key];
  if (chosen && chosen !== "auto") {
    const it = list.find(x => x.id === chosen);
    if (it) { const v = await advSourceRead(it); if (v !== null && isFinite(v)) return v; }
  }
  for (const it of list) {
    const v = await advSourceRead(it);
    if (v !== null && isFinite(v)) return v;
  }
  return null;
}
/* ======================= 4. THE LINE: CHOOSE AND SHOW ======================= */
function advPickNext() {
  const ids = Object.keys(advTick.active).filter(i => advTick.active[i]);
  if (!ids.length) return null;
  const order = adviceOrdered().map(x => x.id).filter(i => ids.indexOf(i) >= 0);
  let pool = order.filter(i => !advTick.shown[i]);
  if (!pool.length) { advTick.shown = {}; pool = order.slice(); }
  if (SETTINGS.advice.critical_first !== false) {
    let best = pool[0], bl = -1;
    pool.forEach(i => { const l = advLevel(ADVICE_LIST.find(x => x.id === i)); if (l > bl) { bl = l; best = i; } });
    return best;
  }
  return pool[0];
}
function advStop() {
  if (advTick.timer) { clearTimeout(advTick.timer); advTick.timer = null; }
  if (advTick.anim) { advTick.anim.onfinish = null; advTick.anim.cancel(); advTick.anim = null; }
}
function advClear() {
  advStop();
  advTick.cur = null;
  advTick.node = null;
  const el = document.getElementById("advice");
  if (!el) return;
  el.style.color = ""; el.style.overflow = ""; el.style.whiteSpace = "";
  el.textContent = t("advice_default");
}
/* mode + speed signature: when it changes, the running message is rebuilt at once */
function advSig() {
  const a = (SETTINGS && SETTINGS.advice) || {};
  const sp = Number(a.speed);
  return (a.mode || "sequence") + "|" + ((sp >= 1 && sp <= 10) ? sp : 5);
}
function advShow(id) {
  const el = document.getElementById("advice");
  const it = ADVICE_LIST.find(x => x.id === id);
  if (!el || !it) return;
  /* the same message is already running (e.g. a chart redraw erased it): put it back, do not restart */
  const running = !!(advTick.timer || advTick.anim);
  if (running && id === advTick.cur && advTick.node && advTick.sig === advSig()) {
    if (!el.contains(advTick.node)) { el.textContent = ""; el.appendChild(advTick.node); }
    return;
  }
  advStop();
  advTick.shown[id] = true;
  advTick.cur = id;
  const sp0 = Number(SETTINGS.advice.speed);
  const speed = (sp0 >= 1 && sp0 <= 10) ? sp0 : 5;
  /* a121 carries "xx": the real aurora percent is put in at display time */
  const text = (id === "a121" && advAur.pct !== null) ? it.text.replace("xx", String(Math.round(advAur.pct))) : it.text;
  el.style.color = ADV_AUR_COLORS[id] || ADV_LEVELS[advLevel(it)].color || "";
  el.textContent = "";
  const sp = document.createElement("span");
  sp.id = "advice-msg";
  sp.textContent = text;
  advTick.node = sp;
  advTick.sig = advSig();
  if (SETTINGS.advice.mode === "marquee") {
    el.style.overflow = "hidden"; el.style.whiteSpace = "nowrap";
    sp.style.display = "inline-block";
    el.appendChild(sp);
    const W = el.clientWidth, w = sp.offsetWidth;
    const dur = (W + w) / (20 * speed) * 1000;
    advTick.anim = sp.animate([{ transform: "translateX(" + W + "px)" }, { transform: "translateX(" + (-w) + "px)" }], { duration: dur, easing: "linear" });
    advTick.anim.onfinish = () => advNext();
  } else {
    el.style.overflow = ""; el.style.whiteSpace = "";
    el.appendChild(sp);
    sp.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: "both" });
    advTick.timer = setTimeout(() => advNext(), Math.max(5000, text.length * 600 / speed));
  }
}
/* fresh = true: the aurora percent was just refreshed, do not ask again */
async function advNext(fresh) {
  if (advTick.nexting) return;
  advTick.nexting = true;
  try {
    advStop();
    if (!fresh && advTick.active.a121) await advAurPctUpdate();
    const id = advPickNext();
    if (!id) { advClear(); return; }
    advShow(id);
  } finally {
    advTick.nexting = false;
  }
}

/* nothing on the screen but something became active: start showing */
function advKick(fresh) {
  if (!advTick.cur && Object.keys(advTick.active).some(i => advTick.active[i])) advNext(fresh);
}

/* ========================== 5. RUNNING THE CHECKS ========================== */

async function advRefresh() {
  if (advTick.busy || document.hidden || !SETTINGS) return;
  advTick.busy = true;
  for (const chk of ADVICE_CHECKS) {
    if (chk.every) continue;                 /* checks with their own timer run by themselves */
    try { await chk.run(); } catch (e) { console.warn("advice " + chk.name + ":", e); }
  }
  advTick.busy = false;
  advKick(false);
}

function advWatchdog() {
  if (advTick.cur && !document.getElementById("advice-msg")) advShow(advTick.cur);
  if (advTick.cur && advTick.sig && advTick.sig !== advSig()) advShow(advTick.cur);
  if (advTick.anim && advTick.anim.playState === "idle") advNext();
}

/* a chart redraw writes the default text into #advice: put the running message back */
function advWatch() {
  const el = document.getElementById("advice");
  if (!el) return;
  new MutationObserver(() => {
    if (advTick.cur && advTick.node && !el.contains(advTick.node)) {
      el.textContent = "";
      el.appendChild(advTick.node);
    }
  }).observe(el, { childList: true });
}

function advStart() {
  /* mark every advice that has a check as "has algorithm" (settings window shows it not grey) */
  if (typeof ADVICE_READY !== "undefined") {
    ADVICE_CHECKS.forEach(c => c.ids.forEach(id => { if (ADVICE_READY.indexOf(id) < 0) ADVICE_READY.push(id); }));
  }
  /* methane: refresh the temperature used for the ug/m3 -> ppm conversion 3 s after load, as before */
  if (typeof ch4TempRefresh === "function") setTimeout(ch4TempRefresh, 3000);
  setTimeout(advRefresh, 5000);
  setInterval(advRefresh, 120000);
  ADVICE_CHECKS.filter(c => c.every).forEach(c => {
    setTimeout(c.run, c.first || 5000);
    setInterval(c.run, c.every);
  });
  setInterval(advWatchdog, 1000);
  advWatch();
}

/* ============================ 6. CHECKS BY TOPIC ============================ */

/* ----- Gases (a75–a82): the value reaches the gas threshold of the settings ----- */
async function advGasWeb(key) {
  if (SETTINGS.config_items.open_meteo_air === false) return null;
  return advWebLatest(["open-meteo-air"], key);
}
async function advCheckGas() {
  const c = gasCfg();
  for (const key of Object.keys(ADV_GAS_IDS)) {
    const id = ADV_GAS_IDS[key];
    if (!c.on || advOff(id)) { advTick.active[id] = false; continue; }
    let v;
    if (c.mode === "home") v = await advLatestDevice("in", key);
    else { v = await advLatestDevice("out", key); if (v === null) v = await advGasWeb(key); }
    if (v === null || !isFinite(v)) { advTick.active[id] = false; continue; }
    const custom = Number(c.thr[key]);
    const thr = custom > 0 ? custom : gasDefault(key, c.norm, c.mode);
    advHigh(id, v, thr);
  }
}

/* ----- Wind (a83 strong 10.8 m/s, a84 storm 17.2 m/s) ----- */
async function advWindValue() {
  const v = await advLatestDevice("out", "wind_spd");
  if (v !== null && isFinite(v)) return v;
  return advWebLatest(["open-meteo", "owm"], "wind_spd");
}
async function advCheckWind() {
  const ids = ["a83", "a84"];
  const v = await advWindValue();
  if (v === null || !isFinite(v)) { advDropAll(ids); return; }
  advLevels(ids, [10.8, 17.2], v, t => t * 0.9, true);
}

/* ----- Illuminance (a85 home / office, a86 street): value falls below the threshold ----- */
async function advCheckLux() {
  const c = luxCfg();
  const items = [
    { id: "a85", which: "in",  thr: c.thr_home },
    { id: "a86", which: "out", thr: c.thr_street }
  ];
  for (const it of items) {
    if (!c.on || advOff(it.id)) { advTick.active[it.id] = false; continue; }
    const v = await advLatestDevice(it.which, "lux");
    if (v === null || !isFinite(v)) { advTick.active[it.id] = false; continue; }
    advLow(it.id, v, it.thr);
  }
}

/* ----- Solar radiation (a87 above the high threshold, a88 below the low one) ----- */
async function advCheckSolar() {
  const c = solarCfg();
  if (!c.on) { advDropAll(["a87", "a88"]); return; }
  const v = await advLatestDevice("out", "solar");
  if (v === null || !isFinite(v)) { advDropAll(["a87", "a88"]); return; }
  advHigh("a87", v, c.thr_high);
  advLow("a88", v, c.thr_low);
}

/* ----- UV index (a89 moderate 3, a90 high 6, a91 very high 8, a92 extreme 11) ----- */
async function advUvValue() {
  const c = uvCfg();
  if (!c.on) return null;
  if (c.src === "auto" || c.src === "dev") {
    const d = await advLatestDevice("out", "uv");
    if (d !== null && isFinite(d)) return d;
    if (c.src === "dev") return null;
  }
  const list = (c.src === "open-meteo" || c.src === "owm") ? [c.src] : ["open-meteo", "owm"];
  return advWebLatest(list, "uv");
}
async function advCheckUv() {
  const ids = ["a89", "a90", "a91", "a92"];
  const v = await advUvValue();
  if (v === null || !isFinite(v)) { advDropAll(ids); return; }
  advLevels(ids, [3, 6, 8, 11], v, t => t - 0.3, false);
}

/* ----- Pollen (a93–a98): Open-Meteo Air Quality, one advice per kind ----- */
async function advCheckPollen() {
  const c = pollenCfg();
  const now = Math.floor(Date.now() / 1000);
  const srcOn = !(SETTINGS.config_items && SETTINGS.config_items.open_meteo_air === false);
  for (const k of POLLEN_KINDS) {
    if (!c.on || !srcOn || advOff(k.a)) { advTick.active[k.a] = false; continue; }
    const rows = await loadWeatherSeries("open-meteo-air", k.f, now - 3 * 3600, now);
    if (!rows.length) { advTick.active[k.a] = false; continue; }
    const v = Number(rows[rows.length - 1].val);
    if (!isFinite(v)) { advTick.active[k.a] = false; continue; }
    advHigh(k.a, v, c.thr[k.id]);
  }
}

/* ----- Methane (a99): home device, converted from µg/m³ to ppm ----- */
async function advCheckCh4() {
  if (typeof ch4TempRefresh === "function") await ch4TempRefresh();
  const c = ch4Cfg();
  if (!c.on || advOff("a99")) { advTick.active.a99 = false; return; }
  const v = await advLatestDevice("in", "ch4");
  if (v === null || !isFinite(v)) { advTick.active.a99 = false; return; }
  const ppm = v / ch4UgPerPpm(CH4_T);
  advHigh("a99", ppm, c.thr_ppm);
}

/* ----- Humidity (a100 home low, a101 home high, a102 street high, a103 street low) ----- */
async function advHumValue(which, src) {
  if (src === "auto" || src === "dev") {
    const d = await advLatestDevice(which, "rh");
    if (d !== null && isFinite(d)) return d;
    if (src === "dev" || which === "in") return null;
  }
  const list = (src === "open-meteo" || src === "owm") ? [src] : ["open-meteo", "owm"];
  return advWebLatest(list, "rh");
}
async function advCheckHum() {
  const c = humCfg();
  const vHome = c.on ? await advHumValue("in", c.src_in) : null;
  const vOut = c.on ? await advHumValue("out", c.src_out) : null;
  const items = [
    { id: "a100", v: vHome, thr: c.thr.home_low,  low: true },
    { id: "a101", v: vHome, thr: c.thr.home_high, low: false },
    { id: "a102", v: vOut,  thr: c.thr.st_high,   low: false },
    { id: "a103", v: vOut,  thr: c.thr.st_low,    low: true }
  ];
  items.forEach(it => {
    if (!c.on || it.v === null || !isFinite(it.v)) { advTick.active[it.id] = false; return; }
    if (it.low) advLow(it.id, it.v, it.thr); else advHigh(it.id, it.v, it.thr);
  });
}

/* ----- Particles PM (a104–a111): two levels per kind, "harmful" and "dangerous" ----- */
async function advPmValue(k, src) {
  if (src === "auto" || src === "dev") {
    const d = await advLatestDeviceKey("out", k.dev);
    if (d !== null && isFinite(d)) return d;
    if (src === "dev") return null;
  }
  if (!k.web) return null;                                   /* PM1.0 and PM4.0 have no internet source */
  if (SETTINGS.config_items.open_meteo_air === false) return null;
  const now = Math.floor(Date.now() / 1000);
  const rows = await loadWeatherSeries("open-meteo-air", k.web, now - 3 * 3600, now);
  return rows.length ? Number(rows[rows.length - 1].val) : null;
}
async function advCheckPm() {
  const c = pmCfg();
  for (const k of PM_KINDS) {
    const ids = [k.a[0], k.a[1]];
    const v = c.on ? await advPmValue(k, c.src) : null;
    if (v === null || !isFinite(v)) { advDropAll(ids); continue; }
    advLevels(ids, [c.thr[k.id][3], c.thr[k.id][4]], v, t => t * 0.9, true);
  }
}

/* ----- Radiation (a112–a116) -----
   a112 / a113 / a114: the peak of the "peak window" reaches a threshold (home source).
   a115 / a116: sudden rise over the usual background (median of the last 24 hours):
   a115 outdoors, a116 indoors. In the first 24 hours of a new device there is no
   usual background yet, so the "sudden rise" advice stays silent. */
async function radDevSeries(which, fromTs) {
  if (!radDevHas(which)) return [];
  const dev = SETTINGS.devices[which];
  const sn = which === "out" ? SETTINGS.sn_out : SETTINGS.sn_in;
  const keys = Object.keys(dev.map).filter(k => dev.map[k] === "rad");
  const { data } = await client.from("measurements").select("val, ts_device")
    .eq("serial", sn).in("key", keys).gte("ts_device", fromTs)
    .order("ts_device", { ascending: true }).limit(2000);
  return (data || []).map(r => ({ ts: Number(r.ts_device), val: Number(r.val) })).filter(r => isFinite(r.val));
}
function radAnalyze(rows, winSec, now) {
  const inWin = rows.filter(r => r.ts >= now - winSec);
  if (!inWin.length) return null;
  const before = rows.filter(r => r.ts < now - winSec).map(r => r.val).sort((a, b) => a - b);
  const enough = rows.length && rows[0].ts <= now - 20 * 3600 && before.length >= 30;
  let base = null;
  if (enough) {
    const m = Math.floor(before.length / 2);
    base = before.length % 2 ? before[m] : (before[m - 1] + before[m]) / 2;
  }
  return { peak: Math.max.apply(null, inWin.map(r => r.val)), base: base };
}
async function radPick(list, winSec) {
  const now = Math.floor(Date.now() / 1000);
  for (const which of list) {
    const a = radAnalyze(await radDevSeries(which, now - 24 * 3600), winSec, now);
    if (a) { a.which = which; return a; }
  }
  return null;
}
/* sudden rise: the peak is above the usual background by "diff" percent and by more than 0.10 µSv/h;
   an advice that is already on is kept until the rise falls below half of that */
function radSpike(a, diff, wasOn) {
  if (!a || a.base === null) return false;
  const k = wasOn ? diff / 200 : diff / 100;
  const dmin = wasOn ? 0.05 : 0.10;
  return a.peak > a.base * (1 + k) && (a.peak - a.base) > dmin;
}
async function advCheckRad() {
  const ids = ["a112", "a113", "a114", "a115", "a116"];
  const c = radCfg();
  if (!c.on) { advDropAll(ids); return; }
  const winSec = c.win * 60;
  const homeList = c.src_in === "in" ? ["in"] : (c.src_in === "out" ? ["out"] : ["in", "out"]);
  const streetList = c.src_out === "web" ? [] : ["out"];
  const home = await radPick(homeList, winSec);
  if (home) advLevels(["a112", "a113", "a114"], c.thr, home.peak, t => t * 0.9, false);
  else advDropAll(["a112", "a113", "a114"]);
  let street = null;
  if (c.cmp && radStreetExists()) street = await radPick(streetList, winSec);
  if (street && home && street.which === home.which) street = null;
  const streetSpike = radSpike(street, c.diff, !!advTick.active.a115);
  const homeSpike = radSpike(home, c.diff, !!advTick.active.a116);
  advTick.active.a115 = streetSpike && !advOff("a115");
  advTick.active.a116 = homeSpike && !streetSpike && !advOff("a116");
}

/* ----- Aurora (a117–a121): has its own 60-second timer -----
   a117–a120: forecast only, the nearest term (3 days / 2 days / 1 day / now).
   a121: the current aurora strength from the "aurora" source, only if the record
   is fresh (ADV_AUR_FRESH_MIN) and the strength is above 20 %. */
function advAurOff(id) { return advOff(id); }

async function advAurKpUpdate() {
  if (advAur.busyKp || !SETTINGS) return;
  const now = Math.floor(Date.now() / 1000);
  if (now - advAur.kpFail < 600) return;                      /* after a failure wait 10 minutes */
  advAur.busyKp = true;
  let ok = false, want = null;
  try {
    const ci = SETTINGS.config_items || {};
    if (ci.geomag !== false) {
      const day = 86400;
      const today = Math.floor((now + TZ_OFFSET) / day);
      const mlat = geomagLat(SETTINGS.lat, SETTINGS.lon);
      const pts = normalizeKp(await getForecastJson());
      let best = -1;
      pts.forEach(p => {
        if (isNaN(p.kp) || isNaN(p.ts)) return;
        const s = String(p.obs || "").toLowerCase();
        if (s.includes("observ") || s.includes("estim")) return;   /* this is a fact, not a forecast */
        if (p.ts + 3 * 3600 <= now) return;                        /* the 3-hour interval is over */
        if (!auroraVisible(p.kp, mlat)) return;
        const d = Math.max(0, Math.floor((p.ts + TZ_OFFSET) / day) - today);
        if (d <= 3 && (best < 0 || d < best)) best = d;
      });
      if (best >= 0) want = ["a120", "a119", "a118", "a117"][best];
    }
    ok = true;
  } catch (e) { console.warn("advice aurora kp:", e); advAur.kpFail = now; }
  if (ok) ["a117", "a118", "a119", "a120"].forEach(id => { advTick.active[id] = (id === want) && !advAurOff(id); });
  advAur.busyKp = false;
}

async function advAurPctUpdate() {
  if (advAur.busyPct || !SETTINGS) return;
  advAur.busyPct = true;
  let ok = false, pct = null;
  try {
    const ci = SETTINGS.config_items || {};
    if (ci.aurora !== false && !advAurOff("a121")) {
      const since = new Date(Date.now() - ADV_AUR_FRESH_MIN * 60 * 1000).toISOString();
      const { data, error } = await client.from("geomag").select("ts_utc, kp")
        .eq("source", "aurora").gte("ts_utc", since)
        .order("ts_utc", { ascending: false }).limit(1);
      if (error) throw error;
      if (data && data.length) { const v = Number(data[0].kp); if (v > 20) pct = v; }
    }
    ok = true;
  } catch (e) { console.warn("advice aurora pct:", e); }
  if (ok) { advAur.pct = pct; advTick.active.a121 = (pct !== null); }
  advAur.busyPct = false;
}

async function advCheckAurora() {
  if (document.hidden || !SETTINGS) return;
  await advAurKpUpdate();
  await advAurPctUpdate();
  advKick(true);
}
/* ----- Pressure (a01 abnormally high, a10 high, a34 low, a02 abnormally low) -----
   The value is the pressure "at the place" (as on the chart), the thresholds are
   effectivePressureThresholds(SETTINGS): already recalculated for the altitude.
   Source: SETTINGS.pressure_src ("out", "in", "open-meteo", "owm") when the user
   chose one by hand; otherwise automatic: outdoor device, home device, Open-Meteo, OWM.
   Exactly one advice is active; it is switched off 3 hPa after the border. */
async function advPressureValue() {
  const src = SETTINGS.pressure_src || "auto";
  if (src === "out") return advLatestDevice("out", "pressure");
  if (src === "in") return advLatestDevice("in", "pressure");
  if (src === "open-meteo" || src === "owm") return advWebLatest([src], "pressure");
  let v = await advLatestDevice("out", "pressure");
  if (v === null || !isFinite(v)) v = await advLatestDevice("in", "pressure");
  if (v === null || !isFinite(v)) v = await advWebLatest(["open-meteo", "owm"], "pressure");
  return v;
}
async function advCheckPressure() {
  const ids = ["a10", "a01", "a34", "a02"];
  const v = await advPressureValue();
  if (v === null || !isFinite(v)) { advDropAll(ids); return; }
  const thr = effectivePressureThresholds(SETTINGS);
  advLevels(["a10", "a01"], [thr.high, thr.anom_high], v, t => t - 3, true);
  advLevels(["a34", "a02"], [-thr.low, -thr.anom_low], -v, t => t - 3, true);
}
/* ----- AQI levels (a70–a74): the latest value of the AV_AQI line -----
   Counted exactly as the chart line does (functions of app.js: aqiHourValue, aqiHourMap,
   aqiDevKey, aqiWebParam, aqiLoadDev, aqiLoadWeb, AQI_KEYS). The source of every
   pollutant follows the choice made in the gear window of the AQI tab.
   The newest hour with a result wins (the current hour, then up to 2 hours back).
   Exactly one advice is active; levels start at 51 / 101 / 151 / 201 / 301. */
async function advAqiValue() {
  const cfg = SETTINGS.aqi || {};
  if (cfg.on === false) return null;
  const ci = SETTINGS.config_items || {};
  const now = Math.floor(Date.now() / 1000);
  const from = now - 13 * 3600;
  const maps = {};
  for (const k of AQI_KEYS) {
    const src = (cfg[k] === "dev" || cfg[k] === "open-meteo-air") ? cfg[k] : "auto";
    const dm = new Map(), wm = new Map();
    if (src !== "open-meteo-air" && ci.dev_out === true && SETTINGS.sn_out) {
      const dk = aqiDevKey(k);
      if (dk) aqiHourMap(await aqiLoadDev(SETTINGS.sn_out, dk, from, now)).forEach((v, h) => dm.set(h, v));
    }
    if (src !== "dev" && ci.open_meteo_air !== false) {
      const pn = aqiWebParam(k);
      if (pn) {
        const w = await aqiLoadWeb(pn, from, now, false);
        aqiHourMap(w.fact).forEach((v, h) => wm.set(h, v));
      }
    }
    const m = new Map(wm);
    dm.forEach((v, h) => m.set(h, v));
    maps[k] = m;
  }
  const h0 = Math.floor(now / 3600);
  for (let h = h0; h >= h0 - 2; h--) {
    const v = aqiHourValue(maps, h);
    if (v !== null && isFinite(v)) return v;
  }
  return null;
}
async function advCheckAqi() {
  const ids = ["a70", "a71", "a72", "a73", "a74"];
  const v = await advAqiValue();
  if (v === null || !isFinite(v)) { advDropAll(ids); return; }
  advLevels(ids, [51, 101, 151, 201, 301], v, t => t * 0.9, true);
}
/* ============================ 7. TABLE OF CHECKS ============================
   One line per topic. The order is the order of running. */
advRegister({ name: "gas",      ids: ["a75", "a76", "a77", "a78", "a79", "a80", "a81", "a82"], run: advCheckGas });
advRegister({ name: "wind",     ids: ["a83", "a84"],                                         run: advCheckWind });
advRegister({ name: "lux",      ids: ["a85", "a86"],                                         run: advCheckLux });
advRegister({ name: "solar",    ids: ["a87", "a88"],                                         run: advCheckSolar });
advRegister({ name: "uv",       ids: ["a89", "a90", "a91", "a92"],                           run: advCheckUv });
advRegister({ name: "pollen",   ids: ["a93", "a94", "a95", "a96", "a97", "a98"],             run: advCheckPollen });
advRegister({ name: "methane",  ids: ["a99"],                                                run: advCheckCh4 });
advRegister({ name: "humidity", ids: ["a100", "a101", "a102", "a103"],                       run: advCheckHum });
advRegister({ name: "pm",       ids: ["a104", "a105", "a106", "a107", "a108", "a109", "a110", "a111"], run: advCheckPm });
advRegister({ name: "radiation", ids: ["a112", "a113", "a114", "a115", "a116"],              run: advCheckRad });
advRegister({ name: "pressure", ids: ["a01", "a10", "a34", "a02"],                          run: advCheckPressure });
advRegister({ name: "aqi",      ids: ["a70", "a71", "a72", "a73", "a74"],                    run: advCheckAqi });
advRegister({ name: "aurora",   ids: ["a117", "a118", "a119", "a120", "a121"],               run: advCheckAurora, every: 60000, first: 6000 });

/* ============================ 8. START ============================ */
if (document.readyState === "complete") advStart();
else window.addEventListener("load", advStart);