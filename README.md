# Daybreak

A simple website for anyone who is homesick through the winter: tools to follow the light where you live,
stay close to family back home, and find community nearby.

The top menu groups the pages into dropdowns (Daylight, Stay connected). Pages:

- **Opening slide** (`#/`): a presentation slide in the site's style: the problem, how I found it and what "fixed" looks like, with two cards. **The solution** opens the live site (`#/home`); **Takeaways** (`#/takeaways`) covers what I learned and what was hardest. The presenter name, course and all slide text live at the top of the slides section in `js/site.js` (`PRESENTER`, `COURSE`, `renderOpening`, `renderTakeaways`).
- **Home** (`#/home`): the current time and live weather in the city you're from, and private notes about the things you miss.
- **Daylight**: today's sunrise, sunset and total daylight where you live, and whether days are getting longer, with the week ahead in a drop-down.
- **Brighter days**: your own countdowns to events you're looking forward to on a full-width green calendar with handwritten event names, icon stickers and a daylight bar on each day, then countdowns to the solstice and to the day daylight reaches a goal number of hours.
- **Go outside**: the best time for a walk in daylight, fitted around your busy hours, and a daylight planner with sliders for when and how long each outdoor activity is, against a daily goal.
- **Call home**: compare your time with family so you know when to call.
- **Food & home**: a family cookbook: flip through your recipes as an open book with ribbon bookmarks, and write new ones on a blank lined page.
- **Music & photos**: paste a Spotify link (playlist, album, song or podcast) to get a player, and keep a polaroid wall of favorite photos with captions. Photos are resized and stored on your device in IndexedDB, never uploaded.
- **Community**: find new communities near you: a map card (a Google Maps embed) that shows coffee shops, libraries, community centers, parks, bookstores, game cafes, markets or gyms near your city, then search links for winter events, outdoor groups, classes and newcomer groups, grouped by theme.
- **Support**: when to talk to a doctor or counselor, plus crisis lines such as 988.

Open `index.html` in a browser. The site needs no build step or server.
Live weather and city search use the free Open-Meteo APIs. Sun times are calculated in the browser.
Notes, recipes and settings are saved in your browser's `localStorage`, so only you can see them.

The playful scrapbook theme is built on four colors: peach-yellow `#f7dcad`, watermelon red `#b83e4b`, mustard green `#736428` and morning blue `#93a29d`, with tomato `#d4441a`, lavender `#bcb0f2` and forest green `#2e3b24` for headlines, pills and the calendar.
Fonts are Bowlby One (headlines), Caveat (handwriting) and Manrope (text), stored in `fonts/` under the SIL Open Font License (`fonts/OFL.txt`), so the site makes no font requests to other servers.
Icons are from [Lucide](https://lucide.dev) (ISC license), stored in `js/icons.js`.
