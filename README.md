# Daybreak

A small website for people who are homesick through the winter, styled like a web browser where each page is its own tab.

Pages:

- **Daylight Tracker**: shows today's sunrise, sunset, and total daylight for a city, and whether days are getting longer or shorter.
- **Brighter Days**: counts down to the solstice and to the day daylight reaches a goal number of hours.
- **Go Outside**: suggests a time for a walk in natural light that fits around your busy hours.
- **Time Zone Buddy**: compares your time with family and friends so you know when to call.
- **Bring Home With You**: ideas for familiar foods, music, and routines, plus a personal list.
- **Winter Community**: search links for winter activities and for communities from where you grew up.
- **Support & Crisis**: when to talk to a doctor or counselor, and crisis lines such as 988.

Open `index.html` in a browser. The site needs no build step or server.
Sun times are calculated in the browser. City search uses the Open-Meteo geocoding API, and a list of built-in cities works offline.
Your settings are saved in your browser's `localStorage`.
