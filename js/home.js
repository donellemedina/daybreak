/* Daybreak — the window home: live Hawaiʻi sky, mail, lānai, kitchen, mauka. */
(function () {
  "use strict";
  const D = window.Daybreak;
  const { $, esc, store, search, fmtTime } = D;
  const HST = "Pacific/Honolulu";
  const MIN = 60000;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------------------------------------------------------- toast
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3800);
  }

  // ---------------------------------------------------------------- hometown
  const TOWNS = [
    ["Honolulu", "Oʻahu", 21.307, -157.858], ["Kāneʻohe", "Oʻahu", 21.402, -157.799], ["Waiʻanae", "Oʻahu", 21.437, -158.184],
    ["Hilo", "Hawaiʻi Island", 19.707, -155.09], ["Kailua-Kona", "Hawaiʻi Island", 19.64, -155.997],
    ["Kahului", "Maui", 20.889, -156.474], ["Lahaina", "Maui", 20.878, -156.683], ["Līhuʻe", "Kauaʻi", 21.978, -159.371],
    ["Kaunakakai", "Molokaʻi", 21.09, -157.022], ["Lānaʻi City", "Lānaʻi", 20.828, -156.92],
  ].map(([name, island, lat, lon]) => ({ name, island, lat, lon }));
  const getTown = () => TOWNS.find((t) => t.name === store.get("hometown", "Honolulu")) || TOWNS[0];

  const townSel = $("#home-town");
  townSel.innerHTML = TOWNS.map((t) => `<option ${t.name === getTown().name ? "selected" : ""}>${esc(t.name)}</option>`).join("");
  townSel.onchange = () => { store.set("hometown", townSel.value); weather = null; refreshWeather(); paint(); };

  // ---------------------------------------------------------------- weather (Open-Meteo, no key needed)
  let weather = null;
  async function refreshWeather() {
    const t = getTown();
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + t.lat + "&longitude=" + t.lon +
      "&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,cloud_cover,is_day" +
      "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=" + encodeURIComponent(HST);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      const data = await r.json();
      weather = data.current || null;
    } catch {
      weather = null;
    }
    paint();
  }

  const RAIN_CODES = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];
  const sky = (code) => {
    if (code === 0) return "clear skies";
    if (code <= 2) return "a few clouds";
    if (code === 3) return "mostly cloudy";
    if (code === 45 || code === 48) return "a little vog or haze";
    if (code >= 51 && code <= 57) return "a light drizzle";
    if (code >= 80 && code <= 82) return "a passing shower";
    if (code >= 61 && code <= 67) return "steady rain";
    if (code >= 95) return "thunder somewhere out there";
    return "island weather";
  };
  const compass = (deg) => ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(deg / 45) % 8];
  const breezeWord = (mph) => (mph < 5 ? "still" : mph < 18 ? "breezy" : mph < 28 ? "windy" : "really windy");

  // ---------------------------------------------------------------- the live window
  const skyEl = $("#sky");
  function phaseFor(now, s) {
    if (!s.sunrise) return "day";
    if (now < s.sunrise - 40 * MIN || now > s.sunset + 40 * MIN) return "night";
    if (now < s.sunrise + 40 * MIN) return "dawn";
    if (now > s.sunset) return "dusk";
    if (now > s.sunset - 80 * MIN) return "golden";
    return "day";
  }
  const PALETTES = {
    night: ["#0b1a33", "#1b3159", "#2b4775"],
    dawn: ["#7aa7d6", "#f7b3a0", "#ffd9a8"],
    day: ["#3f97d6", "#86c6ea", "#d6f0f8"],
    golden: ["#6fa8d8", "#ffc98a", "#ffe2b0"],
    dusk: ["#2b3d73", "#c96f7a", "#f4b37c"],
  };

  function paint() {
    const town = getTown();
    const now = Date.now();
    const date = Sun.localDate(HST);
    const s = Sun.sunTimes(date.y, date.m, date.d, town.lat, town.lon);
    const phase = phaseFor(now, s);
    const [a, b, c] = PALETTES[phase];
    skyEl.style.setProperty("--sky-top", a);
    skyEl.style.setProperty("--sky-mid", b);
    skyEl.style.setProperty("--sky-low", c);
    skyEl.classList.toggle("night", phase === "night");

    // Sun arcs across the sky between sunrise and sunset.
    const sun = $("#sun"), moon = $("#moon");
    const f = Math.min(1, Math.max(0, (now - s.sunrise) / (s.sunset - s.sunrise)));
    sun.style.left = 10 + f * 80 + "%";
    sun.style.top = 62 - Math.sin(f * Math.PI) * 48 + "%";
    moon.style.left = "78%"; moon.style.top = "16%";

    // Weather → wording, wind speed, clouds, rain.
    const time = fmtTime(now, HST);
    let line = `It's ${time} in ${town.name}.`;
    const bits = [];
    if (weather) {
      const temp = Math.round(weather.temperature_2m);
      const rain = RAIN_CODES.includes(weather.weather_code);
      line = `It's ${time} in ${town.name}, ${temp}° and ${rain ? "a little rainy" : breezeWord(weather.wind_speed_10m)}.`;
      const dir = weather.wind_direction_10m;
      const trades = dir >= 20 && dir <= 110;
      const kona = dir >= 150 && dir <= 260;
      if (weather.wind_speed_10m >= 4) {
        bits.push(`${trades ? "Trade winds" : kona ? "Kona winds" : "Wind"} from the ${compass(dir)} at ${Math.round(weather.wind_speed_10m)} mph`);
      } else bits.push("Hardly any wind");
      bits.push(sky(weather.weather_code));
      skyEl.style.setProperty("--wind", Math.max(3, Math.min(10, 10 - weather.wind_speed_10m * 0.35)) + "s");
      setSoftClouds(Math.round((weather.cloud_cover ?? 30) / 18) + 1);
      weatherRain = rain;
    } else {
      setSoftClouds(3);
      weatherRain = false;
    }
    if (s.sunrise) {
      if (now < s.sunrise) bits.push(`sunrise at ${fmtTime(s.sunrise, HST)}`);
      else if (now < s.sunset) bits.push(`sunset at ${fmtTime(s.sunset, HST)}`);
      else bits.push(`the sun set at ${fmtTime(s.sunset, HST)}`);
    }
    $("#live-line").textContent = line;
    $("#live-sub").textContent = bits.length ? bits.join(" · ").replace(/^./, (ch) => ch.toUpperCase()) + "." : "";
    if (!weather) $("#live-sub").textContent += " (Live weather isn't loading right now, but it's probably warm with trades.)";

    const hereTz = D.myTz();
    const diffH = (D.tzOffset(now, hereTz) - D.tzOffset(now, HST)) / 3600000;
    $("#live-here").textContent = hereTz === HST
      ? "You're on island time too. Lucky you."
      : `Where you are, it's ${fmtTime(now, hereTz)}. Home is ${Math.abs(diffH)} hour${Math.abs(diffH) === 1 ? "" : "s"} ${diffH > 0 ? "behind" : "ahead of"} you.`;

    updateRain();
    porch();
  }

  let softCloudCount = -1;
  function setSoftClouds(n) {
    n = Math.min(7, n);
    if (n === softCloudCount) return;
    softCloudCount = n;
    const box = $("#soft-clouds");
    box.innerHTML = "";
    for (let i = 0; i < n; i++) {
      const c = document.createElement("div");
      c.className = "cloud";
      const w = 90 + ((i * 53) % 110);
      c.style.cssText = `width:${w}px;top:${6 + ((i * 17) % 38)}%;left:0;animation-delay:-${(i * 37) % 100}s;opacity:${0.55 + ((i * 7) % 4) / 10}`;
      box.appendChild(c);
    }
  }

  let weatherRain = false, showerRain = false;
  const updateRain = () => skyEl.classList.toggle("raining", weatherRain || showerRain);

  // ---------------------------------------------------------------- rainbow after the rain
  const TASKS = [
    ["visit", "Stop by today"],
    ["note", "Pin a note on the board"],
    ["sit", "Sit on the lānai for a minute"],
    ["slippers", "Leave your slippers at the door"],
    ["recipe", "Make or share a recipe from home"],
    ["call", "Call (or message) someone back home"],
    ["light", "Check the light where you are now"],
  ];
  const today = () => new Date().toDateString();
  let rb = store.get("rainbow", { cleared: [], doneOn: null });
  if (rb.doneOn && rb.doneOn !== today()) rb = { cleared: [], doneOn: null }; // a new day, a new sky
  const allClear = () => rb.cleared.length >= TASKS.length;
  let tempRainbow = false;
  const updateRainbow = () => skyEl.classList.toggle("rainbow-on", allClear() || tempRainbow);

  function drawGrayClouds() {
    const box = $("#gray-clouds");
    const left = TASKS.length - rb.cleared.length;
    while (box.children.length > left) box.lastElementChild.remove();
    while (box.children.length < left) {
      const i = box.children.length;
      const c = document.createElement("div");
      c.className = "cloud";
      c.style.cssText = `width:${150 + ((i * 41) % 90)}px;height:52px;top:${4 + ((i * 11) % 34)}%;left:0;animation-delay:-${(i * 29) % 160}s`;
      box.appendChild(c);
    }
  }
  function drawProgress() {
    const done = rb.cleared.length;
    $("#rainbow-progress").innerHTML = `
      <h3>${allClear() ? "The gray passed. 🌈" : `${done} of ${TASKS.length} clouds cleared`}</h3>
      <div class="progress-clouds" aria-hidden="true">${TASKS.map((t) => `<span class="${rb.cleared.includes(t[0]) ? "cleared" : ""}">☁️</span>`).join("")}</div>
      <ul class="task-list">${TASKS.map(([id, label]) => `<li class="${rb.cleared.includes(id) ? "done" : ""}">${esc(label)}</li>`).join("")}</ul>
      <p class="fine">${allClear() ? "Look up at the sky. Tomorrow starts fresh." : "Your progress is saved in this browser."}</p>`;
  }
  function clearCloud(id) {
    if (rb.cleared.includes(id)) return;
    rb.cleared.push(id);
    if (allClear()) rb.doneOn = today();
    store.set("rainbow", rb);
    const box = $("#gray-clouds");
    const last = box.lastElementChild;
    if (last && !reduceMotion) {
      last.classList.add("clearing");
      setTimeout(drawGrayClouds, 1600);
    } else drawGrayClouds();
    drawProgress();
    updateRainbow();
    setTimeout(() => toast(allClear() ? "All clear. There's your rainbow. 🌈" : "A little cloud cleared. ☁️ → 🌤️"), 300);
  }

  // ---------------------------------------------------------------- mail from home
  const notes = store.get("notes", []);
  function drawNotes() {
    const board = $("#board");
    if (!notes.length) {
      board.innerHTML = `<p class="empty">The board's empty for now. Pin the first note.</p>`;
      return;
    }
    board.innerHTML = notes.map((n, i) => `
      <div class="note c${i % 4}" style="--tilt:${((i * 37) % 5) - 2}deg">
        <div class="prompt">${esc(n.prompt)}</div>
        <p>${esc(n.text)}</p>
        <div class="sig"><span>${n.name ? "— " + esc(n.name) + ", " : "— "}${esc(n.island)}</span>
          <button class="link" data-del="${i}" aria-label="Remove note">✕</button></div>
      </div>`).join("");
    board.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
      notes.splice(Number(b.dataset.del), 1); store.set("notes", notes); drawNotes();
    }));
  }
  const noteForm = $("#note-form");
  noteForm.onsubmit = (e) => {
    e.preventDefault();
    const text = noteForm.text.value.trim();
    if (!text) return;
    notes.unshift({ prompt: noteForm.prompt.value, text, name: noteForm.name.value.trim(), island: noteForm.island.value, ts: Date.now() });
    store.set("notes", notes);
    noteForm.text.value = "";
    drawNotes();
    clearCloud("note");
  };

  // ---------------------------------------------------------------- lānai: sit for a minute
  const WORDS = [
    "Shoes off. Sit back.",
    "Listen to the wind chime.",
    "Breathe in. Think of plumeria, wet grass, salt air.",
    "Here comes a little shower.",
    "Rain on the tin roof.",
    "It's already passing.",
    "Sun's coming back through.",
    "Look, a rainbow.",
  ];
  let sitTimer = null;
  $("#sit-btn").onclick = () => {
    if (sitTimer) return stopSit("Get up whenever you like. The chair's always here.");
    $("#lanai").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    const start = Date.now(), total = 60000;
    const btn = $("#sit-btn"), words = $("#sit-words"), fill = $("#sit-fill"), time = $("#sit-time");
    btn.textContent = "Get up";
    const step = () => {
      const t = Date.now() - start;
      const left = Math.max(0, total - t);
      time.textContent = `0:${String(Math.ceil(left / 1000)).padStart(2, "0")}`.replace("0:60", "1:00");
      fill.style.strokeDashoffset = String(327 * (1 - t / total));
      const w = WORDS[Math.min(WORDS.length - 1, Math.floor(t / 7500))];
      if (words.textContent !== w) words.textContent = w;
      showerRain = t > 20000 && t < 40000; updateRain();
      tempRainbow = t > 44000; updateRainbow();
      if (left === 0) {
        stopSit("That's a minute. The rain passed, like it always does. 🌈");
        clearCloud("sit");
      }
    };
    step();
    sitTimer = setInterval(step, 250);
  };
  function stopSit(msg) {
    clearInterval(sitTimer); sitTimer = null;
    showerRain = false; updateRain();
    setTimeout(() => { tempRainbow = false; updateRainbow(); }, 15000);
    $("#sit-btn").textContent = "Sit again";
    $("#sit-words").textContent = msg;
    $("#sit-time").textContent = "1:00";
    $("#sit-fill").style.strokeDashoffset = "327";
  }

  // ---------------------------------------------------------------- porch light & slippers
  function porch() {
    const h = new Date().getHours();
    const dark = h >= 17 || h < 7;
    $("#porch-light").classList.toggle("bright", dark);
    $("#porch-text").textContent = dark
      ? "It's dark where you are. The porch light's on back home. Someone's expecting you."
      : "The porch light stays on for you. Someone's expecting you.";
  }
  const SLIPPER_COLORS = ["#3a7bd5", "#2b2b2b", "#e2574c", "#f2b33d", "#3c9a6b", "#f28cb1", "#6a5acd", "#ffffff"];
  const slippers = store.get("slippers", ["#2b2b2b", "#3a7bd5", "#e2574c"]);
  function drawSlippers() {
    $("#slippers").innerHTML = slippers.slice(-24).map((c, i) =>
      `<span class="slipper-pair" style="--r:${((i * 47) % 30) - 15}deg"><span class="slipper" style="--c:${c}"></span><span class="slipper" style="--c:${c}"></span></span>`).join("");
    const mine = slippers.length - 3;
    $("#slipper-count").textContent = mine > 0
      ? `${slippers.length} pairs by the door. ${mine === 1 ? "One's" : mine + " are"} yours.`
      : "Three pairs by the door already. The family's home.";
  }
  $("#slipper-btn").onclick = () => {
    slippers.push(SLIPPER_COLORS[Math.floor(Math.random() * SLIPPER_COLORS.length)]);
    store.set("slippers", slippers);
    drawSlippers();
    toast("Slippers off, come inside. 🩴");
    clearCloud("slippers");
  };

  // ---------------------------------------------------------------- talk story
  const talk = $("#talk-story");
  const talkTools = document.createElement("div");
  talk.appendChild(talkTools);
  D.mount(D.renderTimezones, talkTools);
  const called = document.createElement("div");
  called.className = "row";
  called.style.cssText = "margin-top:16px;justify-content:space-between;align-items:center";
  called.innerHTML = `<span class="small muted">Even a two-minute call or a voice memo counts.</span><button class="btn">I reached out today 📞</button>`;
  $("button", called).onclick = () => { toast("Good. They needed that as much as you did."); clearCloud("call"); };
  talk.appendChild(called);

  // ---------------------------------------------------------------- kitchen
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
      note: "Lūʻau food you can make on a weeknight. It's even better the next day.",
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
      note: "The chewy edges are the best part. Everybody knows.",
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
      note: "Two scoops rice, one scoop mac. That's the plate.",
    },
  ];
  const myRecipes = store.get("recipes", []);
  let currentRecipe = "musubi";
  const allRecipes = () => [...RECIPES, ...myRecipes.map((r, i) => ({ ...r, id: "mine-" + i, mine: i }))];

  function drawKitchen() {
    const list = allRecipes();
    if (!list.some((r) => r.id === currentRecipe)) currentRecipe = list[0].id;
    $("#recipe-tabs").innerHTML = list.map((r) =>
      `<button role="tab" aria-selected="${r.id === currentRecipe}" data-id="${esc(r.id)}">${esc(r.title)}</button>`).join("");
    $("#recipe-tabs").querySelectorAll("button").forEach((b) => (b.onclick = () => { currentRecipe = b.dataset.id; drawKitchen(); }));
    const r = list.find((x) => x.id === currentRecipe);
    $("#recipe-card").innerHTML = `
      <h3>${esc(r.title)}</h3>
      <div class="meta">${esc(r.meta || "")}</div>
      <div class="cols">
        <div><strong>You need</strong><ul>${r.ingredients.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
        <div><strong>Make it</strong><ol>${r.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>
      </div>
      ${r.note ? `<p class="note-line">${esc(r.note)}</p>` : ""}
      <div class="row" style="margin-top:16px;justify-content:space-between">
        <button class="btn" data-act="made">I made this 🍚</button>
        ${r.mine !== undefined ? `<button class="link" data-act="del">Remove from my box</button>` : ""}
      </div>`;
    $("[data-act=made]", $("#recipe-card")).onclick = () => { toast("Ono! Save me a plate."); clearCloud("recipe"); };
    const del = $("[data-act=del]", $("#recipe-card"));
    if (del) del.onclick = () => { myRecipes.splice(r.mine, 1); store.set("recipes", myRecipes); drawKitchen(); };
  }
  const recipeForm = $("#recipe-form");
  recipeForm.onsubmit = (e) => {
    e.preventDefault();
    const lines = (v) => v.split("\n").map((x) => x.trim()).filter(Boolean);
    const from = recipeForm.from.value.trim();
    myRecipes.push({
      title: recipeForm.title.value.trim(),
      meta: from ? `From ${from}` : "From home",
      ingredients: lines(recipeForm.ingredients.value),
      steps: lines(recipeForm.steps.value),
    });
    store.set("recipes", myRecipes);
    currentRecipe = "mine-" + (myRecipes.length - 1);
    recipeForm.reset();
    drawKitchen();
    $("#recipe-card").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    clearCloud("recipe");
  };
  $("#more-recipes").href = search("Hawaii local style recipes");

  // ---------------------------------------------------------------- mauka: winter tools
  const TOOLS = [
    ["daylight", "☀️ Daylight here", D.renderDaylight],
    ["countdown", "⏳ Brighter days", D.renderCountdown],
    ["outside", "🚶 Walk in the light", D.renderOutside],
    ["community", "🧣 Find your people", D.renderCommunity],
  ];
  let currentTool = "daylight";
  let unmountTool = () => {};
  function drawTools() {
    $("#tool-tabs").innerHTML = TOOLS.map(([id, label]) =>
      `<button role="tab" aria-selected="${id === currentTool}" data-id="${id}">${label}</button>`).join("");
    $("#tool-tabs").querySelectorAll("button").forEach((b) => (b.onclick = () => {
      currentTool = b.dataset.id; drawTools(); clearCloud("light");
    }));
    unmountTool();
    const panel = $("#tool-panel");
    unmountTool = D.mount(TOOLS.find((t) => t[0] === currentTool)[2], panel);
    panel.addEventListener("submit", () => clearCloud("light"), { once: true });
  }

  // ---------------------------------------------------------------- nav highlight
  const links = [...document.querySelectorAll(".louvers nav a")];
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  ["makai", "mail", "lanai", "kitchen", "mauka"].forEach((id) => io.observe(document.getElementById(id)));

  // ---------------------------------------------------------------- footer name
  const first = ["Keala", "Makana", "Leilani", "Kainoa", "Noelani", "Kekoa", "Mālia", "Ikaika", "Ava", "Liam", "Maya", "Noah", "Iris", "Kai"];
  const last = ["Kahale", "Nakamura", "Santos", "Kealoha", "Fujimoto", "Agbayani", "Akana", "Silva", "Chang", "Medeiros", "Kim", "Rivera"];
  const pick = (l) => l[Math.floor(Math.random() * l.length)];
  $("#random-name").textContent = `${pick(first)} ${pick(last)}`;

  // ---------------------------------------------------------------- start
  drawGrayClouds();
  drawProgress();
  updateRainbow();
  drawNotes();
  drawSlippers();
  drawKitchen();
  drawTools();
  paint();
  refreshWeather();
  setInterval(paint, 30000);
  setInterval(refreshWeather, 10 * MIN);
  setTimeout(() => clearCloud("visit"), 1500);
})();
