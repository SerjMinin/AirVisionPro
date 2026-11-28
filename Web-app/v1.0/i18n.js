/*
 * Copyright (c) 2026 Минин Сергей Александрович.
 * Licensed under the GNU Affero General Public License v3.0.
 * See LICENSE file in the project root for full license information.
 */

/*
 * AirVisionPro — localization (11 languages).
 */

/*
 * =====================================================================
 *  FILE STRUCTURE
 * =====================================================================
 *  This file holds ALL interface texts of the dashboard and the small
 *  engine that shows them in the language chosen by the user.
 *
 *  1. I18N          — the main dictionary: I18N[language][key] = text.
 *  2. LANG_LIST     — the languages shown in the language menu (order = menu order).
 *  3. RTL_LANGS     — languages written right-to-left (now only Arabic).
 *  4. Functions     — getLang / setLang / t / applyLang (language),
 *                     getTheme / setTheme / applyTheme (light/dark theme),
 *                     buildLangMenu / initUI (start-up of the page).
 *  5. Supplementary dictionaries (at the end of the file). They are merged
 *     into I18N when the file loads, so t() sees them like any other key:
 *       I18N_TD     — texts of the "AV_Danger analysis" block (Temperature tab).
 *       I18N_TABS3  — names of the tabs Precipitation, Visibility, Pollen.
 *       I18N_FEELS  — the chart line label "AV_Feels like".
 *       I18N_VIS    — texts of the Visibility tab (chart scale, dust, AOD).
 *
 *  LANGUAGES
 *    en, ru, zh-CN, zh-TW, es, ar, hi, pt-BR, fr, de, ja.
 *    English and Russian are complete. The other nine languages contain
 *    the core set only (login, status, range buttons, compass, parameter
 *    names). Every missing key falls back to English, so nothing breaks —
 *    the remaining translations are a separate planned task.
 *
 *  HOW A TEXT IS FOUND — t(key)
 *    1) the dictionary of the current language, 2) English, 3) the key itself.
 *    Newer texts are requested through prT(key, russianText) in settings.js,
 *    which uses the same dictionary and falls back to the given Russian text.
 *
 *  HOW TO USE A TEXT
 *    In JavaScript:  t("key")
 *    In HTML:        <span data-i18n="key">fallback</span>
 *                    <input data-i18n-ph="key">   (placeholder text)
 *    After a language change applyLang() rewrites all such elements and
 *    calls onLangChanged() (defined in app.js) to redraw tabs and charts.
 *
 *  HOW TO ADD A TEXT
 *    Add the key to "en" and "ru" (and to the other languages when they are
 *    translated). Never write a Russian text directly in the interface code.
 *    Key prefixes: p_* parameter tab names, r_* range buttons, set_* settings
 *    window, thr_* thresholds, adv_* smart advice, geomag_* magnetic storms,
 *    api_* / sh_* external services and smart home, td_* temperature danger,
 *    vis_* visibility tab, tab_* extra tabs.
 *
 *  HOW TO ADD A LANGUAGE
 *    Add the language object to I18N (with "_name" — the name shown in the
 *    menu), add its code to LANG_LIST, and to RTL_LANGS if it is right-to-left.
 *
 *  ORDER OF LOADING (dashboard.html): config.js -> i18n.js -> units.js -> ...
 *  This file must stay before every file that calls t().
 *
 *  KNOWN LEFTOVER
 *    The theme functions (getTheme / setTheme / applyTheme) do not belong to
 *    localization. They stay here until the light/dark theme stage, because
 *    every page of the site already depends on them.
 * =====================================================================
 */

const I18N = {
  en: { _name:"English", login_title:"AirVisionPro", email:"Email", password:"Password", enter:"Sign in", err_login:"Wrong email or password",
    indoor:"Indoor", outdoor:"Outdoor", version:"Version", settings:"Settings", logout:"Sign out", theme:"Theme",
    advice_default:"Tips will appear as sensor data arrives.",
    to_now:"To present", wind_now:"Current", wind_freq:"Frequency, %",
    r_24h:"24h", r_week:"Week", r_month:"Month", r_year:"Year",
    loading:"Loading…",
    set_title:"Settings", set_save:"Save", set_cancel:"Cancel", set_close:"Close",
    set_config:"Configuration", cfg_site:"Site only (Open-Meteo, OpenWeatherMap)", cfg_out:"Site + outdoor", cfg_full:"Site + outdoor + indoor",
    set_sources:"Data sources", src_sensor:"Device sensors",
    set_devices:"Devices", set_location:"Location", set_lat:"Latitude", set_lon:"Longitude", set_alt_sea:"Altitude a.s.l.", set_alt_ground:"Install height",
    set_tabs:"Visible tabs",
    set_page:"Parameter: ", set_unit:"Unit", unit_fixed:"fixed", unit_none:"none",
    set_rounding:"Temp. rounding", round_int:"Integer", round_1:"1 decimal",
    set_key:"Key", set_interval:"Send interval, min",
    set_pressure_thr:"Pressure thresholds", thr_anom_low:"Abnormally low", thr_low:"Low", thr_normal:"Normal", thr_high:"High", thr_anom_high:"Abnormally high",
    thr_auto:"Auto pressure recalc by altitude", thr_auto_hint:"Thresholds computed by altitude a.s.l.", thr_manual_hint:"Manual thresholds",
    tab_geomag:"Geomagnetic storms", tab_advice:"Smart tips", tab_smart:"Smart home",
    api_hint:"Send real sensor data to external services.", api_enable:"Enable", api_config:"Configure",
    api_soon:"Configuration dialog coming soon.", api_saved:"Saved.",
    adv_output:"Output settings", adv_mode:"Mode", adv_seq:"One by one", adv_marquee:"Marquee",
    adv_crit_first:"Critical important first", adv_list:"Tips list",
    adv_hint:"Uncheck to disable. Disabled = no data for your configuration.",
    advice_soon:"Smart tips — under development.",
    sh_title:"Home Assistant system", sh_json:"Send data as JSON", sh_mqtt:"Send data via MQTT API", sh_rest:"Send data via REST API", sh_config:"Settings",
    smart_soon:"Home Assistant / MQTT — under development.",
    geomag_soon:"Geomagnetic storms (NOAA SWPC, Kp) — under development.",
    geomag_load:"Loading NOAA SWPC data…", geomag_err:"Failed to load geomagnetic data.",
    geomag_calm:"calm", geomag_calm_desc:"Geomagnetic field is quiet, no storm.",
    geomag_updated:"Updated", geomag_source:"Source: NOAA SWPC (planetary Kp).",
    geomag_fact:"Observed", geomag_fcst:"Forecast", geomag_day:" day", geomag_aurora:"Aurora possible",
    geomag_d1:"Forecast, day 1", geomag_d2:"Forecast, day 2", geomag_d3:"Forecast, day 3",
    COMPASS:["N","NE","E","SE","S","SW","W","NW"],
    p_temp:"Temperature", p_rh:"Humidity", p_pressure:"Pressure", p_pm:"PM particles",
    p_rad:"Radiation", p_wind_spd:"Wind speed", p_wind_dir:"Wind direction", p_uv:"UV index", p_solar:"Solar rad.", p_lux:"Illuminance",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" },

  ru: { _name:"Русский", login_title:"AirVisionPro", email:"Email", password:"Пароль", enter:"Войти", err_login:"Неверный email или пароль",
    indoor:"Дом", outdoor:"Улица", version:"Версия", settings:"Настройки", logout:"Выйти", theme:"Тема",
    advice_default:"Советы появятся по мере поступления данных с датчиков.",
    to_now:"К настоящему", wind_now:"Текущее", wind_freq:"Повторяемость, %",
    r_24h:"24ч", r_week:"Неделя", r_month:"Месяц", r_year:"Год",
    loading:"Загрузка…",
    set_title:"Главные настройки", set_save:"Сохранить", set_cancel:"Отмена", set_close:"Закрыть",
    set_config:"Источники данных", cfg_site:"Только сайт (Open-Meteo, OpenWeatherMap)", cfg_out:"Сайт + уличное устройство", cfg_full:"Сайт + уличное + домашнее устройства",
    set_sources:"Источники данных", src_sensor:"Датчики устройств",
    set_devices:"Физические устройства", set_location:"Местоположение", set_lat:"Широта", set_lon:"Долгота", set_alt_sea:"Высота над уровнем моря", set_alt_ground:"Высота установки от земли",
    set_tabs:"Показывать вкладки",
    set_page:"Параметр: ", set_unit:"Единица", unit_fixed:"фиксированная", unit_none:"нет",
    set_rounding:"Округление темп.", round_int:"Целое", round_1:"1 знак",
    set_key:"Ключ", set_interval:"Интервал отправки, мин",
    set_pressure_thr:"Пороги давления", thr_anom_low:"Аномально низкое", thr_low:"Низкое", thr_normal:"Нормальное", thr_high:"Высокое", thr_anom_high:"Аномально высокое",
    thr_auto:"Авто пересчёт давления по высоте", thr_auto_hint:"Пороги рассчитаны по высоте над уровнем моря", thr_manual_hint:"Ручные пороги",
    tab_geomag:"Магнитные бури", tab_advice:"Умные советы", tab_smart:"Умный дом",
    api_hint:"Отдача данных реальных датчиков во внешние сервисы.", api_enable:"Включить", api_config:"Настроить",
    api_soon:"Окно настройки появится позже.", api_saved:"Сохранено.",
    adv_output:"Настройки вывода", adv_mode:"Режим", adv_seq:"По очереди", adv_marquee:"Бегущая строка",
    adv_crit_first:"Критические важные впереди", adv_list:"Список советов",
    adv_hint:"Снимите галку, чтобы отключить. Недоступно = нет данных по вашей конфигурации.",
    advice_soon:"Раздел в разработке.",
    sh_title:"Система Home Assistant", sh_json:"Отдаём данные в формате JSON", sh_mqtt:"Отдаём данные через MQTT API", sh_rest:"Отдаём данные через REST API", sh_config:"Настройки",
    smart_soon:"Раздел в разработке.",
    geomag_soon:"Магнитные бури (NOAA SWPC, Kp) — раздел в разработке.",
    geomag_load:"Загрузка данных NOAA SWPC…", geomag_err:"Не удалось загрузить данные о магнитных бурях.",
    geomag_calm:"спокойно", geomag_calm_desc:"Геомагнитное поле спокойное, бури нет.",
    geomag_updated:"Обновлено", geomag_source:"Источник: NOAA SWPC (планетарный Kp).",
    geomag_fact:"Факт", geomag_fcst:"Прогноз", geomag_day:" сутки", geomag_aurora:"Возможно сияние",
    geomag_d1:"Прогноз на первые сутки", geomag_d2:"Прогноз на вторые сутки", geomag_d3:"Прогноз на третьи сутки",
    COMPASS:["С","СВ","В","ЮВ","Ю","ЮЗ","З","СЗ"],
    p_temp:"Температура", p_rh:"Влажность", p_pressure:"Давление", p_pm:"Частицы PM",
    p_rad:"Радиация", p_wind_spd:"Скорость ветра", p_wind_dir:"Направление ветра", p_uv:"УФ-индекс", p_solar:"Солн. радиация", p_lux:"Освещённость",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" },

  "zh-CN": { _name:"中文（简体）", login_title:"AirVisionPro", email:"邮箱", password:"密码", enter:"登录", err_login:"邮箱或密码错误",
    indoor:"室内", outdoor:"室外", version:"版本", settings:"设置", logout:"退出", theme:"主题",
    advice_default:"数据到达后将显示提示。", to_now:"回到当前", wind_now:"当前", wind_freq:"频率, %",
    r_24h:"24小时", r_week:"周", r_month:"月", r_year:"年",
    loading:"加载中…",
    COMPASS:["北","东北","东","东南","南","西南","西","西北"],
    p_temp:"温度", p_rh:"湿度", p_pressure:"气压", p_pm:"PM颗粒物",
    p_rad:"辐射", p_wind_spd:"风速", p_wind_dir:"风向", p_uv:"紫外线指数", p_solar:"太阳辐射", p_lux:"照度",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" },

  "zh-TW": { _name:"中文（繁體）", login_title:"AirVisionPro", email:"電子郵件", password:"密碼", enter:"登入", err_login:"電子郵件或密碼錯誤",
    indoor:"室內", outdoor:"室外", version:"版本", settings:"設定", logout:"登出", theme:"主題",
    advice_default:"資料到達後將顯示提示。", to_now:"回到目前", wind_now:"目前", wind_freq:"頻率, %",
    r_24h:"24小時", r_week:"週", r_month:"月", r_year:"年",
    loading:"載入中…",
    COMPASS:["北","東北","東","東南","南","西南","西","西北"],
    p_temp:"溫度", p_rh:"濕度", p_pressure:"氣壓", p_pm:"PM顆粒物",
    p_rad:"輻射", p_wind_spd:"風速", p_wind_dir:"風向", p_uv:"紫外線指數", p_solar:"太陽輻射", p_lux:"照度",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" },

  es: { _name:"Español", login_title:"AirVisionPro", email:"Correo", password:"Contraseña", enter:"Entrar", err_login:"Correo o contraseña incorrectos",
    indoor:"Interior", outdoor:"Exterior", version:"Versión", settings:"Ajustes", logout:"Salir", theme:"Tema",
    advice_default:"Los consejos aparecerán a medida que lleguen los datos.", to_now:"Al presente", wind_now:"Actual", wind_freq:"Frecuencia, %",
    r_24h:"24h", r_week:"Semana", r_month:"Mes", r_year:"Año",
    loading:"Cargando…",
    COMPASS:["N","NE","E","SE","S","SO","O","NO"],
    p_temp:"Temperatura", p_rh:"Humedad", p_pressure:"Presión", p_pm:"Partículas PM",
    p_rad:"Radiación", p_wind_spd:"Vel. viento", p_wind_dir:"Dir. viento", p_uv:"Índice UV", p_solar:"Rad. solar", p_lux:"Iluminancia",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" },

  ar: { _name:"العربية", login_title:"AirVisionPro", email:"البريد الإلكتروني", password:"كلمة المرور", enter:"دخول", err_login:"بريد إلكتروني أو كلمة مرور غير صحيحة",
    indoor:"داخلي", outdoor:"خارجي", version:"الإصدار", settings:"الإعدادات", logout:"خروج", theme:"السمة",
    advice_default:"ستظهر النصائح عند وصول بيانات المستشعرات.", to_now:"إلى الآن", wind_now:"الحالي", wind_freq:"التكرار, %",
    r_24h:"24س", r_week:"أسبوع", r_month:"شهر", r_year:"سنة",
    loading:"جارٍ التحميل…",
    COMPASS:["ش","شق","ق","جق","ج","جغ","غ","شغ"],
    p_temp:"درجة الحرارة", p_rh:"الرطوبة", p_pressure:"الضغط", p_pm:"جسيمات PM",
    p_rad:"الإشعاع", p_wind_spd:"سرعة الرياح", p_wind_dir:"اتجاه الرياح", p_uv:"مؤشر UV", p_solar:"الإشعاع الشمسي", p_lux:"الإضاءة",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" },

  hi: { _name:"हिन्दी", login_title:"AirVisionPro", email:"ईमेल", password:"पासवर्ड", enter:"साइन इन", err_login:"गलत ईमेल या पासवर्ड",
    indoor:"अंदर", outdoor:"बाहर", version:"संस्करण", settings:"सेटिंग्स", logout:"साइन आउट", theme:"थीम",
    advice_default:"सेंसर डेटा आने पर सुझाव दिखाई देंगे।", to_now:"वर्तमान तक", wind_now:"वर्तमान", wind_freq:"आवृत्ति, %",
    r_24h:"24घं", r_week:"सप्ताह", r_month:"माह", r_year:"वर्ष",
    loading:"लोड हो रहा है…",
    COMPASS:["उ","उपू","पू","दपू","द","दप","प","उप"],
    p_temp:"तापमान", p_rh:"आर्द्रता", p_pressure:"दबाव", p_pm:"PM कण",
    p_rad:"विकिरण", p_wind_spd:"हवा की गति", p_wind_dir:"हवा की दिशा", p_uv:"UV सूचकांक", p_solar:"सौर विकिरण", p_lux:"प्रकाश",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" },

  "pt-BR": { _name:"Português", login_title:"AirVisionPro", email:"E-mail", password:"Senha", enter:"Entrar", err_login:"E-mail ou senha incorretos",
    indoor:"Interno", outdoor:"Externo", version:"Versão", settings:"Configurações", logout:"Sair", theme:"Tema",
    advice_default:"As dicas aparecerão conforme os dados chegarem.", to_now:"Ao presente", wind_now:"Atual", wind_freq:"Frequência, %",
    r_24h:"24h", r_week:"Semana", r_month:"Mês", r_year:"Ano",
    loading:"Carregando…",
    COMPASS:["N","NE","L","SE","S","SO","O","NO"],
    p_temp:"Temperatura", p_rh:"Umidade", p_pressure:"Pressão", p_pm:"Partículas PM",
    p_rad:"Radiação", p_wind_spd:"Vel. vento", p_wind_dir:"Dir. vento", p_uv:"Índice UV", p_solar:"Rad. solar", p_lux:"Iluminância",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" },

  fr: { _name:"Français", login_title:"AirVisionPro", email:"E-mail", password:"Mot de passe", enter:"Se connecter", err_login:"E-mail ou mot de passe incorrect",
    indoor:"Intérieur", outdoor:"Extérieur", version:"Version", settings:"Paramètres", logout:"Déconnexion", theme:"Thème",
    advice_default:"Les conseils apparaîtront à mesure que les données arrivent.", to_now:"Au présent", wind_now:"Actuel", wind_freq:"Fréquence, %",
    r_24h:"24h", r_week:"Semaine", r_month:"Mois", r_year:"Année",
    loading:"Chargement…",
    COMPASS:["N","NE","E","SE","S","SO","O","NO"],
    p_temp:"Température", p_rh:"Humidité", p_pressure:"Pression", p_pm:"Particules PM",
    p_rad:"Radiation", p_wind_spd:"Vit. vent", p_wind_dir:"Dir. vent", p_uv:"Indice UV", p_solar:"Rad. solaire", p_lux:"Éclairement",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" },

  de: { _name:"Deutsch", login_title:"AirVisionPro", email:"E-Mail", password:"Passwort", enter:"Anmelden", err_login:"Falsche E-Mail oder Passwort",
    indoor:"Innen", outdoor:"Außen", version:"Version", settings:"Einstellungen", logout:"Abmelden", theme:"Thema",
    advice_default:"Tipps erscheinen, sobald Sensordaten eintreffen.", to_now:"Zur Gegenwart", wind_now:"Aktuell", wind_freq:"Häufigkeit, %",
    r_24h:"24Std", r_week:"Woche", r_month:"Monat", r_year:"Jahr",
    loading:"Wird geladen…",
    COMPASS:["N","NO","O","SO","S","SW","W","NW"],
    p_temp:"Temperatur", p_rh:"Luftfeuchte", p_pressure:"Luftdruck", p_pm:"PM-Partikel",
    p_rad:"Strahlung", p_wind_spd:"Windgeschw.", p_wind_dir:"Windrichtung", p_uv:"UV-Index", p_solar:"Solarstrahlung", p_lux:"Beleuchtung",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" },

  ja: { _name:"日本語", login_title:"AirVisionPro", email:"メール", password:"パスワード", enter:"ログイン", err_login:"メールまたはパスワードが違います",
    indoor:"屋内", outdoor:"屋外", version:"バージョン", settings:"設定", logout:"ログアウト", theme:"テーマ",
    advice_default:"センサーデータが届くとヒントが表示されます。", to_now:"現在へ", wind_now:"現在", wind_freq:"頻度, %",
    r_24h:"24時間", r_week:"週", r_month:"月", r_year:"年",
    loading:"読み込み中…",
    COMPASS:["北","北東","東","南東","南","南西","西","北西"],
    p_temp:"気温", p_rh:"湿度", p_pressure:"気圧", p_pm:"PM粒子",
    p_rad:"放射線", p_wind_spd:"風速", p_wind_dir:"風向", p_uv:"UV指数", p_solar:"日射", p_lux:"照度",
    p_hcho:"CH₂O", p_ch4:"CH₄", p_co:"CO", p_co2:"CO₂", p_nh3:"NH₃", p_no:"NO", p_no2:"NO₂", p_o3:"O₃", p_so2:"SO₂", p_aqi:"AQI" }
};

const LANG_LIST = ["en","ru","zh-CN","zh-TW","es","ar","hi","pt-BR","fr","de","ja"];
const RTL_LANGS = ["ar"];

/* ===== Language ===== */
function getLang() { return localStorage.getItem("avp_lang") || "en"; }
function setLang(code) { localStorage.setItem("avp_lang", code); applyLang(); }
function t(key) {
  const lang = getLang();
  return (I18N[lang] && I18N[lang][key] !== undefined) ? I18N[lang][key] : (I18N.en[key] !== undefined ? I18N.en[key] : key);
}
function applyLang() {
  const lang = getLang();
  document.documentElement.setAttribute("dir", RTL_LANGS.includes(lang) ? "rtl" : "ltr");
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.getAttribute("data-i18n")); });
  document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.getAttribute("data-i18n-ph")); });
  if (typeof onLangChanged === "function") onLangChanged();
}

/* ===== Theme (see KNOWN LEFTOVER in the file header) ===== */
function getTheme() { return localStorage.getItem("avp_theme") || "dark"; }
function setTheme(name) {
  localStorage.setItem("avp_theme", name);
  document.documentElement.setAttribute("data-theme", name);
  if (typeof onThemeChanged === "function") onThemeChanged();
}
function applyTheme() { document.documentElement.setAttribute("data-theme", getTheme()); }

/* ===== Language menu and page start-up ===== */
function buildLangMenu() {
  const menu = document.getElementById("lang-menu");
  if (!menu) return;
  menu.innerHTML = "";
  LANG_LIST.forEach(code => {
    const b = document.createElement("button");
    b.textContent = I18N[code]._name;
    b.onclick = () => { setLang(code); menu.classList.remove("open"); };
    menu.appendChild(b);
  });
}

function initUI() {
  applyTheme(); buildLangMenu(); applyLang();
  const btn = document.getElementById("lang-btn");
  const menu = document.getElementById("lang-menu");
  if (btn && menu) {
    btn.onclick = e => { e.stopPropagation(); menu.classList.toggle("open"); };
    document.addEventListener("click", () => menu.classList.remove("open"));
  }
}
document.addEventListener("DOMContentLoaded", initUI);

/* =====================================================================
 *  SUPPLEMENTARY DICTIONARIES — merged into I18N when the file loads
 * ===================================================================== */

/* Texts of the "AV_Danger analysis" block (Temperature tab) */
const I18N_TD = {
  en:{ td_title:"AV_Danger analysis", td_auto:"Auto", td_dev:"Outdoor device" },
  ru:{ td_title:"AV_Анализ опасности", td_auto:"Авто", td_dev:"Уличное устройство" },
  "zh-CN":{ td_title:"AV_危险分析", td_auto:"自动", td_dev:"室外设备" },
  "zh-TW":{ td_title:"AV_危險分析", td_auto:"自動", td_dev:"室外設備" },
  es:{ td_title:"AV_Análisis de peligro", td_auto:"Auto", td_dev:"Dispositivo exterior" },
  ar:{ td_title:"AV_تحليل الخطر", td_auto:"تلقائي", td_dev:"الجهاز الخارجي" },
  hi:{ td_title:"AV_खतरा विश्लेषण", td_auto:"स्वचालित", td_dev:"बाहरी डिवाइस" },
  "pt-BR":{ td_title:"AV_Análise de perigo", td_auto:"Auto", td_dev:"Dispositivo externo" },
  fr:{ td_title:"AV_Analyse de danger", td_auto:"Auto", td_dev:"Appareil extérieur" },
  de:{ td_title:"AV_Gefahrenanalyse", td_auto:"Auto", td_dev:"Außengerät" },
  ja:{ td_title:"AV_危険分析", td_auto:"自動", td_dev:"屋外デバイス" }
};
for (const l in I18N_TD) Object.assign(I18N[l], I18N_TD[l]);

/* Names of the tabs Precipitation, Visibility, Pollen */
const I18N_TABS3 = {
  en:{ p_precip:"Precipitation", p_vis:"Visibility", p_pollen:"Pollen" },
  ru:{ p_precip:"Осадки", p_vis:"Видимость", p_pollen:"Пыльца" },
  "zh-CN":{ p_precip:"降水", p_vis:"能见度", p_pollen:"花粉" },
  "zh-TW":{ p_precip:"降水", p_vis:"能見度", p_pollen:"花粉" },
  es:{ p_precip:"Precipitación", p_vis:"Visibilidad", p_pollen:"Polen" },
  ar:{ p_precip:"الهطول", p_vis:"الرؤية", p_pollen:"حبوب اللقاح" },
  hi:{ p_precip:"वर्षा", p_vis:"दृश्यता", p_pollen:"पराग" },
  "pt-BR":{ p_precip:"Precipitação", p_vis:"Visibilidade", p_pollen:"Pólen" },
  fr:{ p_precip:"Précipitations", p_vis:"Visibilité", p_pollen:"Pollen" },
  de:{ p_precip:"Niederschlag", p_vis:"Sicht", p_pollen:"Pollen" },
  ja:{ p_precip:"降水", p_vis:"視程", p_pollen:"花粉" }
};
for (const l in I18N_TABS3) Object.assign(I18N[l], I18N_TABS3[l]);

/* Chart line label "AV_Feels like" (key td_feels), 11 languages */
const I18N_FEELS = { en:"Feels like", ru:"Ощущается как", "zh-CN":"体感温度", "zh-TW":"體感溫度",
  es:"Sensación térmica", ar:"درجة الحرارة المحسوسة", hi:"महसूस होता है", "pt-BR":"Sensação térmica",
  fr:"Ressenti", de:"Gefühlt", ja:"体感温度" };
for (const l in I18N_FEELS) I18N[l].td_feels = I18N_FEELS[l];

/* Texts of the Visibility tab: chart scale, dust, aerosol optical depth (AOD) */
const I18N_VIS = {
  vis_title: { en:"Chart scale", ru:"Масштаб на графике", "zh-CN":"图表比例", "zh-TW":"圖表比例", es:"Escala en el gráfico", ar:"مقياس الرسم", hi:"ग्राफ़ का स्केल", "pt-BR":"Escala no gráfico", fr:"Échelle du graphique", de:"Maßstab im Diagramm", ja:"グラフの倍率" },
  vis_dust:  { en:"Dust", ru:"Пыль", "zh-CN":"沙尘", "zh-TW":"沙塵", es:"Polvo", ar:"الغبار", hi:"धूल", "pt-BR":"Poeira", fr:"Poussière", de:"Staub", ja:"ダスト" },
  vis_aod:   { en:"Aerosol optical depth (AOD)", ru:"Оптическая плотность (AOD)", "zh-CN":"气溶胶光学厚度 (AOD)", "zh-TW":"氣溶膠光學厚度 (AOD)", es:"Profundidad óptica de aerosoles (AOD)", ar:"العمق البصري للهباء الجوي (AOD)", hi:"एरोसोल ऑप्टिकल डेप्थ (AOD)", "pt-BR":"Profundidade óptica de aerossóis (AOD)", fr:"Épaisseur optique des aérosols (AOD)", de:"Aerosol-Optische-Dicke (AOD)", ja:"エアロゾル光学的厚さ (AOD)" },
  vis_m:     { en:"m", ru:"м", "zh-CN":"米", "zh-TW":"公尺", es:"m", ar:"م", hi:"मी", "pt-BR":"m", fr:"m", de:"m", ja:"m" },
  vis_ug:    { en:"µg/m³", ru:"мкг/м³", "zh-CN":"微克/立方米", "zh-TW":"微克/立方公尺", es:"µg/m³", ar:"µg/m³", hi:"µg/m³", "pt-BR":"µg/m³", fr:"µg/m³", de:"µg/m³", ja:"µg/m³" },
  vis_dust_d: {
    en:"Near-ground dust: sandstorms, desert dust. Usually 0–50 µg/m³, hundreds in a dust storm. The line is drawn multiplied by this factor so it is visible next to visibility in metres. The real value is shown in the tooltip on hover.",
    ru:"Пыль у земли: песчаные бури, пыль из пустынь. Обычно 0–50 мкг/м³, при пылевой буре — сотни. Линия рисуется умноженной на этот множитель, чтобы быть видной рядом с видимостью в метрах. Настоящее значение — в подсказке при наведении.",
    "zh-CN":"近地面沙尘：沙尘暴、沙漠扬尘。通常为 0–50 µg/m³，沙尘暴时可达数百。曲线按此倍数放大显示，以便与以米为单位的能见度对照。鼠标悬停时提示框显示真实数值。",
    "zh-TW":"近地面沙塵：沙塵暴、沙漠揚塵。通常為 0–50 µg/m³，沙塵暴時可達數百。曲線依此倍數放大顯示，以便與以公尺為單位的能見度對照。滑鼠懸停時提示框顯示真實數值。",
    es:"Polvo cerca del suelo: tormentas de arena, polvo del desierto. Normalmente 0–50 µg/m³; en una tormenta de polvo, cientos. La línea se dibuja multiplicada por este factor para que se vea junto a la visibilidad en metros. El valor real aparece al pasar el cursor.",
    ar:"الغبار قرب سطح الأرض: العواصف الرملية وغبار الصحراء. عادةً 0–50 µg/m³ وتصل إلى مئات أثناء العاصفة الغبارية. يُرسم الخط مضروبًا في هذا المعامل ليظهر بجانب الرؤية بالأمتار. تظهر القيمة الحقيقية في التلميح عند تمرير المؤشر.",
    hi:"ज़मीन के पास की धूल: रेतीले तूफ़ान, रेगिस्तानी धूल। आमतौर पर 0–50 µg/m³, धूल भरी आँधी में सैकड़ों। रेखा को इस गुणक से गुणा करके दिखाया जाता है ताकि वह मीटर में दृश्यता के पास दिखे। असली मान कर्सर ले जाने पर दिखता है।",
    "pt-BR":"Poeira perto do solo: tempestades de areia, poeira do deserto. Normalmente 0–50 µg/m³; em tempestade de poeira, centenas. A linha é desenhada multiplicada por este fator para aparecer junto da visibilidade em metros. O valor real aparece ao passar o cursor.",
    fr:"Poussière près du sol : tempêtes de sable, poussière du désert. Généralement 0–50 µg/m³, des centaines lors d'une tempête de poussière. La courbe est tracée multipliée par ce facteur pour être visible à côté de la visibilité en mètres. La valeur réelle s'affiche au survol.",
    de:"Staub in Bodennähe: Sandstürme, Wüstenstaub. Meist 0–50 µg/m³, bei Staubsturm Hunderte. Die Linie wird mit diesem Faktor multipliziert gezeichnet, damit sie neben der Sichtweite in Metern sichtbar ist. Der echte Wert steht im Tooltip beim Darüberfahren.",
    ja:"地表付近のダスト：砂嵐や砂漠の砂塵。通常は 0–50 µg/m³、砂嵐では数百になります。メートル単位の視程と並べて見えるよう、線はこの倍率を掛けて描かれます。実際の値はカーソルを合わせたときのヒントに表示されます。"
  },
  vis_aod_d: {
    en:"Shows how much haze, smoke and dust weaken sunlight. No units. Up to 0.1 — clean air; 0.1–0.4 — light haze; 0.4–1 — heavy haze or smog; above 1 — wildfire smoke or dust storm. The line is drawn multiplied by the factor; the real value is in the tooltip on hover.",
    ru:"Показывает, насколько дымка, дым и пыль ослабляют солнечный свет. Единиц нет. До 0,1 — чистый воздух; 0,1–0,4 — лёгкая дымка; 0,4–1 — сильная дымка или смог; выше 1 — дым пожаров или пылевая буря. Линия рисуется умноженной на множитель; настоящее значение — в подсказке при наведении.",
    "zh-CN":"表示霾、烟和沙尘对阳光的削弱程度，无单位。0.1 以下：空气洁净；0.1–0.4：轻度霾；0.4–1：重度霾或烟雾；1 以上：山火烟尘或沙尘暴。曲线按倍数放大显示，鼠标悬停时提示框显示真实数值。",
    "zh-TW":"表示霾、煙與沙塵對陽光的削弱程度，無單位。0.1 以下：空氣潔淨；0.1–0.4：輕度霾；0.4–1：重度霾或煙霧；1 以上：山火煙塵或沙塵暴。曲線依倍數放大顯示，滑鼠懸停時提示框顯示真實數值。",
    es:"Indica cuánto debilitan la luz solar la bruma, el humo y el polvo. Sin unidades. Hasta 0,1: aire limpio; 0,1–0,4: bruma ligera; 0,4–1: bruma intensa o smog; más de 1: humo de incendios o tormenta de polvo. La línea se dibuja multiplicada por el factor; el valor real aparece al pasar el cursor.",
    ar:"يبيّن مقدار إضعاف الضباب الدخاني والدخان والغبار لضوء الشمس. بلا وحدات. حتى 0.1: هواء نظيف؛ 0.1–0.4: ضباب خفيف؛ 0.4–1: ضباب كثيف أو سموغ؛ فوق 1: دخان حرائق أو عاصفة غبار. يُرسم الخط مضروبًا في المعامل، وتظهر القيمة الحقيقية في التلميح عند تمرير المؤشر.",
    hi:"बताता है कि धुंध, धुआँ और धूल सूरज की रोशनी को कितना कम करते हैं। इकाई नहीं। 0.1 तक: साफ़ हवा; 0.1–0.4: हल्की धुंध; 0.4–1: घनी धुंध या स्मॉग; 1 से ऊपर: जंगल की आग का धुआँ या धूल भरी आँधी। रेखा गुणक से गुणा करके दिखाई जाती है; असली मान कर्सर ले जाने पर दिखता है।",
    "pt-BR":"Mostra quanto a névoa, a fumaça e a poeira enfraquecem a luz solar. Sem unidade. Até 0,1: ar limpo; 0,1–0,4: névoa leve; 0,4–1: névoa forte ou smog; acima de 1: fumaça de incêndios ou tempestade de poeira. A linha é desenhada multiplicada pelo fator; o valor real aparece ao passar o cursor.",
    fr:"Indique à quel point la brume, la fumée et la poussière atténuent la lumière du soleil. Sans unité. Jusqu'à 0,1 : air pur ; 0,1–0,4 : brume légère ; 0,4–1 : forte brume ou smog ; au-delà de 1 : fumée d'incendies ou tempête de poussière. La courbe est multipliée par le facteur ; la valeur réelle s'affiche au survol.",
    de:"Zeigt, wie stark Dunst, Rauch und Staub das Sonnenlicht abschwächen. Ohne Einheit. Bis 0,1: saubere Luft; 0,1–0,4: leichter Dunst; 0,4–1: starker Dunst oder Smog; über 1: Waldbrandrauch oder Staubsturm. Die Linie wird mit dem Faktor multipliziert gezeichnet; der echte Wert steht im Tooltip.",
    ja:"もや・煙・ダストが太陽光をどれだけ弱めるかを示します。単位はありません。0.1 まで：きれいな空気、0.1–0.4：軽いもや、0.4–1：濃いもややスモッグ、1 超：山火事の煙や砂嵐。線は倍率を掛けて描かれ、実際の値はカーソルを合わせたときのヒントに表示されます。"
  }
};
for (const k in I18N_VIS) for (const l in I18N_VIS[k]) if (I18N[l]) I18N[l][k] = I18N_VIS[k][l];