// Sunrise / sunset math (based on the standard "sunrise equation").
// All returned times are JS timestamps (ms, UTC). No network needed.
(function (root) {
  const RAD = Math.PI / 180;
  const DAY_MS = 86400000;
  const J1970 = 2440587.5;
  const J2000 = 2451545;

  // y, m (1-12), d: the city's local calendar date.
  function sunTimes(y, m, d, lat, lon) {
    const jNoonUTC = Date.UTC(y, m - 1, d, 12) / DAY_MS + J1970;
    const n = Math.round(jNoonUTC - J2000 + 0.0008);
    const jStar = n - lon / 360;
    const M = ((357.5291 + 0.98560028 * jStar) % 360 + 360) % 360;
    const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
    const lambda = (M + C + 180 + 102.9372) % 360;
    const jTransit = J2000 + jStar + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
    const sinDec = Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosW = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * sinDec) / (Math.cos(lat * RAD) * cosDec);
    const toMs = (j) => (j - J1970) * DAY_MS;
    const noon = toMs(jTransit);
    if (cosW > 1) return { noon, sunrise: null, sunset: null, daylightMs: 0, polar: "night" };
    if (cosW < -1) return { noon, sunrise: null, sunset: null, daylightMs: DAY_MS, polar: "day" };
    const w = Math.acos(cosW) / RAD;
    const sunrise = toMs(jTransit - w / 360);
    const sunset = toMs(jTransit + w / 360);
    return { noon, sunrise, sunset, daylightMs: sunset - sunrise, polar: null };
  }

  // Add days to a {y,m,d} calendar date.
  function addDays(date, n) {
    const t = new Date(Date.UTC(date.y, date.m - 1, date.d + n));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }

  // Today's calendar date in a given IANA time zone.
  function localDate(tz, now = new Date()) {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
    const get = (t) => Number(parts.find((p) => p.type === t).value);
    return { y: get("year"), m: get("month"), d: get("day") };
  }

  function daylightOn(date, lat, lon) {
    return sunTimes(date.y, date.m, date.d, lat, lon).daylightMs;
  }

  // Find the next date (within a year) when the daylight trend flips.
  function nextTurningPoint(start, lat, lon) {
    const d0 = daylightOn(start, lat, lon);
    const d1 = daylightOn(addDays(start, 1), lat, lon);
    const growing = d1 >= d0;
    let prev = d1;
    for (let i = 2; i < 370; i++) {
      const date = addDays(start, i);
      const cur = daylightOn(date, lat, lon);
      if (growing ? cur < prev : cur > prev) return { date: addDays(start, i - 1), growingNow: growing };
      prev = cur;
    }
    return { date: null, growingNow: growing };
  }

  // First date (within a year) with at least `hours` of daylight.
  function firstDayWithDaylight(start, lat, lon, hours) {
    const target = hours * 3600000;
    for (let i = 0; i < 370; i++) {
      const date = addDays(start, i);
      if (daylightOn(date, lat, lon) >= target) return { date, days: i };
    }
    return null;
  }

  const api = { sunTimes, addDays, localDate, daylightOn, nextTurningPoint, firstDayWithDaylight };
  if (typeof module !== "undefined") module.exports = api;
  else root.Sun = api;
})(this);
