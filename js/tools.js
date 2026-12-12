/* Daybreak — winter tools: daylight, countdown, walk window, time zones, community. */
(function () {
  "use strict";

  // ---------------------------------------------------------------- helpers
  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem("daybreak:" + key); return v === null ? fallback : JSON.parse(v); }
      catch { return fallback; }
    },
    set(key, value) { try { localStorage.setItem("daybreak:" + key, JSON.stringify(value)); } catch { /* private mode */ } },
  };
  const search = (q) => "https://www.google.com/search?q=" + encodeURIComponent(q);
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;

  const fmtTime = (ms, tz) => new Date(ms).toLocaleTimeString([], { timeZone: tz, hour: "numeric", minute: "2-digit" });
  const fmtDur = (ms) => {
    const total = Math.round(Math.abs(ms) / MIN);
    const h = Math.floor(total / 60), m = total % 60;
    return h ? `${h}h ${m}m` : `${m} min`;
  };
  const fmtDiff = (ms) => {
    const s = Math.round(Math.abs(ms) / 1000);
    const m = Math.floor(s / 60), r = s % 60;
    return (m ? `${m} min ` : "") + `${r} sec`;
  };
  const dateObj = (d) => new Date(Date.UTC(d.y, d.m - 1, d.d, 12));
  const fmtDate = (d, opts = { weekday: "short", month: "short", day: "numeric" }) =>
    dateObj(d).toLocaleDateString([], { ...opts, timeZone: "UTC" });
  const daysBetween = (a, b) => Math.round((dateObj(b) - dateObj(a)) / DAY);

  // Offset (ms) of a time zone from UTC at a given instant.
  function tzOffset(ms, tz) {
    const p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
      .formatToParts(new Date(ms)).forEach((x) => (p[x.type] = x.value));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
  }
  // Instant for a wall-clock time on a calendar date in a time zone.
  function zoned(date, h, m, tz) {
    const guess = Date.UTC(date.y, date.m - 1, date.d, h, m);
    let t = guess - tzOffset(guess, tz);
    t = guess - tzOffset(t, tz);
    return t;
  }
  const hourIn = (ms, tz) => Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(new Date(ms))) % 24;
  const offsetLabel = (tz) => {
    const o = tzOffset(Date.now(), tz) / HOUR;
    const sign = o >= 0 ? "+" : "−";
    const a = Math.abs(o);
    return `UTC${sign}${Math.floor(a)}${a % 1 ? ":" + String(Math.round((a % 1) * 60)).padStart(2, "0") : ""}`;
  };
  const myTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  // ---------------------------------------------------------------- cities
  const CITIES = [
    ["New York", "USA", 40.71, -74.01, "America/New_York"], ["Boston", "USA", 42.36, -71.06, "America/New_York"],
    ["Philadelphia", "USA", 39.95, -75.17, "America/New_York"], ["Washington, DC", "USA", 38.91, -77.04, "America/New_York"],
    ["Atlanta", "USA", 33.75, -84.39, "America/New_York"], ["Miami", "USA", 25.76, -80.19, "America/New_York"],
    ["Detroit", "USA", 42.33, -83.05, "America/Detroit"], ["Chicago", "USA", 41.88, -87.63, "America/Chicago"],
    ["Minneapolis", "USA", 44.98, -93.27, "America/Chicago"], ["Houston", "USA", 29.76, -95.37, "America/Chicago"],
    ["Denver", "USA", 39.74, -104.99, "America/Denver"], ["Los Angeles", "USA", 34.05, -118.24, "America/Los_Angeles"],
    ["San Francisco", "USA", 37.77, -122.42, "America/Los_Angeles"], ["Portland", "USA", 45.52, -122.68, "America/Los_Angeles"],
    ["Seattle", "USA", 47.61, -122.33, "America/Los_Angeles"], ["Anchorage", "USA", 61.22, -149.9, "America/Anchorage"],
    ["Honolulu", "USA", 21.31, -157.86, "Pacific/Honolulu"], ["Toronto", "Canada", 43.65, -79.38, "America/Toronto"],
    ["Montreal", "Canada", 45.5, -73.57, "America/Toronto"], ["Vancouver", "Canada", 49.28, -123.12, "America/Vancouver"],
    ["Mexico City", "Mexico", 19.43, -99.13, "America/Mexico_City"], ["Bogotá", "Colombia", 4.71, -74.07, "America/Bogota"],
    ["Lima", "Peru", -12.05, -77.04, "America/Lima"], ["São Paulo", "Brazil", -23.55, -46.63, "America/Sao_Paulo"],
    ["Buenos Aires", "Argentina", -34.6, -58.38, "America/Argentina/Buenos_Aires"], ["Reykjavík", "Iceland", 64.15, -21.94, "Atlantic/Reykjavik"],
    ["Dublin", "Ireland", 53.35, -6.26, "Europe/Dublin"], ["London", "UK", 51.51, -0.13, "Europe/London"],
    ["Paris", "France", 48.86, 2.35, "Europe/Paris"], ["Madrid", "Spain", 40.42, -3.7, "Europe/Madrid"],
    ["Amsterdam", "Netherlands", 52.37, 4.9, "Europe/Amsterdam"], ["Berlin", "Germany", 52.52, 13.4, "Europe/Berlin"],
    ["Rome", "Italy", 41.9, 12.5, "Europe/Rome"], ["Oslo", "Norway", 59.91, 10.75, "Europe/Oslo"],
    ["Stockholm", "Sweden", 59.33, 18.07, "Europe/Stockholm"], ["Helsinki", "Finland", 60.17, 24.94, "Europe/Helsinki"],
    ["Warsaw", "Poland", 52.23, 21.01, "Europe/Warsaw"], ["Istanbul", "Türkiye", 41.01, 28.98, "Europe/Istanbul"],
    ["Cairo", "Egypt", 30.04, 31.24, "Africa/Cairo"], ["Lagos", "Nigeria", 6.52, 3.38, "Africa/Lagos"],
    ["Nairobi", "Kenya", -1.29, 36.82, "Africa/Nairobi"], ["Johannesburg", "South Africa", -26.2, 28.05, "Africa/Johannesburg"],
    ["Dubai", "UAE", 25.2, 55.27, "Asia/Dubai"], ["Karachi", "Pakistan", 24.86, 67.01, "Asia/Karachi"],
    ["Mumbai", "India", 19.08, 72.88, "Asia/Kolkata"], ["Delhi", "India", 28.61, 77.21, "Asia/Kolkata"],
    ["Dhaka", "Bangladesh", 23.81, 90.41, "Asia/Dhaka"], ["Bangkok", "Thailand", 13.76, 100.5, "Asia/Bangkok"],
    ["Singapore", "Singapore", 1.35, 103.82, "Asia/Singapore"], ["Manila", "Philippines", 14.6, 120.98, "Asia/Manila"],
    ["Hong Kong", "China", 22.32, 114.17, "Asia/Hong_Kong"], ["Shanghai", "China", 31.23, 121.47, "Asia/Shanghai"],
    ["Beijing", "China", 39.9, 116.41, "Asia/Shanghai"], ["Seoul", "South Korea", 37.57, 126.98, "Asia/Seoul"],
    ["Tokyo", "Japan", 35.68, 139.69, "Asia/Tokyo"], ["Sydney", "Australia", -33.87, 151.21, "Australia/Sydney"],
    ["Melbourne", "Australia", -37.81, 144.96, "Australia/Melbourne"], ["Auckland", "New Zealand", -36.85, 174.76, "Pacific/Auckland"],
  ].map(([name, country, lat, lon, tz]) => ({ name, country, lat, lon, tz }));

  function getCity() {
    const saved = store.get("city", null);
    if (saved && typeof saved.lat === "number") return saved;
    return CITIES.find((c) => c.tz === myTz()) || CITIES.find((c) => c.name === "Chicago");
  }
  const setCity = (c) => store.set("city", { name: c.name, country: c.country, lat: c.lat, lon: c.lon, tz: c.tz });

  // Shared city picker shown at the top of the light-based pages.
  function cityBar(el, onChange) {
    const city = getCity();
    el.innerHTML = `
      <div class="city-bar">
        <div class="current">📍 ${esc(city.name)} <small>${esc(city.country || "")} · ${esc(city.tz)}</small></div>
        <button class="btn ghost" data-act="change">Change city</button>
      </div>
      <form class="card hidden" data-role="finder" style="margin:-10px 0 22px">
        <div class="row">
          <label class="field" style="flex:1">Enter a city
            <input type="text" name="q" placeholder="e.g. Minneapolis, Oslo, Manila" required>
          </label>
          <button class="btn">Search</button>
        </div>
        <div class="suggestions" data-role="results"></div>
      </form>`;
    const finder = $("[data-role=finder]", el), results = $("[data-role=results]", el);
    $("[data-act=change]", el).onclick = () => { finder.classList.toggle("hidden"); $("input", finder).focus(); };

    const choose = (c) => { setCity(c); onChange(); };
    const showResults = (list) => {
      results.innerHTML = "";
      list.forEach((c) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = `${c.name}${c.region ? ", " + c.region : ""}${c.country ? " — " + c.country : ""}`;
        b.onclick = () => choose(c);
        results.appendChild(b);
      });
    };
    finder.onsubmit = async (e) => {
      e.preventDefault();
      const q = $("input", finder).value.trim();
      if (!q) return;
      const local = CITIES.filter((c) => c.name.toLowerCase().startsWith(q.toLowerCase()));
      if (local.length === 1) return choose(local[0]);
      results.innerHTML = `<span class="muted small">Searching…</span>`;
      try {
        const r = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=" + encodeURIComponent(q));
        const data = await r.json();
        const found = (data.results || []).filter((x) => x.timezone).map((x) => ({
          name: x.name, region: x.admin1 || "", country: x.country || "", lat: x.latitude, lon: x.longitude, tz: x.timezone,
        }));
        const merged = [...local, ...found.filter((f) => !local.some((l) => l.name === f.name && l.country === f.country))];
        if (merged.length) showResults(merged);
        else results.innerHTML = `<span class="error">Couldn't find “${esc(q)}”. Try a nearby larger city.</span>`;
      } catch {
        if (local.length) showResults(local);
        else results.innerHTML = `<span class="error">City search is offline right now. Try one of: ${CITIES.slice(0, 8).map((c) => esc(c.name)).join(", ")}…</span>`;
      }
    };
  }

  // Solstice instants (UTC). Days start lengthening right after these.
  const SOLSTICES = [
    "2025-12-21T15:03Z", "2026-06-21T08:24Z", "2026-12-21T20:50Z", "2027-06-21T14:11Z", "2027-12-22T02:42Z",
    "2028-06-20T20:02Z", "2028-12-21T08:19Z", "2029-06-21T01:48Z", "2029-12-21T14:14Z", "2030-06-21T07:31Z",
    "2030-12-21T20:09Z", "2031-06-21T13:17Z", "2031-12-22T01:55Z",
  ].map((s) => Date.parse(s));
  // The next solstice after which days get longer where you are (Dec in north, Jun in south).
  function nextBrightTurn(lat, now = Date.now()) {
    const wantDec = lat >= 0;
    const ms = SOLSTICES.find((t) => t > now && (new Date(t).getUTCMonth() === 11) === wantDec);
    const last = [...SOLSTICES].reverse().find((t) => t <= now && (new Date(t).getUTCMonth() === 11) === wantDec);
    return { next: ms || null, last: last || null };
  }

  function sunToday(city, offsetDays = 0) {
    const date = Sun.addDays(Sun.localDate(city.tz), offsetDays);
    return { date, ...Sun.sunTimes(date.y, date.m, date.d, city.lat, city.lon) };
  }

  // A 24-hour strip showing daylight (and optionally a highlighted window).
  function daybar(city, date, sun, windows = []) {
    const start = zoned(date, 0, 0, city.tz);
    const end = zoned(Sun.addDays(date, 1), 0, 0, city.tz);
    const pct = (t) => Math.max(0, Math.min(100, ((t - start) / (end - start)) * 100));
    let light = "";
    if (sun.polar === "day") light = `<div class="light" style="left:0;width:100%"></div>`;
    else if (sun.sunrise) light = `<div class="light" style="left:${pct(sun.sunrise)}%;width:${pct(sun.sunset) - pct(sun.sunrise)}%"></div>`;
    const wins = windows.map(([a, b]) => `<div class="window-mark" style="left:${pct(a)}%;width:${pct(b) - pct(a)}%"></div>`).join("");
    const now = Date.now();
    const nowMark = now >= start && now < end ? `<div class="now" style="left:${pct(now)}%" title="Now"></div>` : "";
    return `<div class="daybar" role="img" aria-label="Daylight from ${sun.sunrise ? fmtTime(sun.sunrise, city.tz) : "—"} to ${sun.sunset ? fmtTime(sun.sunset, city.tz) : "—"}">${light}${wins}${nowMark}</div>
      <div class="daybar-scale"><span>12 AM</span><span>6 AM</span><span>Noon</span><span>6 PM</span><span>12 AM</span></div>`;
  }

  // ---------------------------------------------------------------- shared plumbing
  let cleanups = [];
  const onLeave = (fn) => cleanups.push(fn);
  // Render a tool and return a function that stops its timers.
  function mount(render, el) {
    const outer = cleanups;
    cleanups = [];
    render(el);
    const mine = cleanups;
    cleanups = outer;
    return () => mine.forEach((fn) => fn());
  }
  let statusHook = () => {};
  const setStatus = (t) => statusHook(t);
  function renderDaylight(el) {
    el.innerHTML = `<div class="page"><p class="eyebrow">Daylight tracker</p><h1>How much light do you get today?</h1><div data-role="city"></div><div data-role="out"></div></div>`;
    const draw = () => {
      cityBar($("[data-role=city]", el), draw);
      const city = getCity();
      const t = sunToday(city), y = sunToday(city, -1), tm = sunToday(city, 1);
      const out = $("[data-role=out]", el);
      const delta = t.daylightMs - y.daylightMs;
      const turn = Sun.nextTurningPoint(t.date, city.lat, city.lon);
      const bright = nextBrightTurn(city.lat);
      const growing = tm.daylightMs >= t.daylightMs;

      let trend;
      if (growing) {
        trend = `<div class="callout green"><p><strong>Days are getting longer. ☀️</strong> You gained ${fmtDiff(delta)} of daylight since yesterday.</p>
          ${turn.date ? `<p>They'll keep growing until around ${fmtDate(turn.date, { month: "long", day: "numeric" })}.</p>` : ""}</div>`;
      } else {
        const when = bright.next ? new Date(bright.next).toLocaleDateString([], { timeZone: city.tz, month: "long", day: "numeric" }) : turn.date && fmtDate(turn.date, { month: "long", day: "numeric" });
        trend = `<div class="callout"><p><strong>Days are still getting shorter</strong> — ${fmtDiff(delta)} less light than yesterday.</p>
          ${when ? `<p>But hang in there: <strong>days start getting longer on ${when}.</strong> Every day after that brings a little more light.</p>` : ""}</div>`;
      }

      let stats;
      if (t.polar) {
        stats = `<div class="callout dusk"><p>${t.polar === "night"
          ? "The sun doesn't rise here today (polar night). Twilight still counts — get outside around midday when the sky is brightest."
          : "The sun doesn't set here today (midnight sun)."}</p></div>`;
      } else {
        stats = `
          <div class="grid">
            <div class="card stat"><div class="label">Sunrise</div><div class="value">${fmtTime(t.sunrise, city.tz)}</div><div class="sub">yesterday ${fmtTime(y.sunrise, city.tz)}</div></div>
            <div class="card stat"><div class="label">Sunset</div><div class="value">${fmtTime(t.sunset, city.tz)}</div><div class="sub">yesterday ${fmtTime(y.sunset, city.tz)}</div></div>
            <div class="card stat"><div class="label">Total daylight</div><div class="value">${fmtDur(t.daylightMs)}</div><div class="sub">${delta >= 0 ? "+" : "−"}${fmtDiff(delta)} vs. yesterday</div></div>
            <div class="card stat"><div class="label">Solar noon</div><div class="value">${fmtTime(t.noon, city.tz)}</div><div class="sub">sun at its highest</div></div>
          </div>`;
      }

      const week = Array.from({ length: 7 }, (_, i) => sunToday(city, i)).map((d) => `
        <li><span>${fmtDate(d.date)}</span><span class="muted">${d.sunrise ? fmtTime(d.sunrise, city.tz) + " – " + fmtTime(d.sunset, city.tz) : d.polar === "night" ? "no sunrise" : "no sunset"}</span><strong>${fmtDur(d.daylightMs)}</strong></li>`).join("");

      out.innerHTML = `
        <p class="muted small">Today in ${esc(city.name)}: ${fmtDate(t.date, { weekday: "long", month: "long", day: "numeric" })}</p>
        ${stats}
        ${daybar(city, t.date, t)}
        <div class="legend"><span><i style="background:#ffe8a3"></i>Daylight</span><span><i style="background:#2f2a3a"></i>Dark</span><span><i style="background:#c4453c"></i>Now</span></div>
        ${trend}
        <h2>The week ahead</h2>
        <div class="card"><ul class="clean">${week}</ul></div>
        <p class="muted small">Times are calculated from your city's coordinates and are usually accurate to within a minute or two.</p>`;
      setStatus(`Daylight for ${city.name}`);
    };
    draw();
  }

  function renderCountdown(el) {
    const target = store.get("targetHours", 10);
    el.innerHTML = `<div class="page"><p class="eyebrow">Countdown to brighter days</p><h1>The light is coming back.</h1><div data-role="city"></div><div data-role="out"></div></div>`;
    let timer;
    const draw = () => {
      clearInterval(timer);
      cityBar($("[data-role=city]", el), draw);
      const city = getCity();
      const today = Sun.localDate(city.tz);
      const { next, last } = nextBrightTurn(city.lat);
      const hours = store.get("targetHours", target);
      const reach = Sun.firstDayWithDaylight(today, city.lat, city.lon, hours);
      const todayLight = Sun.daylightOn(today, city.lat, city.lon);
      const out = $("[data-role=out]", el);

      let gained = "";
      if (last) {
        const lastDate = Sun.localDate(city.tz, new Date(last));
        const since = todayLight - Sun.daylightOn(lastDate, city.lat, city.lon);
        if (since > MIN && daysBetween(lastDate, today) < 183) {
          gained = `<div class="callout green"><p>Since the solstice on ${fmtDate(lastDate, { month: "long", day: "numeric" })}, you've already gained <strong>${fmtDur(since)}</strong> of daylight.</p></div>`;
        }
      }

      const opts = [8, 9, 10, 11, 12, 13, 14].map((h) => `<option value="${h}" ${h === hours ? "selected" : ""}>${h} hours</option>`).join("");
      let reachText;
      if (!reach) reachText = `<p>${esc(city.name)} doesn't reach ${hours} hours of daylight in the next year — try a lower goal.</p>`;
      else if (reach.days === 0) reachText = `<p><strong>You're already there!</strong> ${esc(city.name)} has ${fmtDur(todayLight)} of daylight today. 🌞</p>`;
      else reachText = `<div class="stat"><div class="value">${reach.days} day${reach.days === 1 ? "" : "s"}</div>
          <div class="sub">until ${esc(city.name)} gets ${hours}+ hours of daylight on <strong>${fmtDate(reach.date, { weekday: "long", month: "long", day: "numeric" })}</strong>. Today: ${fmtDur(todayLight)}.</div></div>`;

      out.innerHTML = `
        <div class="card">
          <h3>${city.lat >= 0 ? "Winter solstice" : "Your shortest day (June solstice)"}</h3>
          ${next ? `<p class="muted small" style="margin:0">${new Date(next).toLocaleString([], { timeZone: city.tz, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })} in ${esc(city.name)}. After this, every day gets a little longer.</p>
            <div class="countdown" data-role="ticker"></div>` : `<p>No upcoming solstice in our calendar.</p>`}
        </div>
        ${gained}
        <div class="card" style="margin-top:14px">
          <div class="row" style="justify-content:space-between;align-items:center">
            <h3 style="margin:0">Countdown to</h3>
            <select data-role="hours" aria-label="Daylight goal">${opts}</select>
          </div>
          <div style="margin-top:12px">${reachText}</div>
        </div>
        <p class="muted small">Small wins count. Even a few extra minutes of light each day add up to over an hour within a month or two of the solstice.</p>`;

      $("[data-role=hours]", out).onchange = (e) => { store.set("targetHours", Number(e.target.value)); draw(); };

      const ticker = $("[data-role=ticker]", out);
      if (ticker && next) {
        const tick = () => {
          const left = Math.max(0, next - Date.now());
          const parts = [["days", Math.floor(left / DAY)], ["hours", Math.floor(left / HOUR) % 24], ["minutes", Math.floor(left / MIN) % 60], ["seconds", Math.floor(left / 1000) % 60]];
          ticker.innerHTML = parts.map(([l, v]) => `<div><b>${String(v).padStart(2, "0")}</b><span>${l}</span></div>`).join("");
          if (left === 0) clearInterval(timer);
        };
        tick();
        timer = setInterval(tick, 1000);
      }
      setStatus(`Counting down for ${city.name}`);
    };
    onLeave(() => clearInterval(timer));
    draw();
  }

  function renderOutside(el) {
    el.innerHTML = `<div class="page"><p class="eyebrow">Best time to go outside</p><h1>Catch some natural light today.</h1>
      <p class="lead">Even 20–30 minutes outdoors in daylight — cloudy days included — can lift your mood and help your sleep.</p>
      <div data-role="city"></div><div data-role="out"></div></div>`;
    const draw = () => {
      cityBar($("[data-role=city]", el), draw);
      const city = getCity();
      const busy = store.get("busy", { on: true, from: "09:00", to: "17:00" });
      const out = $("[data-role=out]", el);
      // Free daylight stretches (>= 20 min) on a given day, excluding busy hours and time already passed.
      const freeOn = (sun) => {
        if (sun.polar === "night") return [];
        const toMs = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return zoned(sun.date, h, m, city.tz); };
        const rise = sun.sunrise ?? sun.noon - 12 * HOUR, set = sun.sunset ?? sun.noon + 12 * HOUR;
        let f = [[Math.max(rise, Date.now()), set]];
        if (busy.on) {
          const bs = toMs(busy.from), be = toMs(busy.to);
          f = f.flatMap(([a, b]) => [[a, Math.min(b, bs)], [Math.max(a, be), b]]);
        }
        return f.filter(([a, b]) => b - a >= 20 * MIN);
      };
      let s = sunToday(city);
      let dayLabel = "today";
      // Look at tomorrow if today's useful light is gone (no free time left and solar noon has passed).
      if (!freeOn(s).length && Date.now() > s.noon) { s = sunToday(city, 1); dayLabel = "tomorrow"; }
      let windows = [], free = [], advice;

      if (s.polar === "night") {
        const a = s.noon - 45 * MIN, b = s.noon + 45 * MIN;
        windows = [[a, b]];
        advice = `<div class="callout dusk"><p>The sun doesn't rise ${dayLabel}, but the sky is brightest around <strong>${fmtTime(s.noon, city.tz)}</strong>. Aim to be outside between ${fmtTime(a, city.tz)} and ${fmtTime(b, city.tz)}, and consider asking a doctor about a light therapy lamp.</p></div>`;
      } else {
        const rise = s.sunrise ?? s.noon - 12 * HOUR, set = s.sunset ?? s.noon + 12 * HOUR;
        free = freeOn(s);

        if (free.length) {
          // Choose the free stretch closest to solar noon, then a walk centered as close to noon as fits.
          const dist = ([a, b]) => (s.noon < a ? a - s.noon : s.noon > b ? s.noon - b : 0);
          const best = free.slice().sort((x, y) => dist(x) - dist(y))[0];
          const len = Math.min(45 * MIN, best[1] - best[0]);
          let start = Math.min(Math.max(s.noon - len / 2, best[0]), best[1] - len);
          start = Math.ceil(start / (5 * MIN)) * 5 * MIN;
          const end = Math.min(start + len, best[1]);
          windows = [[start, end]];
          advice = `<div class="callout green"><p><strong>Best window ${dayLabel}: ${fmtTime(start, city.tz)} – ${fmtTime(end, city.tz)}</strong></p>
            <p>${dist(best) === 0 ? "That's right around solar noon, when the light is strongest." : "It's the brightest stretch that fits around your schedule."}</p></div>`;
        } else {
          const a = Math.max(rise, s.noon - 15 * MIN), b = Math.min(set, s.noon + 15 * MIN);
          windows = [[a, b]];
          advice = `<div class="callout"><p><strong>Your schedule covers all the daylight ${dayLabel}.</strong> Try a short break outside around
            <strong>${fmtTime(s.noon, city.tz)}</strong> (solar noon) — even 15 minutes helps. Sit near a window when you can't get out.</p></div>`;
        }
      }

      const morning = s.sunrise ? `<li>☀️ <strong>Morning light</strong> (${fmtTime(s.sunrise + 15 * MIN, city.tz)}–${fmtTime(s.sunrise + 75 * MIN, city.tz)}) helps set your body clock and makes it easier to sleep at night. Coffee outside counts.</li>` : "";
      out.innerHTML = `
        ${advice}
        ${daybar(city, s.date, s, windows)}
        <div class="legend"><span><i style="background:#ffe8a3"></i>Daylight</span><span><i style="background:#3c9a6b"></i>Suggested walk</span><span><i style="background:#c4453c"></i>Now</span></div>
        ${free.length > 1 ? `<p class="small muted">Other free daylight: ${free.map(([a, b]) => `${fmtTime(a, city.tz)}–${fmtTime(b, city.tz)}`).join(", ")}</p>` : ""}

        <form class="card" data-role="busy" style="margin-top:20px">
          <h3>Fit it around your day</h3>
          <div class="row" style="margin-top:8px">
            <label class="check" style="align-items:center"><input type="checkbox" name="on" ${busy.on ? "checked" : ""}><span>I'm busy from</span></label>
            <input type="time" name="from" value="${esc(busy.from)}" aria-label="Busy from">
            <span class="muted">to</span>
            <input type="time" name="to" value="${esc(busy.to)}" aria-label="Busy until">
          </div>
        </form>

        <h2>Make it easier to go</h2>
        <ul class="ticks">
          ${morning}
          <li>👟 Leave shoes, coat and gloves by the door the night before.</li>
          <li>📞 Pair it with a call home — check <a href="#/call">Call home</a> to see who's awake.</li>
          <li>👯 Invite someone new. A walk is one of the easiest low-pressure ways to make a friend.</li>
          <li>🎧 Save a playlist from home for walks (ideas on <a href="#/food">Food &amp; home</a>).</li>
        </ul>`;

      const form = $("[data-role=busy]", out);
      form.onchange = () => {
        store.set("busy", { on: form.on.checked, from: form.from.value || "09:00", to: form.to.value || "17:00" });
        draw();
      };
      setStatus(`Suggested walk for ${city.name}`);
    };
    draw();
  }

  function renderTimezones(el) {
    let zones;
    try { zones = Intl.supportedValuesOf("timeZone"); } catch { zones = [...new Set(CITIES.map((c) => c.tz))].sort(); }
    if (!zones.includes(myTz())) zones = [myTz(), ...zones];
    const zoneOpts = (sel) => zones.map((z) => `<option value="${esc(z)}" ${z === sel ? "selected" : ""}>${esc(z.replace(/_/g, " "))}</option>`).join("");

    el.innerHTML = `<div class="page"><p class="eyebrow">Time zone buddy</p><h1>When can you call home?</h1><p class="lead">Add the people you miss. Green hours are good for both of you (9 AM – 9 PM); yellow is a stretch (8 AM – 10 PM).</p>
      <div data-role="out"></div></div>`;
    let timer;
    const draw = () => {
      const you = store.get("youTz", myTz());
      const buddies = store.get("buddies", [{ name: "Tūtū", tz: "Pacific/Honolulu" }]);
      const out = $("[data-role=out]", el);
      const now = Date.now();
      const today = Sun.localDate(you);
      const curHour = hourIn(now, you);

      const cards = buddies.map((b, i) => {
        const diff = (tzOffset(now, b.tz) - tzOffset(now, you)) / HOUR;
        const diffText = diff === 0 ? "same time as you" : `${Math.abs(diff)} hour${Math.abs(diff) === 1 ? "" : "s"} ${diff > 0 ? "ahead of" : "behind"} you`;
        const cls = (yh, th) => (yh >= 9 && yh < 21 && th >= 9 && th < 21 ? "good" : yh >= 8 && yh < 22 && th >= 8 && th < 22 ? "ok" : "");
        const cells = Array.from({ length: 24 }, (_, h) => {
          const th = hourIn(zoned(today, h, 0, you), b.tz);
          return { h, th, c: cls(h, th) };
        });
        let nextGood = null;
        for (let k = 0; k < 48 && !nextGood; k++) {
          const t = Math.ceil(now / HOUR) * HOUR + k * HOUR;
          const yh = hourIn(t, you), th = hourIn(t, b.tz);
          if (k === 0 && cls(hourIn(now, you), hourIn(now, b.tz)) === "good") nextGood = now;
          else if (cls(yh, th) === "good") nextGood = t;
        }
        const h12 = (h) => (h % 12 || 12) + (h < 12 ? "a" : "p");
        const theirHour = hourIn(now, b.tz);
        const asleep = theirHour >= 22 || theirHour < 7;
        return `
          <div class="card" style="margin-bottom:14px">
            <div class="buddy-head"><h3>${esc(b.name)} <span class="muted small">· ${esc(b.tz.replace(/_/g, " "))} (${offsetLabel(b.tz)})</span></h3>
              <button class="link" data-remove="${i}" aria-label="Remove ${esc(b.name)}">Remove</button></div>
            <div class="buddy-times">
              <div><div class="muted small">You</div><div class="big">${fmtTime(now, you)}</div></div>
              <div><div class="muted small">${esc(b.name)}</div><div class="big">${fmtTime(now, b.tz)}</div>
                <div class="small muted">${new Date(now).toLocaleDateString([], { timeZone: b.tz, weekday: "long" })} · ${diffText}${asleep ? " · probably asleep 😴" : ""}</div></div>
            </div>
            ${nextGood === now ? `<div class="callout green" style="margin:10px 0"><p><strong>Now's a good time to call.</strong></p></div>`
              : nextGood ? `<div class="callout" style="margin:10px 0"><p>Next good time: <strong>${fmtTime(nextGood, you)}</strong> your time
                  (${fmtTime(nextGood, b.tz)} for ${esc(b.name)}).</p></div>`
              : `<div class="callout dusk" style="margin:10px 0"><p>No overlap in comfy hours — try a message they'll see when they wake up, or a weekend morning/evening call.</p></div>`}
            <div class="hours-label">Your hours</div>
            <div class="hours" aria-hidden="true">${cells.map((x) => `<div class="${x.h === curHour ? "current" : ""}">${h12(x.h)}</div>`).join("")}</div>
            <div class="hours-label">${esc(b.name)}'s hours</div>
            <div class="hours">${cells.map((x) => `<div class="${x.c} ${x.h === curHour ? "current" : ""}" title="${h12(x.h)} you · ${h12(x.th)} ${esc(b.name)}">${h12(x.th)}</div>`).join("")}</div>
          </div>`;
      }).join("");

      out.innerHTML = `
        <div class="card" style="margin-bottom:18px">
          <label class="field">Your time zone <select data-role="you">${zoneOpts(you)}</select></label>
        </div>
        ${cards || `<p class="muted">No one added yet.</p>`}
        <form class="card" data-role="add">
          <h3>Add someone</h3>
          <div class="row" style="margin-top:8px">
            <label class="field" style="flex:1;min-width:140px">Name <input type="text" name="name" placeholder="e.g. Grandma, Sam" required maxlength="40"></label>
            <label class="field" style="flex:2;min-width:200px">Their time zone <select name="tz">${zoneOpts("Pacific/Honolulu")}</select></label>
            <button class="btn">Add</button>
          </div>
        </form>
        <h2>Calling tips</h2>
        <ul class="ticks">
          <li>Set a standing call — same day, same time each week — so neither of you has to plan it.</li>
          <li>Cook the same recipe at the same time over video. (Find one on <a href="#/food">Food &amp; home</a>.)</li>
          <li>Big time gap? Leave voice memos. Hearing a voice beats reading a text.</li>
        </ul>`;

      $("[data-role=you]", out).onchange = (e) => { store.set("youTz", e.target.value); draw(); };
      out.querySelectorAll("[data-remove]").forEach((btn) => (btn.onclick = () => {
        buddies.splice(Number(btn.dataset.remove), 1); store.set("buddies", buddies); draw();
      }));
      const add = $("[data-role=add]", out);
      add.onsubmit = (e) => {
        e.preventDefault();
        const name = add.name.value.trim();
        if (!name) return;
        buddies.push({ name, tz: add.tz.value }); store.set("buddies", buddies); draw();
      };
      setStatus(`Comparing ${buddies.length} time zone${buddies.length === 1 ? "" : "s"}`);
    };
    draw();
    timer = setInterval(() => { if (!el.contains(document.activeElement) || document.activeElement === el) draw(); }, 60000);
    onLeave(() => clearInterval(timer));
  }

  function renderCommunity(el) {
    const prefs = store.get("community", { city: getCity().name, from: "Hawaiʻi" });
    const steps = store.get("steps", {});
    const STEPS = [
      "Say yes to one invitation (or send one).",
      "Go to one event, even if you only stay 30 minutes.",
      "Introduce yourself to a neighbor or coworker.",
      "Visit the public library and look at the events board.",
      "Try one winter activity you've never done before.",
      "Find one place that sells food from home.",
    ];
    el.innerHTML = `<div class="page"><p class="eyebrow">Local winter community finder</p><h1>You don't have to hibernate alone.</h1>
      <p class="lead">Winter is when isolation creeps in, and also when lots of places make an effort to bring people together. Here are places to start looking.</p>
      <form class="card" data-role="form">
        <div class="row">
          <label class="field" style="flex:1;min-width:180px">Where you live now <input type="text" name="city" value="${esc(prefs.city)}" maxlength="60" required></label>
          <label class="field" style="flex:1;min-width:180px">Where you're from (place or culture) <input type="text" name="from" value="${esc(prefs.from)}" placeholder="e.g. Hawaiʻi, Hilo, Maui" maxlength="60"></label>
          <button class="btn">Find</button>
        </div>
      </form>
      <div data-role="out"></div></div>`;
    const out = $("[data-role=out]", el);
    const draw = () => {
      const city = prefs.city.trim() || getCity().name;
      const from = prefs.from.trim();
      const link = (q, label, note) => `<li><a href="${search(q)}" target="_blank" rel="noopener">${esc(label)}</a>${note ? `<span class="muted small">${esc(note)}</span>` : ""}</li>`;
      const newOnes = [
        [`winter events this week in ${city}`, "Winter events this week", "festivals, markets, light shows"],
        [`${city} public library events`, "Library events", "free, low-pressure, all ages"],
        [`${city} parks and recreation winter programs`, "Parks & rec classes", "skating, fitness, crafts"],
        [`ice skating rink ${city}`, "Ice skating", ""],
        [`snowshoe OR cross-country ski club ${city}`, "Snowshoe & ski clubs", ""],
        [`curling club learn to curl ${city}`, "Learn-to-curl nights", ""],
        [`run club OR walking group ${city}`, "Run & walking groups", "great for daylight, too"],
        [`community choir ${city}`, "Community choirs", ""],
        [`board game cafe OR game night ${city}`, "Board game nights", ""],
        [`volunteer opportunities ${city}`, "Volunteer", "helping others is a fast way to belong"],
        [`meetup groups ${city}`, "Meetup groups", ""],
        [`newcomers club OR new in town ${city}`, "Newcomer groups", "everyone there is new too"],
      ];
      const islander = /hawai|oahu|oʻahu|maui|kauai|kauaʻi|hilo|kona|molokai|molokaʻi|lanai|lānaʻi|honolulu/i.test(from);
      const familiar = from ? [
        ...(islander ? [
          [`Hawaiian civic club ${city}`, "Hawaiian civic clubs", "many mainland cities have one"],
          [`hula halau ${city}`, "Hula hālau", "classes for beginners, too"],
          [`Hawaii club OR Hawaiian students association ${city}`, "Hawaiʻi clubs & student groups", "often at colleges"],
          [`Hawaiian food OR plate lunch ${city}`, "Plate lunch & Hawaiian food", ""],
          [`Hawaiian festival OR ho'olaule'a ${city}`, "Hawaiian festivals", ""],
          [`ukulele club ${city}`, "ʻUkulele clubs", "kanikapila nights"],
          [`olelo Hawaii Hawaiian language class ${city}`, "ʻŌlelo Hawaiʻi classes", "in person or online"],
          [`Hawaiian canoe club OR outrigger paddling ${city}`, "Outrigger canoe clubs", "yes, even on lakes"],
        ] : [
        [`${from} community association ${city}`, `${from} community groups`, ""],
        [`${from} restaurant ${city}`, `${from} restaurants`, ""],
        [`${from} grocery store ${city}`, `${from} groceries`, ""],
        [`${from} cultural events ${city}`, `${from} cultural events`, ""],
        [`${from} language conversation group ${city}`, "Conversation groups", "in your home language"],
        [`${from} students association ${city}`, "Student & alumni groups", ""],
        [`${from} sports fans bar watch party ${city}`, "Watch parties", "cheer for the team from home"],
        ]),
      ] : [];
      out.innerHTML = `
        <div class="grid wide" style="margin-top:18px">
          <div class="card"><h3>❄️ New communities near ${esc(city)}</h3><ul class="clean small">${newOnes.map((x) => link(...x)).join("")}</ul></div>
          <div class="card"><h3>🏡 Communities that feel like home</h3>
            ${from ? `<ul class="clean small">${familiar.map((x) => link(...x)).join("")}</ul>`
              : `<p class="muted small">Tell us where you're from above and we'll point you to familiar faces, food and culture near you.</p>
                 <ul class="clean small">
                   ${link(`international community center ${city}`, "International community centers", "")}
                   ${link(`places of worship ${city}`, "Faith communities", "")}
                   ${link(`language exchange ${city}`, "Language exchanges", "")}
                 </ul>`}
          </div>
        </div>
        <p class="muted small">Links open a web search in a new tab. Check dates and details with the organizer.</p>
        <h2>This week's small steps</h2>
        <div class="card" data-role="steps">${STEPS.map((s, i) => `
          <label class="check ${steps[i] ? "done" : ""}"><input type="checkbox" data-i="${i}" ${steps[i] ? "checked" : ""}><span>${esc(s)}</span></label>`).join("")}
        </div>
        <div class="callout dusk"><p>Feeling nervous is normal. Most people at newcomer events are hoping someone talks to them, too.</p></div>`;
      out.querySelectorAll("[data-role=steps] input").forEach((c) => (c.onchange = () => { steps[c.dataset.i] = c.checked; store.set("steps", steps); draw(); }));
      setStatus(`Community ideas for ${city}`);
    };
    const form = $("[data-role=form]", el);
    form.onsubmit = (e) => {
      e.preventDefault();
      prefs.city = form.city.value.trim(); prefs.from = form.from.value.trim();
      store.set("community", prefs); draw();
    };
    draw();
  }

  window.Daybreak = {
    $, esc, store, search, fmtTime, fmtDur, zoned, tzOffset, hourIn, myTz, getCity,
    renderDaylight, renderCountdown, renderOutside, renderTimezones, renderCommunity, mount,
    onStatus(fn) { statusHook = fn; },
  };
})();
