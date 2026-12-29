# Tiny Farm

A cosy idle farming game for phone and desktop browsers. On a wide screen the field fills the page, with the seeds on its left and the animals, pond, village, shop or barn open beside it.

**Play:** https://zach-shirley.github.io/tiny-farm/

Plant, water and harvest crops on a small plot that grows. Crops grow in real time and keep growing while you're away. Sell your harvest, hire helpers to tend whole rows, raise chickens, ducks, cows, goats, sheep, bees, alpacas and pigs, fill orders from the village board, and work through village projects up to the Harvest Festival.

- 18 crops, each thriving in particular seasons. Seasons turn every 12 minutes of farm time.
- Pond (from level 5): cast a line and reel in when the float dips (30 bites a season), or set up to six crab pots that catch while you're away. Seven fish by season, a rare golden koi, and three fish dishes.
- Orchard (from level 9): plant apple, cherry, pear, peach and plum trees once; they grow up, fruit in their seasons and hold fruit while you're away. Fruit goes into cider, cherry tart and peach cobbler.
- Weather: spring and autumn showers water the field; sunny summers, frosty winters. Crops show five growth stages, and growing plants sway.
- Wet soil grows crops twice as fast. Drag across the field to plant, water or harvest many patches at once.
- 8 helpers (one per row) who pick, replant and water, and sell their picks if you let them.
- 8 animals, most of which eat feed: chickens, ducks (they rest in winter), cows, goats, sheep, beehives, alpacas and pigs. Duck eggs, goat milk and alpaca fleece go into custard, goat cheese and alpaca scarves. The Old Mill turns wheat and corn into feed, keeping a batch back for any stove set to repeat.
- A kitchen with 8 recipes (bread to truffle pie) that cook in real time, offline too, and repeat while ingredients last. Up to 4 stoves.
- A village board of orders (unfilled ones leave after 40 minutes so the board never stalls), and 6 village projects that make up the long arc.
- Greenhouses (up to 2 rows from the top): crops under glass grow as if in season all year.
- After the Harvest Festival, a County Fair every season: enter its showcase item (always something your farm can produce) for bronze, silver and gold ribbons, each worth +2% on every sale.
- Generations (after the Festival): pass the farm on to start fresh, on the first day of spring, with heirloom seeds, permanent bonuses to prices, XP and growth. The more you earn in a generation, the more seeds (square root). The first 10 seeds count in full, later ones a little less, so generations level off instead of racing to zero. In the sim (passing on 30 min after each Festival), an active player hosts the Festival in about 4h15, then 2h40–3h10, 1h55–2h20, and levels off near 1h05–1h15 by generations 6–7; a mixed player goes from 6h20–8h05 to 5h35–5h50 and levels off at 3h20–4h05.
- Heirloom crops and the family record: Painted Bean (3 seeds), Rainbow Chard (12) and Golden Squash (25) unlock with heirloom seeds and sell for more than their neighbours. The Village keeps each generation's Festival time, marks the family best, and the Festival toast says how much faster or slower you were than the generation before.
- 12 decorations for the farm yard (scarecrow to hot-air balloon). Decor adds charm: +0.1% on every sale per charm point, and visitors come sooner.
- Visitors at the farm gate (from level 3): some want a few goods (only crops in season, or ones already in your barn) and pay well, some just look around and tip. Each one you look after sends a postcard from their town; 12 towns, and the further ones only come once the farm is charming enough. Visitors wait three times as long while you're away, and the welcome-back note says who came and who left. Eight postcards from one town make it a friend town, which sends a gift every season (offline too).
- 59 achievements, offline progress (2 hours at first, up to 12), autosave.

## Tech

No build step and no dependencies: plain ES modules served as static files.

- `js/sim.js`: the game rules, with no DOM. The page and the simulated player both use it.
- `js/data.js`: crops, animals, upgrades, projects and achievements.
- `js/art.js`: procedural hand-drawn SVG art. `js/audio.js`: synthesized sound effects.
- `js/ui.js`: the page.
- Relative paths everywhere, so it also runs under `/play/tiny-farm/`. Storage keys start with `tiny-farm:`. The service worker only clears caches named `tiny-farm-*`.

## Checks

- `node scripts/sim-player.mjs <mixed|active|casual> [hours]` plays the real rules with a simulated player and prints when milestones land.
- `node scripts/save-compat.mjs` loads a real v1 save (`scripts/fixtures/v1-save.json`) with the current rules and plays on.
- `node scripts/fmt-check.mjs` checks big-number formatting.
- `node scripts/fair-check.mjs` checks that every fair showcase, dish order and visitor wish is producible, across 300 random farms.
- `node scripts/smoke.cjs <folder with node_modules/playwright>` plays the page in headless, muted Chromium at 375x812 touch and at desktop size.

All rights reserved; source is public to read.
