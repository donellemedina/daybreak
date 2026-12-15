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
  const icon = (...a) => window.Icons.icon(...a);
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
        <div class="current">${icon("map-pin", "ico-inline")} ${esc(city.name)} <small>${esc(city.country || "")} · ${esc(city.tz)}</small></div>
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
        trend = `<div class="callout green"><p><strong>Days are getting longer.</strong> You gained ${fmtDiff(delta)} of daylight since yesterday.</p>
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
          <div class="grid stat-grid">
            <div class="card stat"><div class="label">Sunrise</div><div class="value">${fmtTime(t.sunrise, city.tz)}</div><div class="sub">yesterday ${fmtTime(y.sunrise, city.tz)}</div></div>
            <div class="card stat"><div class="label">Sunset</div><div class="value">${fmtTime(t.sunset, city.tz)}</div><div class="sub">yesterday ${fmtTime(y.sunset, city.tz)}</div></div>
            <div class="card stat"><div class="label">Total daylight</div><div class="value">${fmtDur(t.daylightMs)}</div><div class="sub">${delta >= 0 ? "+" : "−"}${fmtDiff(delta)} vs. yesterday</div></div>
            <div class="card stat"><div class="label">Solar noon</div><div class="value">${fmtTime(t.noon, city.tz)}</div><div class="sub">sun at its highest</div></div>
          </div>`;
      }

      const week = Array.from({ length: 7 }, (_, i) => sunToday(city, i)).map((d) => `
        <li><span>${fmtDate(d.date)}</span><span class="muted">${d.sunrise ? fmtTime(d.sunrise, city.tz) + " – " + fmtTime(d.sunset, city.tz) : d.polar === "night" ? "no sunrise" : "no sunset"}</span><strong>${fmtDur(d.daylightMs)}</strong></li>`).join("");

      out.innerHTML = `
        <div class="side-by-side">
          <div>
            <p class="muted small" style="margin-top:0">Today in ${esc(city.name)}: ${fmtDate(t.date, { weekday: "long", month: "long", day: "numeric" })}</p>
            ${stats}
          </div>
          <div>
            <div class="card day-card">
              <h3>Today's light</h3>
              ${daybar(city, t.date, t)}
              <div class="legend"><span><i class="lg-light"></i>Daylight</span><span><i class="lg-dark"></i>Dark</span><span><i class="lg-now"></i>Now</span></div>
            </div>
            ${trend}
            <details class="drop">
              <summary>The week ahead ${icon("chevron-down", "drop-caret")}</summary>
              <ul class="clean small">${week}</ul>
            </details>
          </div>
        </div>
        <p class="muted small">Times are calculated from your city's coordinates and are usually accurate to within a minute or two.</p>`;
      setStatus(`Daylight for ${city.name}`);
    };
    draw();
  }

  const EVENT_ICONS = ["plane", "house", "party-popper", "cake", "flower-2", "tree-pine", "luggage", "heart", "music", "gift", "utensils", "calendar"];
  const EVENT_IDEAS = [["plane", "Trip home"], ["luggage", "Visit from family"], ["party-popper", "Holiday"], ["cake", "Birthday"], ["flower-2", "First day of spring"]];
  function renderCountdown(el) {
    const target = store.get("targetHours", 10);
    el.innerHTML = `<div class="page"><p class="eyebrow">Countdown to brighter days</p><h1>The light is coming back.</h1><div data-role="city"></div><div data-role="out"></div></div>`;
    let timer, evTimer, view = null, picked = null;
    const draw = () => {
      clearInterval(timer); clearInterval(evTimer);
      cityBar($("[data-role=city]", el), draw);
      const city = getCity();
      const today = Sun.localDate(city.tz);
      if (!view) view = { y: today.y, m: today.m };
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
      else if (reach.days === 0) reachText = `<p><strong>You're already there!</strong> ${esc(city.name)} has ${fmtDur(todayLight)} of daylight today.</p>`;
      else reachText = `<div class="stat"><div class="value">${reach.days} day${reach.days === 1 ? "" : "s"}</div>
          <div class="sub">until ${esc(city.name)} gets ${hours}+ hours of daylight on <strong>${fmtDate(reach.date, { weekday: "long", month: "long", day: "numeric" })}</strong>. Today: ${fmtDur(todayLight)}.</div></div>`;

      out.innerHTML = `
        <section class="bleed forest" aria-labelledby="fwd-title">
          <div class="fresh-grid">
            <div class="fresh-side">
              <h2 class="display-lav" id="fwd-title">What's <span class="script">coming</span> up</h2>
              <p>Add the days you're counting down to: a trip home, a visit, a holiday, the first day of spring. They're saved in this browser.</p>
              <button type="button" class="btn lavender" data-role="jump">+ Add something</button>
              <div data-role="next-event"></div>
              <ul class="event-list" data-role="events"></ul>
            </div>
            <div class="fresh-cal">
              <div class="cal" data-role="cal"></div>
              <form class="card add-card" data-role="event-form">
                <h3>Add something to look forward to</h3>
                <label class="field">What is it? <input type="text" name="name" maxlength="50" required placeholder="Flight home"></label>
                <div class="row">
                  <label class="field" style="flex:1">Date <input type="date" name="date" required></label>
                </div>
                <fieldset class="icon-pick"><legend>Icon</legend>
                  ${EVENT_ICONS.map((i, k) => `<label title="${i.replace(/-\d$/, "").replace(/-/g, " ")}"><input type="radio" name="icon" value="${i}" ${k === 0 ? "checked" : ""}>${icon(i, "", i.replace(/-\d$/, "").replace(/-/g, " "))}</label>`).join("")}
                </fieldset>
                <div class="chips">${EVENT_IDEAS.map(([i, n]) => `<button type="button" class="chip" data-icon="${i}" data-name="${esc(n)}">${icon(i)} ${esc(n)}</button>`).join("")}</div>
                <button class="btn" style="margin-top:14px">Add to countdown</button>
              </form>
            </div>
          </div>
        </section>

        <h2 class="after-bleed">The light is <span class="script">on its way</span></h2>
        <div class="grid two bright-cards">
          <div class="card sun-card">
            <span class="card-sticker">${icon("sun")}</span>
            <p class="script-label">${city.lat >= 0 ? "the shortest day" : "your shortest day"}</p>
            <h3>${city.lat >= 0 ? "Winter solstice" : "June solstice"}</h3>
            ${next ? `<p class="muted small" style="margin:0">${new Date(next).toLocaleString([], { timeZone: city.tz, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })} in ${esc(city.name)}. After this, every day gets a little longer.</p>
              <div class="countdown" data-role="ticker"></div>` : `<p>No upcoming solstice in our calendar.</p>`}
          </div>
          <div class="card goal-card">
            <span class="card-sticker">${icon("target")}</span>
            <p class="script-label">your daylight goal</p>
            <div class="row" style="align-items:center">
              <h3 style="margin:0">Countdown to</h3>
              <select data-role="hours" aria-label="Daylight goal">${opts}</select>
            </div>
            <div style="margin-top:12px">${reachText}</div>
          </div>
        </div>
        ${gained}
        <p class="muted small">Small wins count. Even a few extra minutes of light each day add up to over an hour within a month or two of the solstice.</p>`;

      $("[data-role=jump]", out).onclick = () => {
        const f = $("[data-role=event-form]", out);
        f.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
        f.name.focus({ preventScroll: true });
      };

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

      // ---- events
      const events = store.get("events", []);
      const saveEvents = () => store.set("events", events.sort((a, b) => a.date.localeCompare(b.date)));
      const parse = (iso) => { const [y, m, d] = iso.split("-").map(Number); return { y, m, d }; };
      const iso = (d) => `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
      const todayIso = iso(today);
      const evForm = $("[data-role=event-form]", out);
      evForm.date.min = todayIso;
      if (picked) evForm.date.value = picked;

      const drawEvents = () => {
        clearInterval(evTimer);
        const upcoming = events.filter((e) => e.date >= todayIso);
        const past = events.filter((e) => e.date < todayIso);
        const nextEv = upcoming[0];
        const box = $("[data-role=next-event]", out);
        if (nextEv) {
          const at = zoned(parse(nextEv.date), 0, 0, city.tz);
          box.innerHTML = `<div class="polaroid next-event">
            <div class="polaroid-photo"><span class="tape" aria-hidden="true"></span><span class="polaroid-icon">${icon(nextEv.icon)}</span><span class="polaroid-tag">Next up</span></div>
            <h3>${esc(nextEv.name)}</h3>
            <p class="small polaroid-date">${fmtDate(parse(nextEv.date), { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
            <div class="countdown mini" data-role="ev-ticker"></div></div>`;
          const t = $("[data-role=ev-ticker]", box);
          const tick = () => {
            const left = Math.max(0, at - Date.now());
            if (left === 0) { t.innerHTML = `<p class="today-msg">It's today!</p>`; clearInterval(evTimer); return; }
            t.innerHTML = [["days", Math.floor(left / DAY)], ["hours", Math.floor(left / HOUR) % 24], ["minutes", Math.floor(left / MIN) % 60], ["seconds", Math.floor(left / 1000) % 60]]
              .map(([l, v]) => `<div><b>${String(v).padStart(2, "0")}</b><span>${l}</span></div>`).join("");
          };
          tick(); evTimer = setInterval(tick, 1000);
        } else {
          box.innerHTML = `<div class="note-empty">Nothing on the countdown yet.<br>What are you looking forward to?</div>`;
        }
        $("[data-role=events]", out).innerHTML = [...upcoming.slice(1), ...past].map((e) => {
          const n = daysBetween(today, parse(e.date));
          const when = n === 0 ? "today" : n > 0 ? `in ${n} day${n === 1 ? "" : "s"}` : `${-n} day${n === -1 ? "" : "s"} ago`;
          return `<li class="${n < 0 ? "past" : ""}"><span class="ev-icon">${icon(e.icon)}</span>
            <span class="ev-text"><strong>${esc(e.name)}</strong><span class="small">${fmtDate(parse(e.date), { weekday: "short", month: "short", day: "numeric" })} · ${when}</span></span>
            <button type="button" class="link" data-del="${esc(e.id)}" aria-label="Remove ${esc(e.name)}">Remove</button></li>`;
        }).join("");
        out.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
          const i = events.findIndex((e) => e.id === b.dataset.del);
          if (i >= 0) events.splice(i, 1);
          saveEvents(); drawEvents(); drawCal();
        }));
      };

      evForm.querySelectorAll(".chip").forEach((c) => (c.onclick = () => {
        evForm.name.value = c.dataset.name;
        evForm.icon.value = window.Icons.name(c.dataset.icon);
        if (c.dataset.name === "First day of spring" && !evForm.date.value) {
          const spring = city.lat >= 0 ? { m: 3, d: 20 } : { m: 9, d: 22 };
          const y = today.m > spring.m || (today.m === spring.m && today.d > spring.d) ? today.y + 1 : today.y;
          evForm.date.value = iso({ y, ...spring });
        }
        evForm.date.focus();
      }));
      evForm.onsubmit = (e) => {
        e.preventDefault();
        events.push({ id: String(Date.now()), name: evForm.name.value.trim(), date: evForm.date.value, icon: evForm.icon.value });
        saveEvents();
        picked = null;
        evForm.reset();
        drawEvents(); drawCal();
      };

      // ---- calendar
      const dec = Sun.daylightOn({ y: today.y, m: 12, d: 21 }, city.lat, city.lon);
      const jun = Sun.daylightOn({ y: today.y, m: 6, d: 21 }, city.lat, city.lon);
      const minL = Math.min(dec, jun), maxL = Math.max(dec, jun);
      const turnIso = next ? iso(Sun.localDate(city.tz, new Date(next))) : null;
      const goalIso = reach && reach.days > 0 ? iso(reach.date) : null;

      const drawCal = () => {
        const cal = $("[data-role=cal]", out);
        const first = { y: view.y, m: view.m, d: 1 };
        const startDow = dateObj(first).getUTCDay();
        const daysIn = new Date(Date.UTC(view.y, view.m, 0)).getUTCDate();
        const title = dateObj(first).toLocaleDateString([], { month: "long", year: "numeric", timeZone: "UTC" });
        const dows = Array.from({ length: 7 }, (_, i) => dateObj({ y: 2023, m: 1, d: 1 + i }).toLocaleDateString([], { weekday: "short", timeZone: "UTC" }));
        let cells = "";
        for (let i = 0; i < startDow; i++) cells += `<div class="cal-cell empty"></div>`;
        for (let d = 1; d <= daysIn; d++) {
          const date = { y: view.y, m: view.m, d };
          const key = iso(date);
          const light = Sun.daylightOn(date, city.lat, city.lon);
          const f = maxL > minL ? (light - minL) / (maxL - minL) : 0.5;
          const evs = events.filter((e) => e.date === key);
          const items = [
            ...(key === turnIso ? [["sun", "Days get longer!"]] : []),
            ...(key === goalIso ? [["target", `${hours}h of light`]] : []),
            ...evs.map((e) => [e.icon, e.name]),
          ];
          const stickers = items.slice(0, 2).map(([i]) => `<span class="sticker">${icon(i)}</span>`).join("");
          const names = items.map(([, n]) => `<span class="cal-ev">${esc(n)}</span>`).join("");
          const cls = ["cal-cell", key === todayIso ? "today" : "", key < todayIso ? "before" : "", key === picked ? "picked" : ""].join(" ");
          cells += `<button type="button" class="${cls}" data-date="${key}" style="--light:${f.toFixed(2)};--day:${(light / DAY).toFixed(3)}"
            aria-label="${fmtDate(date, { weekday: "long", month: "long", day: "numeric" })}, ${fmtDur(light)} of daylight${items.length ? ", " + items.map(([, n]) => esc(n)).join(", ") : ""}">
            <span class="cal-day">${d}</span><span class="cal-stickers" aria-hidden="true">${stickers}</span><span class="cal-evs" aria-hidden="true">${names}</span>
            <span class="cal-sun" aria-hidden="true" title="${fmtDur(light)} of daylight"><i></i></span></button>`;
        }
        cal.innerHTML = `
          <div class="cal-head">
            <h3>${title}</h3>
            <button type="button" class="link" data-nav="0">Today</button>
            <button type="button" class="cal-arrow" data-nav="-1" aria-label="Previous month">${icon("arrow-left")}</button>
            <button type="button" class="cal-arrow" data-nav="1" aria-label="Next month">${icon("arrow-right")}</button>
          </div>
          <div class="cal-grid">${dows.map((d) => `<div class="cal-dow">${d}</div>`).join("")}${cells}</div>
          <div class="legend"><span><i class="lg-sunbar"></i>Bar = hours of daylight</span>
            <span>${icon("sun", "ico-inline")} Days start getting longer</span>${goalIso ? `<span>${icon("target", "ico-inline")} ${hours}+ hours of light</span>` : ""}<span>Tap a day to add something</span></div>
          <p class="cal-detail small" data-role="detail"></p>`;
        cal.querySelectorAll("[data-nav]").forEach((b) => (b.onclick = () => {
          const k = Number(b.dataset.nav);
          if (k === 0) view = { y: today.y, m: today.m };
          else { const t = new Date(Date.UTC(view.y, view.m - 1 + k, 1)); view = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1 }; }
          drawCal();
        }));
        cal.querySelectorAll("[data-date]").forEach((b) => (b.onclick = () => {
          picked = b.dataset.date;
          const date = parse(picked);
          const light = Sun.daylightOn(date, city.lat, city.lon);
          const diff = light - todayLight;
          const evs = events.filter((e) => e.date === picked);
          cal.querySelectorAll(".picked").forEach((x) => x.classList.remove("picked"));
          b.classList.add("picked");
          $("[data-role=detail]", cal).innerHTML = `<strong>${fmtDate(date, { weekday: "long", month: "long", day: "numeric" })}:</strong>
            ${fmtDur(light)} of daylight in ${esc(city.name)}${picked !== todayIso ? ` (${diff >= 0 ? "+" : "−"}${fmtDur(Math.abs(diff))} vs. today)` : ""}.
            ${evs.length ? evs.map((e) => esc(e.name)).join(", ") + "." : ""}`;
          if (picked >= todayIso) { evForm.date.value = picked; evForm.name.focus({ preventScroll: true }); }
        }));
      };

      drawEvents();
      drawCal();
      setStatus(`Counting down for ${city.name}`);
    };
    onLeave(() => { clearInterval(timer); clearInterval(evTimer); });
    draw();
  }

  // ---------------------------------------------------------------- daylight planner (Go outside)
  const PLAN_PRESETS = [
    ["footprints", "Walk"], ["coffee", "Coffee outside"], ["activity", "Run"], ["shopping-bag", "Errands on foot"],
    ["phone", "Walk & call home"], ["person-standing", "Stretch outside"], ["dog", "Dog walk"], ["sandwich", "Lunch outside"],
  ];
  const PLAN_COLORS = ["#b83e4b", "#736428", "#55635e", "#c98a2e", "#8c2f3a", "#93a29d"];
  const hm = (m) => { const h = Math.floor(m / 60) % 24, mm = Math.round(m % 60); return `${h % 12 || 12}:${String(mm).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

  function daylightPlanner(box, city, s, busy, suggested, dayLabel) {
    const midnight = zoned(s.date, 0, 0, city.tz);
    const toMin = (ms) => Math.round((ms - midnight) / MIN);
    // The span you can plan in: sunrise → sunset, or the brightest hours on polar days.
    let lo, hi;
    if (s.polar === "night") { lo = toMin(s.noon) - 120; hi = toMin(s.noon) + 120; }
    else if (s.polar === "day") { lo = 6 * 60; hi = 22 * 60; }
    else { lo = toMin(s.sunrise); hi = toMin(s.sunset); }
    lo = Math.ceil(lo / 5) * 5; hi = Math.floor(hi / 5) * 5;
    const span = Math.max(30, hi - lo);
    const noonMin = toMin(s.noon);
    const busyRange = busy.on ? busy.from.split(":").map(Number).reduce((h, m) => h * 60 + m) : null;
    const busyEnd = busy.on ? busy.to.split(":").map(Number).reduce((h, m) => h * 60 + m) : null;
    const overlapsBusy = (a) => busy.on && a.start < busyEnd && a.start + a.dur > busyRange;

    let plan = store.get("plan", []);
    let goal = store.get("planGoal", 30);
    const save = () => store.set("plan", plan);
    const clamp = (a) => {
      a.dur = Math.max(5, Math.min(a.dur, span));
      a.start = Math.max(lo, Math.min(a.start, hi - a.dur));
      return a;
    };
    plan.forEach(clamp);

    // Place a new activity in the brightest free spot: near noon, else right after/before busy hours.
    function place(dur) {
      const fits = (st) => st >= lo && st + dur <= hi && !overlapsBusy({ start: st, dur });
      const candidates = [noonMin - dur / 2, busyEnd, busyRange - dur, lo, hi - dur].filter((x) => x != null).map((x) => Math.round(x / 5) * 5);
      return candidates.find(fits) ?? Math.max(lo, Math.min(noonMin - dur / 2, hi - dur));
    }

    box.innerHTML = `
      <section class="card planner">
        <div class="planner-head">
          <div>
            <h3>Plan your daylight ${esc(dayLabel)}</h3>
            <p class="muted small">Drag the sliders to choose when and how long. ${s.polar === "night" ? "No sunrise today, so this covers the brightest twilight hours." : `Light from ${hm(lo)} to ${hm(hi)}.`}</p>
          </div>
          <label class="goal">Daily goal
            <input type="range" min="10" max="120" step="5" value="${goal}" data-role="goal" aria-label="Daily goal in minutes">
            <output data-role="goal-out">${goal} min</output>
          </label>
        </div>
        <div class="plan-progress"><div class="plan-progress-fill" data-role="fill"></div></div>
        <p class="plan-summary" data-role="summary"></p>

        <div class="plan-track" data-role="track" aria-hidden="true"></div>
        <div class="daybar-scale" data-role="scale"></div>

        <ul class="plan-list" data-role="list"></ul>

        <div class="plan-add">
          <span class="muted small">Add:</span>
          ${PLAN_PRESETS.map(([i, n]) => `<button type="button" class="chip" data-icon="${i}" data-name="${esc(n)}">${icon(i)} ${esc(n)}</button>`).join("")}
        </div>
        <form class="row plan-custom" data-role="custom">
          <input type="text" name="name" maxlength="40" placeholder="Something else, e.g. Feed the ducks" aria-label="Custom activity">
          <button class="btn ghost">Add</button>
          ${suggested ? `<button type="button" class="btn ghost" data-role="suggest">Add the suggested walk</button>` : ""}
          <button type="button" class="link" data-role="clear">Clear plan</button>
        </form>
      </section>`;

    const list = $("[data-role=list]", box), track = $("[data-role=track]", box);
    const pct = (m) => ((m - lo) / span) * 100;

    $("[data-role=scale]", box).innerHTML = [0, 0.25, 0.5, 0.75, 1].map((f) => `<span>${hm(lo + f * span)}</span>`).join("");

    function refresh() {
      // Timeline: busy hours, solar noon, activities.
      let html = "";
      if (busy.on && busyEnd > lo && busyRange < hi) {
        const a = Math.max(lo, busyRange), b = Math.min(hi, busyEnd);
        html += `<div class="plan-busy" style="left:${pct(a)}%;width:${pct(b) - pct(a)}%"><span>busy</span></div>`;
      }
      if (noonMin > lo && noonMin < hi) html += `<div class="plan-noon" style="left:${pct(noonMin)}%"><span>noon light</span></div>`;
      const nowMin = toMin(Date.now());
      if (nowMin > lo && nowMin < hi) html += `<div class="plan-now" style="left:${pct(nowMin)}%"></div>`;
      plan.forEach((a, i) => {
        html += `<div class="plan-block" style="left:${pct(a.start)}%;width:${(a.dur / span) * 100}%;--c:${PLAN_COLORS[i % PLAN_COLORS.length]}" title="${esc(a.name)}">${icon(a.icon)}</div>`;
      });
      track.innerHTML = html;

      // Rows: labels and warnings.
      plan.forEach((a, i) => {
        const row = list.children[i];
        if (!row) return;
        $("[data-role=when]", row).textContent = `${hm(a.start)} – ${hm(a.start + a.dur)}`;
        $("[data-role=len]", row).textContent = fmtDur(a.dur * MIN);
        $("[data-role=warn]", row).textContent = overlapsBusy(a) ? "Overlaps your busy hours" : "";
        const st = $("[data-role=start]", row);
        st.max = hi - a.dur; st.value = a.start;
      });

      // Summary: total minutes outside (overlaps between activities counted once).
      const mins = new Set();
      plan.forEach((a) => { for (let m = a.start; m < a.start + a.dur; m++) mins.add(m); });
      const total = mins.size;
      const share = Math.round((total / span) * 100);
      $("[data-role=fill]", box).style.width = Math.min(100, (total / goal) * 100) + "%";
      $("[data-role=fill]", box).classList.toggle("done", total >= goal);
      $("[data-role=summary]", box).innerHTML = !plan.length
        ? `Nothing planned yet. Add something below. Even one 15-minute walk counts.`
        : total >= goal
          ? `<strong>${fmtDur(total * MIN)} outside</strong>, ${share}% of ${dayLabel}'s light. You've hit your ${goal}-minute goal.`
          : `<strong>${fmtDur(total * MIN)} outside</strong>, ${share}% of ${dayLabel}'s light. ${goal - total} more minutes to reach your goal.`;
    }

    function build() {
      list.innerHTML = plan.map((a, i) => `
        <li class="plan-row" style="--c:${PLAN_COLORS[i % PLAN_COLORS.length]}">
          <div class="plan-name"><span class="dot"></span>${icon(a.icon, "ico-inline")} ${esc(a.name)}
            <button type="button" class="link" data-del="${i}" aria-label="Remove ${esc(a.name)}">Remove</button></div>
          <label class="plan-slider"><span>Start <b data-role="when"></b></span>
            <input type="range" data-role="start" min="${lo}" max="${hi - a.dur}" step="5" value="${a.start}" aria-label="Start time for ${esc(a.name)}"></label>
          <label class="plan-slider"><span>Length <b data-role="len"></b></span>
            <input type="range" data-role="dur" min="5" max="${Math.min(180, span)}" step="5" value="${a.dur}" aria-label="Length of ${esc(a.name)} in minutes"></label>
          <span class="plan-warn" data-role="warn"></span>
        </li>`).join("");
      list.querySelectorAll(".plan-row").forEach((row, i) => {
        $("[data-role=start]", row).oninput = (e) => { plan[i].start = Number(e.target.value); clamp(plan[i]); refresh(); save(); };
        $("[data-role=dur]", row).oninput = (e) => { plan[i].dur = Number(e.target.value); clamp(plan[i]); refresh(); save(); };
      });
      list.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { plan.splice(Number(b.dataset.del), 1); save(); build(); }));
      refresh();
    }

    const add = (icon, name, dur = 30, start) => {
      plan.push(clamp({ icon, name, dur, start: start ?? place(Math.min(dur, span)) }));
      save(); build();
    };
    box.querySelectorAll(".chip").forEach((c) => (c.onclick = () =>
      add(c.dataset.icon, c.dataset.name, c.dataset.name === "Coffee outside" ? 15 : c.dataset.name === "Run" ? 40 : 30)));
    const custom = $("[data-role=custom]", box);
    custom.onsubmit = (e) => {
      e.preventDefault();
      const name = custom.name.value.trim();
      if (!name) return;
      add("sparkles", name); custom.reset();
    };
    const sug = $("[data-role=suggest]", box);
    if (sug) sug.onclick = () => add("footprints", "Suggested walk", Math.round((suggested[1] - suggested[0]) / MIN / 5) * 5, toMin(suggested[0]));
    $("[data-role=clear]", box).onclick = () => { plan = []; save(); build(); };
    $("[data-role=goal]", box).oninput = (e) => {
      goal = Number(e.target.value); store.set("planGoal", goal);
      $("[data-role=goal-out]", box).textContent = `${goal} min`;
      refresh();
    };
    build();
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

      out.innerHTML = `
        ${advice}
        ${daybar(city, s.date, s, windows)}
        <div class="legend"><span><i class="lg-light"></i>Daylight</span><span><i class="lg-walk"></i>Suggested walk</span><span><i class="lg-now"></i>Now</span></div>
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

        <div data-role="planner"></div>`;

      const form = $("[data-role=busy]", out);
      form.onchange = () => {
        store.set("busy", { on: form.on.checked, from: form.from.value || "09:00", to: form.to.value || "17:00" });
        draw();
      };
      daylightPlanner($("[data-role=planner]", out), city, s, busy, windows[0], dayLabel);
      setStatus(`Suggested walk for ${city.name}`);
    };
    draw();
  }

  const D_homeTz = () => { const n = store.get("homeCity", null); const c = CITIES.find((x) => x.name === n); return c && c.tz; };
  function renderTimezones(el) {
    let zones;
    try { zones = Intl.supportedValuesOf("timeZone"); } catch { zones = [...new Set(CITIES.map((c) => c.tz))].sort(); }
    if (!zones.includes(myTz())) zones = [myTz(), ...zones];
    const zoneOpts = (sel) => zones.map((z) => `<option value="${esc(z)}" ${z === sel ? "selected" : ""}>${esc(z.replace(/_/g, " "))}</option>`).join("");

    // Searchable time zone picker: known cities first, then every IANA zone.
    const fold = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/_/g, " ").toLowerCase();
    const ENTRIES = [
      ...CITIES.map((c) => ({ label: c.name, sub: c.country, tz: c.tz })),
      ...zones.map((z) => ({ label: z.split("/").pop().replace(/_/g, " "), sub: z.replace(/_/g, " ").replace(/\//g, " / "), tz: z })),
    ].map((e) => ({ ...e, key: fold(`${e.label} ${e.sub} ${e.tz}`) }));
    const labelFor = (tz, name) => {
      const e = (name && ENTRIES.find((x) => x.label === name && x.tz === tz)) || ENTRIES.find((x) => x.tz === tz);
      return e ? `${e.label}${e.sub && !e.sub.includes("/") ? ", " + e.sub : ""}` : tz;
    };
    function tzCombo(box, initial, initialName) {
      const combo = $("[data-role=combo]", box);
      const input = $("[role=combobox]", combo), list = $("[role=listbox]", combo), hidden = $("input[name=tz]", combo), place = $("input[name=place]", combo);
      let shown = [], active = -1;
      hidden.value = initial;
      let chosen = place.value = input.value = labelFor(initial, initialName);
      const search = (all) => {
        const words = all ? [] : fold(input.value).split(/\s+/).filter(Boolean);
        const now = Date.now();
        // Typing "+8" or "utc-5" matches by current offset too.
        const withOffset = (e) => e.key + " " + fold(offsetLabel(e.tz)).replace("−", "-");
        let hits = words.length ? ENTRIES.filter((e) => words.every((w) => withOffset(e).includes(w.replace("−", "-")))) : ENTRIES.slice(0, CITIES.length);
        const q = words.join(" ");
        hits = hits.map((e, i) => ({ e, i, r: fold(e.label).startsWith(q) ? 0 : 1 })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.e);
        const seen = new Set();
        shown = hits.filter((e) => { const k = fold(e.label) + e.tz; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 60);
        active = shown.length ? Math.max(0, all ? shown.findIndex((e) => e.tz === hidden.value) : 0) : -1;
        list.innerHTML = shown.length ? shown.map((e, i) => `
          <li role="option" id="${list.id}-${i}" data-i="${i}" aria-selected="${i === active}">
            <span class="combo-main">${esc(e.label)} <small>${esc(e.sub)}</small></span>
            <span class="combo-meta">${fmtTime(now, e.tz)} · ${offsetLabel(e.tz)}</span></li>`).join("")
          : `<li class="combo-empty">No matches. Try a big city nearby, a country or an offset like +8.</li>`;
        input.setAttribute("aria-activedescendant", active >= 0 ? `${list.id}-${active}` : "");
      };
      const open = () => { list.hidden = false; input.setAttribute("aria-expanded", "true"); combo.classList.add("open"); };
      const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); combo.classList.remove("open"); input.removeAttribute("aria-activedescendant"); };
      const move = (k) => {
        if (!shown.length) return;
        active = (active + k + shown.length) % shown.length;
        list.querySelectorAll("[role=option]").forEach((o, i) => o.setAttribute("aria-selected", i === active));
        const el = $(`#${list.id}-${active}`, list);
        input.setAttribute("aria-activedescendant", el.id);
        el.scrollIntoView({ block: "nearest" });
      };
      const pick = (i) => {
        const e = shown[i];
        if (!e) return;
        hidden.value = e.tz;
        chosen = place.value = input.value = labelFor(e.tz, e.label);
        close();
      };
      // Opening shows the whole list with the current choice highlighted; typing filters it.
      const reopen = () => { input.select(); search(true); open(); const a = $(`#${list.id}-${active}`, list); if (a) a.scrollIntoView({ block: "nearest" }); };
      input.onfocus = reopen;
      input.onclick = () => { if (list.hidden) reopen(); };
      input.oninput = () => { search(); open(); };
      input.onkeydown = (ev) => {
        if (ev.key === "ArrowDown") { ev.preventDefault(); if (list.hidden) reopen(); else move(1); }
        else if (ev.key === "ArrowUp") { ev.preventDefault(); move(-1); }
        else if (ev.key === "Enter" && !list.hidden) { ev.preventDefault(); pick(active); }
        else if (ev.key === "Escape" && !list.hidden) { ev.preventDefault(); input.value = chosen; close(); }
      };
      list.onmousedown = (ev) => ev.preventDefault(); // keep focus in the input
      list.onclick = (ev) => { const li = ev.target.closest("[role=option]"); if (li) pick(Number(li.dataset.i)); };
      input.onblur = () => { input.value = chosen; close(); };
    }

    el.innerHTML = `<div class="page"><p class="eyebrow">Time zone buddy</p><h1>When can you call home?</h1><p class="lead">Add the people you miss. Green hours are good for both of you (9 AM – 9 PM); yellow is a stretch (8 AM – 10 PM).</p>
      <div data-role="out"></div></div>`;
    let timer;
    const draw = () => {
      const you = store.get("youTz", myTz());
      const buddies = store.get("buddies", []);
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
            <div class="buddy-head"><h3>${esc(b.name)} <span class="muted small">· ${esc(b.place || b.tz.replace(/_/g, " "))} (${offsetLabel(b.tz)})</span></h3>
              <button class="link" data-remove="${i}" aria-label="Remove ${esc(b.name)}">Remove</button></div>
            <div class="buddy-times">
              <div><div class="muted small">You</div><div class="big">${fmtTime(now, you)}</div></div>
              <div><div class="muted small">${esc(b.name)}</div><div class="big">${fmtTime(now, b.tz)}</div>
                <div class="small muted">${new Date(now).toLocaleDateString([], { timeZone: b.tz, weekday: "long" })} · ${diffText}${asleep ? ` · ${icon("moon", "ico-inline")} probably asleep` : ""}</div></div>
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
        ${cards || `<div class="note-empty" style="margin-bottom:16px">No one here yet. Add someone you miss below, like a parent, a sibling or an old friend.</div>`}
        <form class="card" data-role="add">
          <h3>Add someone</h3>
          <div class="row" style="margin-top:8px">
            <label class="field" style="flex:1;min-width:140px">Name <input type="text" name="name" placeholder="e.g. Grandma, Sam" required maxlength="40"></label>
            <div class="field tz-field" style="flex:2;min-width:220px"><label for="tz-search">Their time zone</label>
              <div class="combo" data-role="combo">
                <input type="text" id="tz-search" role="combobox" aria-expanded="false" aria-controls="tz-list" aria-autocomplete="list"
                  autocomplete="off" spellcheck="false" placeholder="Search a city, country or +8">
                ${icon("chevron-down", "combo-caret")}
                <input type="hidden" name="tz"><input type="hidden" name="place">
                <ul class="combo-list" id="tz-list" role="listbox" aria-label="Time zones" hidden></ul>
              </div></div>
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
      tzCombo(add, D_homeTz() || "Europe/London", store.get("homeCity", null));
      add.onsubmit = (e) => {
        e.preventDefault();
        const name = add.name.value.trim();
        if (!name) return;
        buddies.push({ name, tz: add.tz.value, place: add.place.value }); store.set("buddies", buddies); draw();
      };
      setStatus(`Comparing ${buddies.length} time zone${buddies.length === 1 ? "" : "s"}`);
    };
    draw();
    timer = setInterval(() => { if (!el.contains(document.activeElement) || document.activeElement === el) draw(); }, 60000);
    onLeave(() => clearInterval(timer));
  }

  // Searchable city field, styled and driven like the time zone picker on Call home.
  // Suggestions come from CITIES, but any town can be typed and searched.
  function cityCombo(combo, onPick) {
    const fold = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const input = $("[role=combobox]", combo), list = $("[role=listbox]", combo);
    const ENTRIES = CITIES.map((c) => ({ label: `${c.name}, ${c.country}`, name: c.name, sub: c.country, tz: c.tz, key: fold(`${c.name} ${c.country}`) }));
    let shown = [], active = -1, chosen = input.value;
    const search = (all) => {
      const typed = input.value.trim();
      const words = all ? [] : fold(typed).split(/[\s,]+/).filter(Boolean);
      const q = words.join(" ");
      let hits = words.length ? ENTRIES.filter((e) => words.every((w) => e.key.includes(w))) : ENTRIES.slice();
      hits = hits.map((e, i) => ({ e, i, r: fold(e.label).startsWith(q) ? 0 : 1 })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.e);
      // Anything typed that isn't an exact suggestion can be searched as written.
      if (!all && typed && !hits.some((e) => fold(e.label) === fold(typed) || fold(e.name) === fold(typed))) hits.push({ label: typed, sub: "", custom: true });
      shown = hits.slice(0, 60);
      active = shown.length ? Math.max(0, all ? shown.findIndex((e) => fold(e.label) === fold(chosen) || fold(e.name) === fold(chosen)) : 0) : -1;
      const now = Date.now();
      list.innerHTML = shown.map((e, i) => `
        <li role="option" id="${list.id}-${i}" data-i="${i}" aria-selected="${i === active}">
          <span class="combo-main">${e.custom ? `Search “${esc(e.label)}”` : `${esc(e.name)} <small>${esc(e.sub)}</small>`}</span>
          <span class="combo-meta">${e.custom ? "any town works" : fmtTime(now, e.tz)}</span></li>`).join("");
      input.setAttribute("aria-activedescendant", active >= 0 ? `${list.id}-${active}` : "");
    };
    const open = () => { list.hidden = false; input.setAttribute("aria-expanded", "true"); combo.classList.add("open"); };
    const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); combo.classList.remove("open"); input.removeAttribute("aria-activedescendant"); };
    const move = (k) => {
      if (!shown.length) return;
      active = (active + k + shown.length) % shown.length;
      list.querySelectorAll("[role=option]").forEach((o, i) => o.setAttribute("aria-selected", i === active));
      const li = $(`#${list.id}-${active}`, list);
      input.setAttribute("aria-activedescendant", li.id);
      li.scrollIntoView({ block: "nearest" });
    };
    const pick = (i) => {
      const e = shown[i];
      if (!e) return;
      chosen = input.value = e.label;
      close(); onPick();
    };
    const reopen = () => { input.select(); search(true); open(); const a = $(`#${list.id}-${active}`, list); if (a) a.scrollIntoView({ block: "nearest" }); };
    input.onfocus = reopen;
    input.onclick = () => { if (list.hidden) reopen(); };
    input.oninput = () => { search(); open(); };
    input.onkeydown = (ev) => {
      if (ev.key === "ArrowDown") { ev.preventDefault(); if (list.hidden) reopen(); else move(1); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); move(-1); }
      else if (ev.key === "Enter" && !list.hidden && active >= 0) { ev.preventDefault(); pick(active); }
      else if (ev.key === "Escape" && !list.hidden) { ev.preventDefault(); input.value = chosen; close(); }
    };
    list.onmousedown = (ev) => ev.preventDefault(); // keep focus in the input
    list.onclick = (ev) => { const li = ev.target.closest("[role=option]"); if (li) pick(Number(li.dataset.i)); };
    // Typed text is kept on blur (any town is fine); the Find button searches it.
    input.onblur = () => { if (!input.value.trim()) input.value = chosen; close(); };
  }

  function renderCommunity(el) {
    const prefs = store.get("community", { city: getCity().name });
    el.innerHTML = `<div class="page"><p class="eyebrow">Local winter community finder</p><h1>You don't have to hibernate alone.</h1>
      <p class="lead">Winter is when isolation creeps in, and also when lots of places make an effort to bring people together. Find new people and new things to do near you.</p>
      <form class="card finder-form" data-role="form">
        <span class="connect-icon">${icon("map-pin")}</span>
        <div class="field"><label for="city-search">Where you live now</label>
          <div class="combo" data-role="combo">
            <input type="text" id="city-search" name="city" role="combobox" aria-expanded="false" aria-controls="city-list" aria-autocomplete="list"
              autocomplete="off" spellcheck="false" maxlength="60" required placeholder="Search a city or town" value="${esc(prefs.city)}">
            ${icon("chevron-down", "combo-caret")}
            <ul class="combo-list" id="city-list" role="listbox" aria-label="Cities" hidden></ul>
          </div></div>
        <button class="btn">Find</button>
      </form>
      <div data-role="out"></div></div>`;
    const out = $("[data-role=out]", el);
    // [id, label, icon, map search]
    const PLACES = [
      ["coffee", "Coffee shops", "coffee", "coffee shops"],
      ["library", "Libraries", "book-open", "public library"],
      ["center", "Community centers", "landmark", "community center"],
      ["park", "Parks", "tree-pine", "parks"],
      ["books", "Bookstores", "store", "bookstores"],
      ["games", "Game cafes", "dices", "board game cafe"],
      ["market", "Markets", "shopping-bag", "farmers market"],
      ["gym", "Climbing & gyms", "activity", "climbing gym OR rec center"],
    ];
    const draw = () => {
      const city = prefs.city.trim() || getCity().name;
      const link = (q, label, note) => `<li><a href="${search(q)}" target="_blank" rel="noopener">${esc(label)}</a>${note ? `<span class="muted small">${esc(note)}</span>` : ""}</li>`;
      const GROUPS = [
        ["calendar", "Happening this week", "Easy ways in, no commitment", [
          [`winter events this week in ${city}`, "Winter events", "festivals, markets, light shows"],
          [`free events this weekend ${city}`, "Free this weekend", ""],
          [`${city} public library events`, "Library events", "free, low-pressure, all ages"],
          [`open mic OR trivia night ${city}`, "Trivia & open mics", ""],
        ]],
        ["snowflake", "Get outside together", "More daylight, more company", [
          [`ice skating rink ${city}`, "Ice skating", ""],
          [`snowshoe OR cross-country ski club ${city}`, "Snowshoe & ski clubs", ""],
          [`curling club learn to curl ${city}`, "Learn-to-curl nights", ""],
          [`run club OR walking group ${city}`, "Run & walking groups", "great for daylight, too"],
        ]],
        ["sparkles", "Make & learn", "See the same faces every week", [
          [`${city} parks and recreation winter programs`, "Parks & rec classes", "skating, fitness, crafts"],
          [`community choir ${city}`, "Community choirs", ""],
          [`pottery OR art class ${city}`, "Art & pottery classes", ""],
          [`cooking class ${city}`, "Cooking classes", ""],
        ]],
        ["users", "Meet new people", "Groups made for exactly this", [
          [`newcomers club OR new in town ${city}`, "Newcomer groups", "everyone there is new too"],
          [`meetup groups ${city}`, "Meetup groups", ""],
          [`board game cafe OR game night ${city}`, "Board game nights", ""],
          [`volunteer opportunities ${city}`, "Volunteer", "helping others is a fast way to belong"],
        ]],
      ];
      const spot = PLACES.find((x) => x[0] === prefs.place) || PLACES[0];
      out.innerHTML = `
        <section class="card map-card" aria-labelledby="map-title">
          <span class="card-sticker">${icon("map")}</span>
          <div class="map-side">
            <p class="script-label">Places to just show up</p>
            <h2 id="map-title">Around <span class="script">${esc(city)}</span></h2>
            <p>Coffee shops, libraries and community spaces are easy places to be around people, no sign-up needed. Pick one to see it on the map.</p>
            <fieldset class="map-picks"><legend class="sr">Show on the map</legend>
              ${PLACES.map(([id, label, ic]) => `<label class="chip"><input type="radio" name="place" value="${id}"${id === spot[0] ? " checked" : ""}>${icon(ic)}${esc(label)}</label>`).join("")}
            </fieldset>
            <a class="map-open" data-role="map-open" target="_blank" rel="noopener">${icon("external-link")} <span>Open in Google Maps</span></a>
            <p class="muted small">The map is loaded from Google Maps.</p>
          </div>
          <div class="map-frame"><iframe data-role="map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
        </section>
        <h2>New communities near <span class="script">${esc(city)}</span></h2>
        <div class="grid two finder-grid">
          ${GROUPS.map(([ic, title, sub, links]) => `
            <div class="card finder-card">
              <span class="card-sticker">${icon(ic)}</span>
              <p class="script-label">${esc(sub)}</p>
              <h3>${esc(title)}</h3>
              <ul class="clean small">${links.map((x) => link(...x)).join("")}</ul>
            </div>`).join("")}
        </div>
        <p class="muted small">Links open a web search in a new tab. Check dates and details with the organizer.</p>
        <div class="callout dusk"><p>Feeling nervous is normal. Most people at newcomer events are hoping someone talks to them, too.</p></div>`;
      const frame = $("[data-role=map]", out), open = $("[data-role=map-open]", out);
      const showPlace = () => {
        const [, label, , q] = PLACES.find((x) => x[0] === prefs.place) || PLACES[0];
        const where = `${q} near ${city}`;
        frame.src = `https://maps.google.com/maps?q=${encodeURIComponent(where)}&output=embed`;
        frame.title = `Map of ${label.toLowerCase()} near ${city}`;
        open.href = `https://www.google.com/maps/search/${encodeURIComponent(where)}`;
        $("span", open).textContent = `Open ${label.toLowerCase()} in Google Maps`;
      };
      $(".map-picks", out).onchange = (e) => {
        prefs.place = e.target.value; store.set("community", prefs); showPlace();
      };
      showPlace();
      setStatus(`Community ideas for ${city}`);
    };
    const form = $("[data-role=form]", el);
    const find = () => {
      prefs.city = form.city.value.trim();
      store.set("community", prefs); draw();
    };
    form.onsubmit = (e) => { e.preventDefault(); find(); };
    cityCombo($("[data-role=combo]", form), find);
    draw();
  }

  window.Daybreak = {
    CITIES, $, esc, store, search, fmtTime, fmtDur, zoned, tzOffset, hourIn, myTz, getCity,
    renderDaylight, renderCountdown, renderOutside, renderTimezones, renderCommunity, mount,
    onStatus(fn) { statusHook = fn; },
  };
})();
