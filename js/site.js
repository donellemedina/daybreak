/* Daybreak — pages, navigation and site content. */
(function () {
  "use strict";
  const D = window.Daybreak;
  const { $, esc, store, search, fmtTime } = D;
  const MIN = 60000;

  // ---------------------------------------------------------------- hometown + weather
  const HOMES = D.CITIES.slice().sort((a, b) => a.name.localeCompare(b.name));
  const getHome = () => HOMES.find((c) => c.name === store.get("homeCity", null)) || null;

  const weatherCache = {};
  async function getWeather(city) {
    const hit = weatherCache[city.name];
    if (hit && Date.now() - hit.at < 10 * MIN) return hit.data;
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + city.lat + "&longitude=" + city.lon +
      "&current=temperature_2m,weather_code&timezone=" + encodeURIComponent(city.tz);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      const data = (await r.json()).current || null;
      weatherCache[city.name] = { at: Date.now(), data };
      return data;
    } catch {
      return null;
    }
  }
  const skyWords = (code) => {
    if (code === 0) return "clear skies";
    if (code <= 2) return "a few clouds";
    if (code === 3) return "mostly cloudy";
    if (code === 45 || code === 48) return "fog";
    if (code >= 51 && code <= 57) return "light drizzle";
    if (code >= 71 && code <= 77) return "snow";
    if (code === 85 || code === 86) return "snow showers";
    if (code >= 80 && code <= 82) return "passing showers";
    if (code >= 61 && code <= 67) return "rain";
    if (code >= 95) return "thunderstorms";
    return "mixed weather";
  };

  // ---------------------------------------------------------------- pages
  let cleanup = () => {};

  function renderHome(el) {
    el.innerHTML = `
      <section class="hero">
        <div class="hero-text">
          <p class="eyebrow">For anyone missing home</p>
          <h1>Far from home this winter?</h1>
          <p class="lead">Moving somewhere new is hard, and short, dark winter days can make it harder. Daybreak has a few simple
            tools to help you follow the light where you are, stay close to the people back home, and find new people who feel like family.</p>
          <div class="hero-actions">
            <a class="btn" href="#/daylight">Check today's daylight</a>
            <a class="btn ghost" href="#/call">See when to call home</a>
          </div>
        </div>
        <div class="card now-card" id="home-now">
          <div class="now-top">
            <span class="eyebrow">Right now at home</span>
            <select id="home-town" aria-label="Your hometown"><option value="">Choose a city…</option>${HOMES.map((c) =>
              `<option value="${esc(c.name)}" ${getHome() && c.name === getHome().name ? "selected" : ""}>${esc(c.name)}, ${esc(c.country)}</option>`).join("")}</select>
          </div>
          <p class="now-time" id="home-time">—</p>
          <p class="now-line" id="home-line">Loading…</p>
          <p class="muted small" id="home-sub"></p>
          <p class="now-here" id="home-here"></p>
        </div>
      </section>

      <section class="section">
        <div class="section-head"><h2>What's here</h2><p class="muted">Small things that help on short, gray days.</p></div>
        <div class="grid tiles">
          ${PAGES.filter((p) => p.blurb).map((p) => `
            <a class="card tile" href="#/${p.id}"><span class="tile-icon">${Icons.icon(p.icon)}</span>
              <h3>${esc(p.title)}</h3><p>${esc(p.blurb)}</p><span class="tile-more">Open <span aria-hidden="true">→</span></span></a>`).join("")}
        </div>
      </section>

      <section class="section split">
        <div>
          <h2>Notes from home</h2>
          <p class="muted">Write down a memory, a place you miss, or the first thing you'll eat when you land.
            Notes stay in this browser only.</p>
          <form class="card" id="note-form">
            <label class="field">Your note
              <textarea name="text" rows="4" maxlength="280" required placeholder="The bakery on the corner that opened at 6 a.m."></textarea>
            </label>
            <div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn">Save note</button></div>
          </form>
        </div>
        <ul class="notes" id="notes"></ul>
      </section>`;

    const paint = async () => {
      const home = getHome();
      const now = Date.now();
      const hereTz = D.myTz();
      if (!home) {
        $("#home-time").textContent = "Where's home?";
        $("#home-line").textContent = "Pick the city you're from to see the time and weather there.";
        $("#home-sub").textContent = "";
        $("#home-here").textContent = `Where you are, it's ${fmtTime(now, hereTz)}.`;
        return;
      }
      const tz = home.tz;
      const date = Sun.localDate(tz);
      const s = Sun.sunTimes(date.y, date.m, date.d, home.lat, home.lon);
      $("#home-time").textContent = fmtTime(now, tz);
      $("#home-line").textContent = `in ${home.name}, ${home.country}`;
      const diffH = (D.tzOffset(now, hereTz) - D.tzOffset(now, tz)) / 3600000;
      $("#home-here").textContent = diffH === 0
        ? `You're in the same time zone as home.`
        : `Where you are, it's ${fmtTime(now, hereTz)}. Home is ${Math.abs(diffH)} hour${Math.abs(diffH) === 1 ? "" : "s"} ${diffH > 0 ? "behind" : "ahead of"} you.`;
      let sunBit = "";
      if (s.sunrise) sunBit = now < s.sunrise ? `sunrise at ${fmtTime(s.sunrise, tz)}` : now < s.sunset ? `sunset at ${fmtTime(s.sunset, tz)}` : `the sun set at ${fmtTime(s.sunset, tz)}`;
      const cap = (t) => t.replace(/^./, (c) => c.toUpperCase());
      $("#home-sub").textContent = sunBit ? cap(sunBit) + "." : "";
      const w = await getWeather(home);
      if (!el.isConnected || getHome() !== home) return;
      if (w) {
        const c = Math.round(w.temperature_2m), f = Math.round(w.temperature_2m * 9 / 5 + 32);
        $("#home-line").textContent = `in ${home.name}, ${home.country} · ${f}°F / ${c}°C`;
        $("#home-sub").textContent = cap([skyWords(w.weather_code), sunBit].filter(Boolean).join(", ")) + ".";
      }
    };
    $("#home-town").onchange = (e) => { store.set("homeCity", e.target.value || null); paint(); };
    paint();
    const timer = setInterval(paint, 30000);
    cleanup = () => clearInterval(timer);

    const notes = store.get("notes", []);
    const list = $("#notes", el);
    const drawNotes = () => {
      list.innerHTML = !notes.length ? `<li class="note-empty">Your notes will show up here.</li>` : notes.map((n, i) => `
        <li class="card"><p>${esc(n.text)}</p>
          <div class="row" style="justify-content:space-between"><span class="muted small">${new Date(n.ts).toLocaleDateString()}</span>
          <button class="link" data-del="${i}" aria-label="Delete note">Delete</button></div></li>`).join("");
      list.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
        notes.splice(Number(b.dataset.del), 1); store.set("notes", notes); drawNotes();
      }));
    };
    const form = $("#note-form", el);
    form.onsubmit = (e) => {
      e.preventDefault();
      const text = form.text.value.trim();
      if (!text) return;
      notes.unshift({ text, ts: Date.now() });
      store.set("notes", notes);
      form.reset();
      drawNotes();
    };
    drawNotes();
  }

  function renderFood(el) {
    const mine = store.get("recipes", []);
    let current = 0;
    el.innerHTML = `
      <p class="eyebrow">Food &amp; home</p>
      <h1>Bring home with you</h1>
      <p class="lead">Nothing tastes like home quite like the dishes you grew up with. Keep them in your own cookbook, and cook one this week.</p>

      <h2>Your <span class="script">family</span> cookbook</h2>
      <p class="muted">Write down the dishes you grew up with, so they're here whenever you need them. Saved in this browser only.</p>
      <div class="cookbook">
        <div class="book-tabs" id="recipe-tabs" role="tablist" aria-label="Your recipes"></div>
        <div id="recipe-card"></div>
      </div>

      <div class="card tips-card">
        <h3 class="icon-head">${Icons.icon("cooking-pot")} Recreating a dish from home</h3>
        <ul class="ticks">
          <li><strong>Ask the cook.</strong> Call whoever made it best and cook it together over video. Write it down as you go.</li>
          <li><strong>Find the ingredients.</strong> International grocery stores and online shops carry a lot. Ask in local groups from your home country.</li>
          <li><strong>Substitute without guilt.</strong> Close enough still tastes like home.</li>
          <li><strong>Share it.</strong> Cook for a new friend. Food is an easy way to tell someone where you're from.</li>
        </ul>
        <p><a href="${search("international grocery store near me")}" target="_blank" rel="noopener">Find international grocery stores near you</a></p>
      </div>`;

    const tabs = $("#recipe-tabs", el), card = $("#recipe-card", el);
    const lines = (v) => v.split("\n").map((x) => x.trim()).filter(Boolean);
    const pageNo = (n) => `<span class="page-no" aria-hidden="true">${n}</span>`;
    // current === mine.length is the blank "new recipe" page at the back of the book.
    const draw = (focus) => {
      current = Math.max(0, Math.min(current, mine.length));
      tabs.innerHTML = mine.map((r, i) => `<button role="tab" aria-selected="${i === current}" data-i="${i}">${esc(r.title)}</button>`).join("")
        + `<button role="tab" class="tab-new" aria-selected="${current === mine.length}" data-i="${mine.length}">${Icons.icon("sparkles")} Add a recipe</button>`;
      tabs.querySelectorAll("button").forEach((b) => (b.onclick = () => { current = Number(b.dataset.i); draw(); }));
      const nav = `<div class="book-nav">
          <button type="button" class="link" data-go="-1" ${current === 0 ? "disabled" : ""}>${Icons.icon("arrow-left")} Previous page</button>
          <button type="button" class="link" data-go="1" ${current === mine.length ? "disabled" : ""}>Next page ${Icons.icon("arrow-right")}</button>
        </div>`;

      if (current === mine.length) {
        card.innerHTML = `
          <form class="book" id="recipe-form" aria-label="Add a recipe">
            <div class="book-page left">
              <p class="page-kicker">Recipe no. ${mine.length + 1}</p>
              <label class="sr" for="rf-title">Dish</label>
              <input class="hand-input title-input" id="rf-title" type="text" name="title" maxlength="60" required placeholder="Name of the dish">
              <label class="kitchen">From the kitchen of <input class="hand-input" type="text" name="from" maxlength="40" placeholder="Grandma"></label>
              <div class="ornament" aria-hidden="true">${Icons.icon("sparkle")}</div>
              <label class="page-head-label" for="rf-ing">Ingredients <small>one per line</small></label>
              <textarea class="lined" id="rf-ing" name="ingredients" rows="7" maxlength="1200" required placeholder="2 cups rice&#10;1 onion&#10;a pinch of love"></textarea>
              ${pageNo(mine.length * 2 + 1)}
            </div>
            <div class="book-page right">
              <label class="page-head-label" for="rf-steps">Method <small>one step per line</small></label>
              <textarea class="lined" id="rf-steps" name="steps" rows="10" maxlength="2000" required placeholder="Rinse the rice until the water runs clear.&#10;…"></textarea>
              <button class="btn" style="margin-top:18px">${Icons.icon("heart")} Add to cookbook</button>
              ${pageNo(mine.length * 2 + 2)}
            </div>
          </form>${mine.length ? nav : ""}`;
        const form = $("#recipe-form", card);
        form.onsubmit = (e) => {
          e.preventDefault();
          const from = form.from.value.trim();
          mine.push({ title: form.title.value.trim(), meta: from ? `From ${from}` : "From home", ingredients: lines(form.ingredients.value), steps: lines(form.steps.value) });
          store.set("recipes", mine);
          current = mine.length - 1;
          draw(true);
        };
        if (focus) form.title.focus({ preventScroll: true });
      } else {
        const r = mine[current];
        card.innerHTML = `
          <article class="book" aria-label="${esc(r.title)}">
            <div class="book-page left">
              <p class="page-kicker">Recipe no. ${current + 1}</p>
              <h3 class="recipe-title">${esc(r.title)}</h3>
              <p class="kitchen">${esc(r.meta || "From home")}</p>
              <div class="ornament" aria-hidden="true">${Icons.icon("sparkle")}</div>
              <p class="page-head-label">Ingredients</p>
              <ul class="ingredients">${r.ingredients.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
              ${pageNo(current * 2 + 1)}
            </div>
            <div class="book-page right">
              <p class="page-head-label">Method</p>
              <ol class="method">${r.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
              <button type="button" class="link tear" data-act="del">Tear out this page</button>
              ${pageNo(current * 2 + 2)}
            </div>
          </article>${nav}`;
        $("[data-act=del]", card).onclick = () => {
          if (!confirm(`Remove "${r.title}" from your cookbook?`)) return;
          mine.splice(current, 1); store.set("recipes", mine); draw();
        };
        if (focus) card.scrollIntoView({ block: "center" });
      }
      card.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => { current += Number(b.dataset.go); draw(); }));
    };
    draw();
  }

  // ---------------------------------------------------------------- music & photos
  // Turn a Spotify share link, embed link, embed code (<iframe …>) or URI into a player.
  function spotifyItem(input) {
    let text = input.trim();
    const frame = text.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i);
    if (frame) text = frame[1].replace(/&amp;/g, "&");
    let m = text.match(/^spotify:(playlist|album|track|artist|episode|show):([A-Za-z0-9]{22})$/i);
    if (!m) {
      let url;
      try { url = new URL(text); } catch { return null; }
      if (!/(^|\.)spotify\.com$/i.test(url.hostname)) return null;
      m = url.pathname.match(/\/(?:intl-[a-z-]+\/)?(?:embed(?:-podcast)?\/)?(playlist|album|track|artist|episode|show)\/([A-Za-z0-9]{22})/i);
      // Spotify's embed code can ask for the plain dark theme (theme=0); keep that choice.
      if (m && url.searchParams.get("theme") === "0") return { type: m[1].toLowerCase(), id: m[2], theme: 0 };
    }
    return m ? { type: m[1].toLowerCase(), id: m[2] } : null;
  }

  // Photos are kept on this device in IndexedDB (too big for localStorage).
  const photoDB = (() => {
    let opening;
    const open = () => (opening ||= new Promise((res, rej) => {
      const r = indexedDB.open("daybreak", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const run = (mode, fn) => open().then((db) => new Promise((res, rej) => {
      const t = db.transaction("photos", mode);
      const req = fn(t.objectStore("photos"));
      t.oncomplete = () => res(req.result);
      t.onerror = () => rej(t.error);
    }));
    return {
      all: () => run("readonly", (st) => st.getAll()),
      put: (x) => run("readwrite", (st) => st.put(x)),
      del: (id) => run("readwrite", (st) => st.delete(id)),
    };
  })();

  // Shrink big camera photos so they load fast and don't fill the disk.
  async function shrink(file, max = 1600) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close && bmp.close();
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.85));
  }

  function renderMemories(el) {
    // Spotify only: drop any non-Spotify players saved by an earlier version.
    const music = store.get("music", []).filter((m) => !m.service && m.id);
    el.innerHTML = `
      <p class="eyebrow">Sights &amp; sounds of home</p>
      <h1>Bring home a little closer</h1>
      <p class="lead">The songs that played in the kitchen and the faces you miss. Keep them in one place for the days you need them.</p>

      <section class="mixtape">
        <div class="section-head">
          <h2>Songs <span class="script">from</span> home</h2>
          <p class="muted small">Works with Spotify playlists, albums, songs and podcasts.</p>
        </div>
        <form class="card connect-card" id="music-form">
          <span class="connect-icon">${Icons.icon("music")}</span>
          <div class="connect-fields">
            <label class="field">Spotify link or embed code
              <input type="text" name="url" autocomplete="off" spellcheck="false" required placeholder="https://open.spotify.com/playlist/… or <iframe …>"></label>
            <label class="field">Call it <input type="text" name="label" maxlength="50" placeholder="Sunday mornings at home"></label>
            <p class="small muted connect-help">In Spotify, open the playlist and choose <strong>Share → Copy link</strong>, or <strong>Share → Embed playlist → Copy</strong> for the embed code. Paste either one here.</p>
            <p class="error" id="music-error" role="alert"></p>
          </div>
          <button class="btn">${Icons.icon("link")} Connect</button>
        </form>
        <div class="players" id="players"></div>
      </section>

      <section>
        <div class="section-head">
          <h2>Favorite <span class="script">photos</span></h2>
          <p class="muted small">Photos stay on this device. They're never uploaded anywhere.</p>
        </div>
        <label class="dropzone" id="dropzone">
          <input type="file" id="photo-input" accept="image/*" multiple>
          <span class="dz-icon">${Icons.icon("image-plus")}</span>
          <span><strong>Add photos</strong><br><span class="muted small">Drop them here, or tap to choose from your device</span></span>
        </label>
        <p class="error" id="photo-error" role="alert"></p>
        <div class="photo-wall" id="photo-wall"></div>
      </section>

      <dialog class="viewer" id="viewer" aria-label="Photo">
        <button type="button" class="viewer-close" data-v="close" aria-label="Close">${Icons.icon("x")}</button>
        <button type="button" class="viewer-nav prev" data-v="-1" aria-label="Previous photo">${Icons.icon("chevron-left")}</button>
        <figure><img alt=""><figcaption></figcaption></figure>
        <button type="button" class="viewer-nav next" data-v="1" aria-label="Next photo">${Icons.icon("chevron-right")}</button>
      </dialog>`;

    // ---- music
    const players = $("#players", el), mform = $("#music-form", el), merr = $("#music-error", el);
    const drawMusic = () => {
      if (!music.length) {
        players.innerHTML = `<div class="note-empty">No music yet. Paste a playlist from home above, maybe the one you'd put on during a long drive.</div>`;
        return;
      }
      players.innerHTML = music.map((m, i) => `
        <div class="player">
          <div class="player-label"><span class="tape-label">${esc(m.label || "Songs from home")}</span>
            <button type="button" class="link" data-del="${i}" aria-label="Remove ${esc(m.label || "this player")}">Remove</button></div>
          <iframe title="Spotify player: ${esc(m.label || m.type)}" src="https://open.spotify.com/embed/${esc(m.type)}/${esc(m.id)}?utm_source=generator${m.theme === 0 ? "&amp;theme=0" : ""}"
            height="${m.type === "track" || m.type === "episode" ? 152 : 352}" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>
        </div>`).join("");
      players.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
        music.splice(Number(b.dataset.del), 1); store.set("music", music); drawMusic();
      }));
    };
    mform.onsubmit = (e) => {
      e.preventDefault();
      const item = spotifyItem(mform.url.value);
      if (!item) {
        merr.textContent = /spotify\.link|spoti\.fi/i.test(mform.url.value)
          ? "That's a short link. Open it in your browser first, then copy the open.spotify.com address."
          : "That doesn't look like a Spotify link or embed code. Links start with https://open.spotify.com/";
        return;
      }
      merr.textContent = "";
      music.unshift({ ...item, label: mform.label.value.trim() });
      store.set("music", music);
      mform.reset();
      drawMusic();
    };
    drawMusic();

    // ---- photos
    const wall = $("#photo-wall", el), perr = $("#photo-error", el), viewer = $("#viewer", el);
    let photos = [], urls = [], showing = 0;
    const freeUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
    cleanup = () => { freeUrls(); if (viewer.open) viewer.close(); };
    if (!window.indexedDB) {
      wall.innerHTML = `<div class="note-empty">Your browser can't store photos here. Try another browser, or turn off private browsing.</div>`;
      $("#dropzone", el).classList.add("hidden");
      return;
    }
    const drawPhotos = async () => {
      photos = (await photoDB.all()).sort((a, b) => b.added - a.added || (a.id < b.id ? 1 : -1));
      freeUrls();
      urls = photos.map((p) => URL.createObjectURL(p.blob));
      if (!photos.length) {
        wall.innerHTML = `<div class="note-empty">No photos yet. Add the people, places and meals you miss most.</div>`;
        return;
      }
      wall.innerHTML = photos.map((p, i) => `
        <figure class="snap">
          <button type="button" class="snap-photo" data-open="${i}" aria-label="View photo${p.caption ? ": " + esc(p.caption) : ""}"><img src="${urls[i]}" alt="${esc(p.caption)}" loading="lazy"></button>
          <input class="snap-caption" type="text" maxlength="60" value="${esc(p.caption)}" placeholder="Write a caption…" data-cap="${i}" aria-label="Caption">
          <button type="button" class="snap-del" data-del="${i}" aria-label="Remove photo">${Icons.icon("trash-2")}</button>
        </figure>`).join("");
      wall.querySelectorAll("[data-open]").forEach((b) => (b.onclick = () => openViewer(Number(b.dataset.open))));
      wall.querySelectorAll("[data-cap]").forEach((inp) => (inp.onchange = () => {
        const p = photos[Number(inp.dataset.cap)];
        p.caption = inp.value.trim(); photoDB.put(p);
        $("img", inp.parentElement).alt = p.caption;
      }));
      wall.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
        if (!confirm("Remove this photo from Daybreak? The original on your device isn't touched.")) return;
        await photoDB.del(photos[Number(b.dataset.del)].id); drawPhotos();
      }));
    };
    const addFiles = async (files) => {
      perr.textContent = "";
      const bad = [];
      for (const f of files) {
        if (!f.type.startsWith("image/")) { bad.push(f.name); continue; }
        try {
          const blob = await shrink(f);
          const now = Date.now();
          await photoDB.put({ id: `${now}-${Math.random().toString(36).slice(2, 8)}`, blob, caption: "", added: now });
        } catch { bad.push(f.name); }
      }
      if (bad.length) perr.textContent = `Couldn't add ${bad.join(", ")}. Try a JPEG or PNG.`;
      drawPhotos();
    };
    const input = $("#photo-input", el), dz = $("#dropzone", el);
    input.onchange = () => { addFiles([...input.files]); input.value = ""; };
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("over"); };
    dz.ondragleave = () => dz.classList.remove("over");
    dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove("over"); addFiles([...e.dataTransfer.files]); };

    const openViewer = (i) => {
      showing = (i + photos.length) % photos.length;
      $("img", viewer).src = urls[showing];
      $("img", viewer).alt = photos[showing].caption;
      $("figcaption", viewer).textContent = photos[showing].caption;
      viewer.querySelectorAll(".viewer-nav").forEach((b) => (b.hidden = photos.length < 2));
      if (!viewer.open) viewer.showModal();
    };
    viewer.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => {
      if (b.dataset.v === "close") viewer.close(); else openViewer(showing + Number(b.dataset.v));
    }));
    viewer.onclick = (e) => { if (e.target === viewer) viewer.close(); };
    viewer.onkeydown = (e) => {
      if (e.key === "ArrowRight") openViewer(showing + 1);
      if (e.key === "ArrowLeft") openViewer(showing - 1);
    };
    drawPhotos();
  }

  function renderSupport(el) {
    el.innerHTML = `
      <p class="eyebrow">Support</p>
      <h1>Support and crisis resources</h1>
      <p class="lead">A first winter somewhere new can hit hard, especially far from the people you love. Homesickness usually
        eases with light and connection. If it's heavier than that, please reach out.</p>
      <div class="callout red"><p><strong>If you're thinking about suicide or are in crisis, reach out now.</strong> You don't have to be in immediate danger to call.</p></div>
      <div class="grid">
        <div class="card hotline"><span class="muted small">US · 24/7 · free and confidential</span><h3>988 Suicide &amp; Crisis Lifeline</h3>
          <span class="num">Call or text 988</span>
          <span class="small"><a href="tel:988">Call 988</a> · <a href="sms:988">Text 988</a> · <a href="https://988lifeline.org/chat/" target="_blank" rel="noopener">Chat online</a></span>
          <span class="small muted">Veterans: call 988 and press 1. Spanish: press 2.</span></div>
        <div class="card hotline"><span class="muted small">US · 24/7 · by text</span><h3>Crisis Text Line</h3>
          <span class="num">Text HOME to 741741</span>
          <span class="small"><a href="sms:741741?&amp;body=HOME">Start a text</a></span></div>
        <div class="card hotline"><span class="muted small">Immediate danger</span><h3>Emergency services</h3>
          <span class="num">Call 911</span>
          <span class="small">or go to the nearest emergency room.</span></div>
        <div class="card hotline"><span class="muted small">Outside the US</span><h3>Find a helpline</h3>
          <span class="small"><a href="https://findahelpline.com" target="_blank" rel="noopener">findahelpline.com</a> lists free, confidential lines in many countries.</span>
          <span class="small muted">LGBTQ+ young people (US): The Trevor Project, 1-866-488-7386.</span></div>
      </div>

      <h2>When to talk to a doctor or counselor</h2>
      <p>Reach out to a doctor, therapist, or campus counseling center if, for <strong>two weeks or more</strong>, you notice:</p>
      <ul class="ticks">
        <li>Feeling sad, empty, or hopeless most of the day</li>
        <li>Losing interest in things you usually enjoy</li>
        <li>Sleeping much more or much less than usual</li>
        <li>Big changes in appetite or weight</li>
        <li>Pulling away from friends, family or calls home</li>
        <li>Trouble getting through work, school or daily tasks</li>
        <li>Leaning on alcohol or other substances to cope</li>
        <li>Low mood that comes back each fall or winter</li>
      </ul>
      <div class="callout"><p>That last one can be a sign of <strong>seasonal affective disorder (SAD)</strong>, which is very treatable with talk therapy,
        medication, or light therapy. Ask a doctor before starting a light box, especially if you have eye conditions or bipolar disorder.</p></div>
      <div class="callout red"><p><strong>Don't wait two weeks</strong> if you're having thoughts of hurting yourself or that life isn't worth living. Reach out to 988 or someone you trust today.</p></div>

      <h2>Where to start</h2>
      <ul class="ticks">
        <li>Your primary care doctor. You can simply say, "I've been feeling down and want to talk about it."</li>
        <li>Student counseling services or an Employee Assistance Program (EAP) at work, which are often free.</li>
        <li>Your insurance's directory of therapists, or <a href="https://findtreatment.gov" target="_blank" rel="noopener">findtreatment.gov</a> (SAMHSA).</li>
        <li>Tell one person you trust how you're really doing, whether they're here or back home.</li>
      </ul>
      <p class="muted small">Daybreak is not a medical service and can't give medical advice.</p>`;
  }

  // Wrap a shared winter tool so it can be mounted and unmounted like a page.
  const tool = (render) => (el) => { cleanup = D.mount(render, el); };

  const PAGES = [
    { id: "home", icon: "house", title: "Home", render: renderHome },
    { id: "daylight", icon: "sun", title: "Daylight", render: tool(D.renderDaylight), blurb: "Today's sunrise, sunset and total daylight where you live, and whether days are getting longer." },
    { id: "countdown", icon: "hourglass", title: "Brighter days", render: tool(D.renderCountdown), blurb: "Count down to the solstice, to longer days, and to the things you're looking forward to, on a daylight calendar." },
    { id: "outside", icon: "footprints", title: "Go outside", render: tool(D.renderOutside), blurb: "The best time for a walk in natural light, and sliders to plan how you'll spend today's daylight." },
    { id: "call", icon: "phone", title: "Call home", render: tool(D.renderTimezones), blurb: "Compare your time with family back home so you know when to call." },
    { id: "food", icon: "cooking-pot", title: "Food & home", render: renderFood, blurb: "Keep your family's recipes in a cookbook, with tips for recreating dishes from home." },
    { id: "memories", icon: "headphones", title: "Music & photos", render: renderMemories, blurb: "Play your Spotify playlists from home and keep a wall of your favorite photos." },
    { id: "community", icon: "users", title: "Community", render: tool(D.renderCommunity), blurb: "Winter events, clubs, classes and groups near you, for meeting new people." },
    { id: "support", icon: "heart-handshake", title: "Support", render: renderSupport, blurb: "When to talk to a doctor or counselor, plus crisis lines like 988." },
  ];

  // ---------------------------------------------------------------- router
  const head = $("#page-head"), body = $("#page-body");
  const nav = $("#site-nav"), toggle = $("#menu-toggle");
  $("#footer-links").innerHTML = PAGES.map((p) => `<li><a href="#/${p.id}">${esc(p.title)}</a></li>`).join("");

  // Top menu: plain links plus dropdown groups.
  const NAV = [
    { page: "home" },
    { label: "Daylight", ids: ["daylight", "countdown", "outside"] },
    { label: "Stay connected", ids: ["call", "community", "food", "memories"] },
    { page: "support" },
  ];
  const byId = (id) => PAGES.find((p) => p.id === id);
  nav.innerHTML = NAV.map((n, gi) => {
    if (n.ids == null) { const p = byId(n.page); return `<a class="nav-link" href="#/${p.id}" data-id="${p.id}">${esc(p.title)}</a>`; }
    return `<div class="nav-group" data-group="${gi}">
      <button type="button" class="nav-group-btn" aria-expanded="false" aria-controls="menu-${gi}">${esc(n.label)} <span class="caret" aria-hidden="true">▾</span></button>
      <div class="dropdown" id="menu-${gi}" role="menu">
        ${n.ids.map(byId).map((p) => `<a role="menuitem" href="#/${p.id}" data-id="${p.id}">
          <span class="dd-icon">${Icons.icon(p.icon)}</span>
          <span><span class="dd-title">${esc(p.title)}</span><span class="dd-blurb">${esc(p.blurb)}</span></span></a>`).join("")}
      </div></div>`;
  }).join("");

  const groups = [...nav.querySelectorAll(".nav-group")];
  const setGroup = (g, open) => {
    g.classList.toggle("open", open);
    $(".nav-group-btn", g).setAttribute("aria-expanded", String(open));
  };
  const closeGroups = (except) => groups.forEach((g) => g !== except && setGroup(g, false));
  const hoverable = window.matchMedia("(hover: hover) and (min-width: 961px)");
  groups.forEach((g) => {
    const btn = $(".nav-group-btn", g);
    const items = () => [...g.querySelectorAll(".dropdown a")];
    let hoverOpenedAt = 0;
    btn.onclick = () => {
      // A click right after hover opened it should keep it open, not toggle it shut.
      const open = Date.now() - hoverOpenedAt < 600 ? true : !g.classList.contains("open");
      closeGroups(g); setGroup(g, open);
    };
    btn.onkeydown = (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); closeGroups(g); setGroup(g, true); requestAnimationFrame(() => items()[0].focus()); }
    };
    g.onkeydown = (e) => {
      const list = items(), i = list.indexOf(document.activeElement);
      if (e.key === "Escape") { setGroup(g, false); btn.focus(); }
      else if (e.key === "ArrowDown" && i >= 0) { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      else if (e.key === "ArrowUp" && i >= 0) { e.preventDefault(); (i === 0 ? btn : list[i - 1]).focus(); }
    };
    let leaveTimer;
    g.onmouseenter = () => {
      if (!hoverable.matches) return;
      clearTimeout(leaveTimer);
      if (!g.classList.contains("open")) hoverOpenedAt = Date.now();
      closeGroups(g); setGroup(g, true);
    };
    g.onmouseleave = () => { if (hoverable.matches) leaveTimer = setTimeout(() => setGroup(g, false), 200); };
    g.addEventListener("focusout", (e) => { if (!g.contains(e.relatedTarget) && hoverable.matches) setGroup(g, false); });
  });
  document.addEventListener("click", (e) => { if (!nav.contains(e.target)) closeGroups(); });

  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (!open) closeGroups();
  };
  toggle.onclick = (e) => { e.stopPropagation(); setMenu(!nav.classList.contains("open")); };

  // Move a page's opening eyebrow, h1 and lead (or its whole .hero) into the tinted header band.
  const STICKER_NOTES = { daylight: "chase the sun", countdown: "almost there!", outside: "fresh air", call: "ring ring", food: "tastes like home", memories: "press play", community: "find your people", support: "you matter" };
  function liftHeading(el, page) {
    const hero = el.querySelector(".hero");
    if (hero) { head.appendChild(hero); return; }
    const scope = el.querySelector(".page") || el;
    const h1 = scope.querySelector("h1");
    if (!h1) return;
    const prev = h1.previousElementSibling, next = h1.nextElementSibling;
    if (prev && prev.classList.contains("eyebrow")) head.appendChild(prev);
    head.appendChild(h1);
    if (next && next.classList.contains("lead")) head.appendChild(next);
    // Scrapbook stickers: a postage stamp with the page's icon and a little handwritten note
    const deco = document.createElement("div");
    deco.className = "head-stickers";
    deco.setAttribute("aria-hidden", "true");
    deco.innerHTML = `<span class="stamp"><span>${Icons.icon(page.icon)}</span><small>Daybreak</small></span>
      <span class="sticker-note">${STICKER_NOTES[page.id] || "hello!"}</span><span class="sticker-star">✺</span>`;
    head.appendChild(deco);
  }

  // ---------------------------------------------------------------- presentation slides
  // The opening slide and the takeaways slide. Edit the text here.
  const PRESENTER = "Donelle Medina";
  const COURSE = "BMIS 235 · Final Project";
  const slideHead = () => `
    <header class="slide-head">
      <h1 class="slide-name">${esc(PRESENTER)}</h1>
      <p class="slide-course">${esc(COURSE)}</p>
    </header>`;

  function renderOpening(el) {
    el.innerHTML = `
      <div class="slide-inner">
        ${slideHead()}
        <div class="slide-grid">
          <div class="slide-points">
            <div class="point">
              <p class="point-label">The problem</p>
              <p class="point-text">Winter far from home is lonely: short, dark days, family asleep in another time zone, and no one nearby yet.</p>
            </div>
            <div class="point">
              <p class="point-label">How I found it</p>
              <p class="point-text">Friends who moved for school stopped going outside before dark, missed calls home, and didn't know where to meet people.</p>
            </div>
            <div class="point">
              <p class="point-label">What "fixed" looks like</p>
              <p class="point-text">Someone far from home can see the light coming back, call family at a good time, and find people nearby, all in one place.</p>
            </div>
          </div>
          <div class="slide-cards">
            <a class="slide-card solution" href="#/home">
              <span class="slide-tape" aria-hidden="true"></span>
              <span class="slide-kicker">Card 1 · live demo</span>
              <span class="slide-title">The solution ${Icons.icon("arrow-right")}</span>
              <span class="slide-sub">Opens Daybreak, the live site: daylight, calls home, recipes, music and community.</span>
            </a>
            <a class="slide-card takeaways" href="#/takeaways">
              <span class="slide-kicker">Card 2 · wrap-up</span>
              <span class="slide-title">Takeaways ${Icons.icon("arrow-right")}</span>
              <span class="slide-sub">What I learned, and what was hardest.</span>
            </a>
          </div>
        </div>
      </div>`;
  }

  function renderTakeaways(el) {
    el.innerHTML = `
      <div class="slide-inner">
        ${slideHead()}
        <h2 class="slide-section">Takeaways</h2>
        <div class="slide-grid even">
          <div class="takeaway-card learned">
            <p class="point-label">What I learned</p>
            <ul class="takeaway-list">
              <li>Small tools beat big promises. Each page does one clear thing.</li>
              <li>Sunrise and sunset can be worked out right in the browser, no outside service needed.</li>
              <li>Design for every screen: phones, tablets and big monitors.</li>
              <li>Personal things like recipes and photos can stay private, saved only in the visitor's browser.</li>
            </ul>
          </div>
          <div class="takeaway-card hardest">
            <p class="point-label">What was hardest</p>
            <ul class="takeaway-list">
              <li>Time zones: daylight saving and half-hour offsets make "when should I call?" tricky.</li>
              <li>Keeping a fun, colorful look easy to read for everyone.</li>
              <li>Deciding what to cut so each page stays focused.</li>
            </ul>
          </div>
        </div>
        <nav class="slide-nav" aria-label="Presentation">
          <a class="btn lavender" href="#/">${Icons.icon("arrow-left")} Back to the start</a>
          <a class="btn" href="#/home">Open Daybreak ${Icons.icon("arrow-right")}</a>
        </nav>
      </div>`;
  }

  const SLIDES = {
    "": { title: `${PRESENTER} — ${COURSE}`, render: renderOpening },
    takeaways: { title: `Takeaways — ${PRESENTER}`, render: renderTakeaways },
  };
  const slideBox = $("#slide");

  function route() {
    const id = location.hash.replace(/^#\/?/, "");
    cleanup(); cleanup = () => {};
    // Presentation slides take over the whole screen (no site header or footer).
    const slide = SLIDES[id];
    document.body.classList.toggle("slide-mode", !!slide);
    if (slide) {
      head.innerHTML = ""; body.innerHTML = "";
      slideBox.innerHTML = ""; slide.render(slideBox);
      document.title = slide.title;
      window.scrollTo(0, 0);
      return;
    }
    slideBox.innerHTML = "";
    const page = PAGES.find((p) => p.id === id) || byId("home");
    head.innerHTML = ""; body.innerHTML = "";
    const el = document.createElement("div");
    el.className = "page-wrap";
    body.appendChild(el);
    page.render(el);
    liftHeading(el, page);
    head.parentElement.classList.toggle("is-home", page.id === "home");
    setMenu(false);
    document.title = page.id !== "home" ? `${page.title} — Daybreak` : "Daybreak — for anyone far from home this winter";
    document.querySelectorAll("#site-nav a").forEach((a) => a.setAttribute("aria-current", a.dataset.id === page.id ? "page" : "false"));
    groups.forEach((g) => g.classList.toggle("current", !!g.querySelector(`a[data-id="${page.id}"]`)));
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  // "Skip to content" moves focus instead of changing the URL (which the router would treat as a page).
  $(".skip").onclick = (e) => {
    e.preventDefault();
    const target = document.body.classList.contains("slide-mode") ? $("#slide") : $("#main");
    target.setAttribute("tabindex", "-1"); target.focus();
  };

  // ---------------------------------------------------------------- footer name
  const first = ["Ava", "Liam", "Maya", "Noah", "Zara", "Elijah", "Iris", "Kai", "Luna", "Theo", "Nora", "Felix", "Amara", "Mateo", "Priya", "Omar"];
  const last = ["Rivera", "Chen", "Patel", "Okafor", "Nakamura", "Silva", "Novak", "Larsen", "Haddad", "Moreau", "Kim", "Brennan", "Duarte", "Ivanova"];
  const pick = (l) => l[Math.floor(Math.random() * l.length)];
  $("#random-name").textContent = `${pick(first)} ${pick(last)}`;

  route();
})();
