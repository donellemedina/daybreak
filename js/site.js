/* Daybreak — pages, navigation and the Hawaiʻi-specific content. */
(function () {
  "use strict";
  const D = window.Daybreak;
  const { $, esc, store, search, fmtTime } = D;
  const HST = "Pacific/Honolulu";
  const MIN = 60000;

  // ---------------------------------------------------------------- hometown + weather
  const TOWNS = [
    ["Honolulu", "Oʻahu", 21.307, -157.858], ["Kāneʻohe", "Oʻahu", 21.402, -157.799], ["Waiʻanae", "Oʻahu", 21.437, -158.184],
    ["Hilo", "Hawaiʻi Island", 19.707, -155.09], ["Kailua-Kona", "Hawaiʻi Island", 19.64, -155.997],
    ["Kahului", "Maui", 20.889, -156.474], ["Lahaina", "Maui", 20.878, -156.683], ["Līhuʻe", "Kauaʻi", 21.978, -159.371],
    ["Kaunakakai", "Molokaʻi", 21.09, -157.022], ["Lānaʻi City", "Lānaʻi", 20.828, -156.92],
  ].map(([name, island, lat, lon]) => ({ name, island, lat, lon }));
  const getTown = () => TOWNS.find((t) => t.name === store.get("hometown", "Honolulu")) || TOWNS[0];

  const weatherCache = {};
  async function getWeather(town) {
    const hit = weatherCache[town.name];
    if (hit && Date.now() - hit.at < 10 * MIN) return hit.data;
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + town.lat + "&longitude=" + town.lon +
      "&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m" +
      "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=" + encodeURIComponent(HST);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      const data = (await r.json()).current || null;
      weatherCache[town.name] = { at: Date.now(), data };
      return data;
    } catch {
      return null;
    }
  }
  const skyWords = (code) => {
    if (code === 0) return "clear skies";
    if (code <= 2) return "a few clouds";
    if (code === 3) return "mostly cloudy";
    if (code === 45 || code === 48) return "vog or haze";
    if (code >= 51 && code <= 57) return "light drizzle";
    if (code >= 80 && code <= 82) return "passing showers";
    if (code >= 61 && code <= 67) return "rain";
    if (code >= 95) return "thunderstorms";
    return "island weather";
  };
  const compass = (deg) => ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(deg / 45) % 8];

  // ---------------------------------------------------------------- pages
  let cleanup = () => {};

  function renderHome(el) {
    el.innerHTML = `
      <section class="hero">
        <div class="hero-text">
          <p class="eyebrow">Aloha from far away</p>
          <h1>Far from home this winter?</h1>
          <p class="lead">Daybreak is for people from Hawaiʻi living somewhere colder and darker. A few simple tools to help you
            follow the light where you are, stay close to the people back home, and find new people who feel like family.</p>
          <div class="hero-actions">
            <a class="btn" href="#/daylight">Check today's daylight</a>
            <a class="btn ghost" href="#/call">See when to call home</a>
          </div>
        </div>
        <div class="card now-card" id="home-now">
          <div class="now-top">
            <span class="eyebrow">Right now at home</span>
            <select id="home-town" aria-label="Your hometown">${TOWNS.map((t) =>
              `<option ${t.name === getTown().name ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>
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
            <a class="card tile" href="#/${p.id}"><span class="tile-icon" aria-hidden="true">${p.icon}</span>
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
              <textarea name="text" rows="4" maxlength="280" required placeholder="Musubi and a Diet Coke from the 7-Eleven by the airport."></textarea>
            </label>
            <div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn">Save note</button></div>
          </form>
        </div>
        <ul class="notes" id="notes"></ul>
      </section>`;

    const paint = async () => {
      const town = getTown();
      const now = Date.now();
      const date = Sun.localDate(HST);
      const s = Sun.sunTimes(date.y, date.m, date.d, town.lat, town.lon);
      const time = fmtTime(now, HST);
      $("#home-time").textContent = time;
      $("#home-line").textContent = `in ${town.name}, ${town.island}`;
      const hereTz = D.myTz();
      const diffH = (D.tzOffset(now, hereTz) - D.tzOffset(now, HST)) / 3600000;
      $("#home-here").textContent = hereTz === HST
        ? "You're on Hawaiʻi time too."
        : `Where you are, it's ${fmtTime(now, hereTz)}. Home is ${Math.abs(diffH)} hour${Math.abs(diffH) === 1 ? "" : "s"} ${diffH > 0 ? "behind" : "ahead of"} you.`;
      const sunBit = now < s.sunrise ? `sunrise at ${fmtTime(s.sunrise, HST)}` : now < s.sunset ? `sunset at ${fmtTime(s.sunset, HST)}` : `the sun set at ${fmtTime(s.sunset, HST)}`;
      const w = await getWeather(town);
      if (!el.isConnected) return;
      if (w) {
        $("#home-line").textContent = `in ${town.name}, ${town.island} · ${Math.round(w.temperature_2m)}°F`;
        const dir = w.wind_direction_10m;
        const wind = w.wind_speed_10m < 4 ? "hardly any wind"
          : `${dir >= 20 && dir <= 110 ? "trade winds" : dir >= 150 && dir <= 260 ? "Kona winds" : "wind"} from the ${compass(dir)} at ${Math.round(w.wind_speed_10m)} mph`;
        $("#home-sub").textContent = `${skyWords(w.weather_code)}, ${wind}, ${sunBit}.`.replace(/^./, (c) => c.toUpperCase());
      } else {
        $("#home-sub").textContent = `${sunBit.replace(/^./, (c) => c.toUpperCase())}. (Live weather isn't available right now.)`;
      }
    };
    $("#home-town").onchange = (e) => { store.set("hometown", e.target.value); paint(); };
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

  const RECIPES = [
    {
      id: "musubi", title: "Spam musubi", meta: "Makes 8 · 30 minutes",
      ingredients: ["1 can (12 oz) Spam", "3 cups cooked short-grain rice, kept warm", "4 sheets nori, cut in half the long way",
        "¼ cup shoyu", "¼ cup sugar", "1 Tbsp mirin (optional)", "Furikake (optional)"],
      steps: ["Slice the Spam into 8 slices. Pan-fry over medium heat until browned, 2–3 minutes a side.",
        "Mix the shoyu, sugar and mirin. Pour into the pan and turn the slices until the sauce thickens into a glaze, 1–2 minutes.",
        "Lay a half sheet of nori shiny side down. Set the musubi mold in the middle and pack in about ¾ inch of rice. Sprinkle furikake if you like.",
        "Top with a slice of Spam, press down firmly, then lift the mold off.",
        "Wrap the nori around and seal the end with a dab of water. Best eaten the same day, at room temperature."],
      note: "No musubi mold? Wash out the Spam can, carefully take off the bottom, and use that.",
    },
    {
      id: "long-rice", title: "Chicken long rice", meta: "Serves 4–6 · 1 hour",
      ingredients: ["2 lb boneless, skinless chicken thighs", "6 cups chicken broth", "2-inch piece ginger, sliced",
        "2 cloves garlic, smashed", "1 small onion, sliced (optional)", "6 oz long rice (bean thread noodles)",
        "4 green onions, cut in 1-inch pieces", "Salt or shoyu to taste"],
      steps: ["Soak the long rice in warm water for 30 minutes. Drain and cut into 3–4 inch lengths.",
        "Simmer the chicken, ginger, garlic and onion in the broth for 30–35 minutes, until tender.",
        "Take out the chicken and shred it. Fish out the ginger.",
        "Add the noodles to the broth and simmer about 10 minutes, until they turn clear.",
        "Stir the chicken back in with the green onions. Season with salt or a splash of shoyu."],
      note: "It's even better the next day.",
    },
    {
      id: "butter-mochi", title: "Butter mochi", meta: "9×13 pan · about 24 pieces · 1½ hours",
      ingredients: ["1 lb box mochiko (sweet rice flour)", "2 cups sugar", "1 tsp baking powder", "½ cup (1 stick) butter, melted",
        "4 eggs", "1 can (13.5 oz) coconut milk", "1 can (12 oz) evaporated milk", "1 tsp vanilla"],
      steps: ["Heat the oven to 350°F and grease a 9×13 pan.",
        "Whisk the mochiko, sugar and baking powder together in a big bowl.",
        "In another bowl, whisk the butter, eggs, coconut milk, evaporated milk and vanilla.",
        "Stir the wet into the dry until smooth. Pour into the pan.",
        "Bake about 1 hour, until golden brown on top and pulling away from the sides.",
        "Let it cool completely before cutting. A plastic knife cuts cleanest."],
      note: "The chewy edges are the best part.",
    },
    {
      id: "mac-salad", title: "Mac salad", meta: "Serves 8 · plus chilling time",
      ingredients: ["1 lb elbow macaroni", "1 Tbsp apple cider vinegar", "1 carrot, finely grated", "2 Tbsp grated onion (optional)",
        "2 cups mayonnaise, divided", "½–1 cup whole milk", "1 tsp sugar (optional)", "Salt and pepper"],
      steps: ["Cook the macaroni a couple of minutes past the package time. You want it soft, not al dente.",
        "Drain, and while it's still hot toss it with the vinegar, carrot and onion. Let it cool about 10 minutes.",
        "Mix 1 cup of the mayo with ½ cup milk and the sugar, then stir it into the macaroni.",
        "Chill for a few hours or overnight. It soaks up the dressing.",
        "Before serving, stir in the rest of the mayo with a splash of milk until creamy. Season well."],
      note: "Two scoops rice, one scoop mac.",
    },
  ];

  function renderFood(el) {
    const mine = store.get("recipes", []);
    let current = "musubi";
    el.innerHTML = `
      <p class="eyebrow">Food &amp; home</p>
      <h1>Bring home with you</h1>
      <p class="lead">Food, music and small routines from home can make a new place feel less foreign. Start with a recipe.</p>
      <h2>Recipes</h2>
      <div class="pills" id="recipe-tabs" role="tablist" aria-label="Recipes"></div>
      <article class="card" id="recipe-card"></article>

      <div class="grid wide" style="margin-top:24px;align-items:start">
        <form class="card" id="recipe-form">
          <h3>Add a family recipe</h3>
          <label class="field">Dish <input type="text" name="title" maxlength="60" required placeholder="Aunty's shoyu chicken"></label>
          <label class="field">Whose recipe? <input type="text" name="from" maxlength="40" placeholder="My Aunty Lei"></label>
          <label class="field">Ingredients (one per line) <textarea name="ingredients" rows="4" maxlength="1200" required></textarea></label>
          <label class="field">Steps (one per line) <textarea name="steps" rows="4" maxlength="2000" required></textarea></label>
          <button class="btn" style="margin-top:8px">Save recipe</button>
          <p class="muted small">Saved in this browser only.</p>
        </form>
        <div class="card">
          <h3>Finding ingredients on the mainland</h3>
          <ul class="ticks">
            <li><strong>Mochiko</strong>, <strong>nori</strong> and <strong>furikake</strong>: Asian markets, or online.</li>
            <li><strong>Short-grain rice</strong>: Calrose is what most island families cook.</li>
            <li><strong>Long rice</strong> is bean thread (mung bean) noodles, in the Asian aisle.</li>
            <li><strong>Spam</strong> is in almost every grocery store.</li>
          </ul>
          <p><a href="${search("Hawaii local style recipes")}" target="_blank" rel="noopener">Find more local-style recipes</a></p>
        </div>
      </div>

      <h2>More ways to bring home here</h2>
      <div class="grid wide">
        <div class="card"><h3>Music</h3><ul class="ticks">
          <li>Make a playlist of songs from home: the car, the beach, the backyard parties.</li>
          <li>Stream a Hawaiʻi radio station while you cook or get ready.</li>
          <li>Ask family to send voice memos. A familiar voice helps.</li></ul></div>
        <div class="card"><h3>Routines</h3><ul class="ticks">
          <li>Keep pau hana: a small ritual to mark the end of the workday.</li>
          <li>Watch a game or show at the same time as family and text along.</li>
          <li>Host a potluck where everybody brings a dish from where they grew up.</li></ul></div>
        <div class="card"><h3>Your space</h3><ul class="ticks">
          <li>Put up photos from home where you'll see them every morning.</li>
          <li>Keep slippers at the door and a rice cooker on the counter.</li>
          <li>Find a candle or soap that smells like plumeria or the beach.</li></ul></div>
      </div>`;

    const all = () => [...RECIPES, ...mine.map((r, i) => ({ ...r, id: "mine-" + i, mine: i }))];
    const draw = () => {
      const list = all();
      if (!list.some((r) => r.id === current)) current = list[0].id;
      const tabs = $("#recipe-tabs", el);
      tabs.innerHTML = list.map((r) => `<button role="tab" aria-selected="${r.id === current}" data-id="${esc(r.id)}">${esc(r.title)}</button>`).join("");
      tabs.querySelectorAll("button").forEach((b) => (b.onclick = () => { current = b.dataset.id; draw(); }));
      const r = list.find((x) => x.id === current);
      const card = $("#recipe-card", el);
      card.innerHTML = `
        <h3>${esc(r.title)}</h3>
        <p class="muted small">${esc(r.meta || "")}</p>
        <div class="cols">
          <div><strong>Ingredients</strong><ul>${r.ingredients.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
          <div><strong>Steps</strong><ol>${r.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>
        </div>
        ${r.note ? `<p class="muted"><em>${esc(r.note)}</em></p>` : ""}
        ${r.mine !== undefined ? `<button class="link" data-act="del">Delete this recipe</button>` : ""}`;
      const del = $("[data-act=del]", card);
      if (del) del.onclick = () => { mine.splice(r.mine, 1); store.set("recipes", mine); draw(); };
    };
    const form = $("#recipe-form", el);
    form.onsubmit = (e) => {
      e.preventDefault();
      const lines = (v) => v.split("\n").map((x) => x.trim()).filter(Boolean);
      const from = form.from.value.trim();
      mine.push({ title: form.title.value.trim(), meta: from ? `From ${from}` : "From home", ingredients: lines(form.ingredients.value), steps: lines(form.steps.value) });
      store.set("recipes", mine);
      current = "mine-" + (mine.length - 1);
      form.reset();
      draw();
      $("#recipe-card", el).scrollIntoView({ block: "center" });
    };
    draw();
  }

  function renderSupport(el) {
    el.innerHTML = `
      <p class="eyebrow">Support</p>
      <h1>Support and crisis resources</h1>
      <p class="lead">A first mainland winter can hit hard, especially when you grew up where it's warm and bright. Homesickness usually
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
    { id: "", icon: "🏡", title: "Home", render: renderHome },
    { id: "daylight", icon: "☀️", title: "Daylight", render: tool(D.renderDaylight), blurb: "Today's sunrise, sunset and total daylight where you live, and whether days are getting longer." },
    { id: "countdown", icon: "⏳", title: "Brighter days", render: tool(D.renderCountdown), blurb: "Count down to the solstice and to the day you get back to 10 or more hours of light." },
    { id: "outside", icon: "🚶", title: "Go outside", render: tool(D.renderOutside), blurb: "The best time today for a walk in natural light, fitted around your schedule." },
    { id: "call", icon: "📞", title: "Call home", render: tool(D.renderTimezones), blurb: "Compare your time with family back home so you know when to call." },
    { id: "food", icon: "🍚", title: "Food & home", render: renderFood, blurb: "Local-style recipes, your own family recipes, and other ways to bring home with you." },
    { id: "community", icon: "🤝", title: "Community", render: tool(D.renderCommunity), blurb: "Winter activities and groups near you, plus people from home who live nearby." },
    { id: "support", icon: "💛", title: "Support", render: renderSupport, blurb: "When to talk to a doctor or counselor, plus crisis lines like 988." },
  ];

  // ---------------------------------------------------------------- router
  const head = $("#page-head"), body = $("#page-body");
  const nav = $("#site-nav"), toggle = $("#menu-toggle");
  nav.innerHTML = PAGES.map((p) => `<a href="#/${p.id}" data-id="${p.id}">${esc(p.title)}</a>`).join("");
  $("#footer-links").innerHTML = PAGES.map((p) => `<li><a href="#/${p.id}">${esc(p.title)}</a></li>`).join("");
  const setMenu = (open) => { nav.classList.toggle("open", open); toggle.setAttribute("aria-expanded", String(open)); };
  toggle.onclick = () => setMenu(!nav.classList.contains("open"));

  // Move a page's opening eyebrow, h1 and lead (or its whole .hero) into the tinted header band.
  function liftHeading(el) {
    const hero = el.querySelector(".hero");
    if (hero) { head.appendChild(hero); return; }
    const scope = el.querySelector(".page") || el;
    const h1 = scope.querySelector("h1");
    if (!h1) return;
    const prev = h1.previousElementSibling, next = h1.nextElementSibling;
    if (prev && prev.classList.contains("eyebrow")) head.appendChild(prev);
    head.appendChild(h1);
    if (next && next.classList.contains("lead")) head.appendChild(next);
  }

  function route() {
    const id = location.hash.replace(/^#\/?/, "");
    const page = PAGES.find((p) => p.id === id) || PAGES[0];
    cleanup(); cleanup = () => {};
    head.innerHTML = ""; body.innerHTML = "";
    const el = document.createElement("div");
    el.className = "page-wrap";
    body.appendChild(el);
    page.render(el);
    liftHeading(el);
    head.parentElement.classList.toggle("is-home", !page.id);
    setMenu(false);
    document.title = page.id ? `${page.title} — Daybreak` : "Daybreak — for people from Hawaiʻi getting through a mainland winter";
    document.querySelectorAll("#site-nav a").forEach((a) => a.setAttribute("aria-current", a.dataset.id === page.id ? "page" : "false"));
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  // ---------------------------------------------------------------- footer name
  const first = ["Keala", "Makana", "Leilani", "Kainoa", "Noelani", "Kekoa", "Mālia", "Ikaika", "Ava", "Liam", "Maya", "Noah", "Iris", "Kai"];
  const last = ["Kahale", "Nakamura", "Santos", "Kealoha", "Fujimoto", "Agbayani", "Akana", "Silva", "Chang", "Medeiros", "Kim", "Rivera"];
  const pick = (l) => l[Math.floor(Math.random() * l.length)];
  $("#random-name").textContent = `${pick(first)} ${pick(last)}`;

  route();
})();
