# Wayfare

A flight search and booking demo with boarding passes. Plain HTML, CSS and JavaScript: no build step, no dependencies.

## Run

Open `index.html` in a browser, or enable GitHub Pages (Settings, Pages, branch `main`, folder `/ (root)`).

## Features

- 14 airports with autocomplete, swap button, one way or return, 1 to 6 travellers
- Flights generated from real distances, so prices and durations make sense and stay the same for the same route and date
- Sort by cheapest, fastest or earliest
- Saver and Flex fares with a live total
- Boarding pass with barcode, printable
- "My trips" list saved in `localStorage`, with cancel
- Keyboard friendly, responsive, respects reduced motion

## New in v2

- Flexible dates: a strip with the cheapest price for the 3 days before and after, one click to switch
- Filters: direct flights only and a max price slider
- Seat map: choose a seat per traveller, taken seats are shown, seats appear on the boarding pass
- Currency switcher (EUR, USD, GBP) and light/dark theme, both remembered
- Fixed font sizing on inputs and buttons

## New in v3

- 43 cities in 42 countries across 5 continents, with a continent filter
- Original artwork for every city, generated as SVG in `js/scenes.js` (skylines, domes, coasts, mountains, dunes), so there are no image files to host
- Destination banner on results, in the booking window and on the boarding pass
- Rotating hero postcard
- `serve.py`: run the site locally with Python (`python serve.py`)

## New in v4

- Real photos of every city (a famous landmark of each), loaded from Wikipedia and Wikimedia Commons in the browser and cached in `localStorage`
- If a photo cannot load (offline, blocked), the generated artwork from v3 is shown instead
- Photo credit line in the footer

## New in v5

- The cartoon artwork is gone: every card, banner and boarding pass shows a real photo
- Photo order: your own `images/CODE.jpg` (for example `images/CDG.jpg`), then Wikipedia, then a Wikimedia Commons search
- Logos, maps and diagrams are filtered out; only JPEG photos are used

## Structure

```
index.html
css/style.css
js/data.js   cities, countries and airlines
js/scenes.js procedural SVG artwork (placeholder and fallback)
js/photos.js real city photos from Wikipedia
serve.py     local dev server (Python)
js/app.js    search, results, booking, passes
```

## Notes

All flights and payments are simulated. A return trip is priced as two legs of the same fare.
