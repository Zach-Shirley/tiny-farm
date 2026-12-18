// Tiny Farm content tables. Pure data, shared by the game and the simulated player.

export const GAME_ID = 'tiny-farm';
export const SEASON_LEN = 12 * 60;           // game seconds per season
export const SEASONS = [
  { id: 'spring', name: 'Spring', icon: '🌸' },
  { id: 'summer', name: 'Summer', icon: '☀️' },
  { id: 'autumn', name: 'Autumn', icon: '🍂' },
  { id: 'winter', name: 'Winter', icon: '❄️' },
];
export const MAX_ROWS = 8;
export const MAX_COLS = 6;
export const START_ROWS = 2;
export const START_COLS = 3;
export const WATER_MULT = 2;                 // growth multiplier while soil is moist
export const BASE_MOIST = 90;                // seconds a watering lasts
export const THRIVE_GROW = 1.25, THRIVE_PRICE = 1.2, OFF_GROW = 0.6;

// shape: root | leafy | bush | stalk | flower | vine | magic
// heir: heirloom crops, which also need that many heirloom seeds (generations 2+)
// seasons: indexes of seasons the crop thrives in (empty = neutral all year)
export const CROPS = [
  { id: 'turnip',     name: 'Turnip',      shape: 'root',   leaf: '#6fa84a', fruit: '#f1e7f0', fruit2: '#a85a9c', grow: 30,   seed: 2,     sell: 5,      xp: 1,  lvl: 1,  seasons: [0, 2] },
  { id: 'lettuce',    name: 'Lettuce',     shape: 'leafy',  leaf: '#8cc65a', fruit: '#b4dd79', grow: 45,   seed: 4,     sell: 10,     xp: 1,  lvl: 1,  seasons: [0] },
  { id: 'carrot',     name: 'Carrot',      shape: 'root',   leaf: '#5c9c3e', fruit: '#ef8a2f', fruit2: '#d06a1a', grow: 75, seed: 8, sell: 19, xp: 2,  lvl: 2,  seasons: [0, 2] },
  { id: 'bean',       name: 'Painted Bean', shape: 'bush',  leaf: '#4f9446', fruit: '#c0504a', fruit2: '#f3e6c8', grow: 90, seed: 9, sell: 27, xp: 2, lvl: 2, heir: 3, seasons: [1, 2] },
  { id: 'wheat',      name: 'Wheat',       shape: 'stalk',  leaf: '#9cbf5a', fruit: '#e7c25a', grow: 60,   seed: 6,     sell: 14,     xp: 2,  lvl: 3,  seasons: [1, 2] },
  { id: 'potato',     name: 'Potato',      shape: 'root',   leaf: '#4f8f3a', fruit: '#c89a5c', fruit2: '#9c7040', grow: 120, seed: 14, sell: 34, xp: 3, lvl: 3, seasons: [0] },
  { id: 'strawberry', name: 'Strawberry',  shape: 'bush',   leaf: '#4e9a45', fruit: '#e2434b', grow: 150,  seed: 28,    sell: 66,     xp: 4,  lvl: 4,  seasons: [0, 1] },
  { id: 'tomato',     name: 'Tomato',      shape: 'bush',   leaf: '#3f8a3a', fruit: '#e5533a', grow: 180,  seed: 25,    sell: 62,     xp: 4,  lvl: 5,  seasons: [1] },
  { id: 'chard',      name: 'Rainbow Chard', shape: 'leafy', leaf: '#3f8a4e', fruit: '#e0457a', grow: 150, seed: 30, sell: 78, xp: 4, lvl: 5, heir: 12, seasons: [2, 3] },
  { id: 'corn',       name: 'Corn',        shape: 'stalk',  leaf: '#5ea640', fruit: '#f3cf3f', grow: 240,  seed: 40,    sell: 98,     xp: 5,  lvl: 6,  seasons: [1] },
  { id: 'kale',       name: 'Kale',        shape: 'leafy',  leaf: '#3f7a54', fruit: '#4f8f68', grow: 200,  seed: 34,    sell: 84,     xp: 5,  lvl: 7,  seasons: [3, 2] },
  { id: 'sunflower',  name: 'Sunflower',   shape: 'flower', leaf: '#5a9a3c', fruit: '#f6c32c', fruit2: '#6b4423', grow: 300, seed: 60, sell: 148, xp: 6, lvl: 8, seasons: [1] },
  { id: 'cabbage',    name: 'Cabbage',     shape: 'leafy',  leaf: '#6fa86a', fruit: '#a9d39a', grow: 360,  seed: 80,    sell: 200,    xp: 7,  lvl: 9,  seasons: [3, 0] },
  { id: 'squash',     name: 'Golden Squash', shape: 'vine', leaf: '#5d9a3e', fruit: '#f0b62a', grow: 360, seed: 90, sell: 250, xp: 7, lvl: 9, heir: 25, seasons: [2, 3] },
  { id: 'pumpkin',    name: 'Pumpkin',     shape: 'vine',   leaf: '#5b9a3e', fruit: '#ee8a2a', grow: 480,  seed: 110,   sell: 285,    xp: 9,  lvl: 10, seasons: [2] },
  { id: 'garlic',     name: 'Garlic',      shape: 'root',   leaf: '#7aa860', fruit: '#f4efe0', fruit2: '#c9b9a0', grow: 540, seed: 150, sell: 380, xp: 10, lvl: 11, seasons: [3, 2] },
  { id: 'blueberry',  name: 'Blueberry',   shape: 'bush',   leaf: '#3c7d4f', fruit: '#4a5fc0', grow: 420,  seed: 140,   sell: 345,    xp: 9,  lvl: 12, seasons: [1] },
  { id: 'beet',       name: 'Beet',        shape: 'root',   leaf: '#5d8f3f', fruit: '#a3244a', fruit2: '#7a1636', grow: 600, seed: 240, sell: 600, xp: 12, lvl: 13, seasons: [2, 3] },
  { id: 'melon',      name: 'Melon',       shape: 'vine',   leaf: '#4f9a42', fruit: '#8cc66a', grow: 720,  seed: 320,   sell: 800,    xp: 14, lvl: 14, seasons: [1] },
  { id: 'saffron',    name: 'Saffron',     shape: 'flower', leaf: '#6c9e4a', fruit: '#9b6fd0', fruit2: '#e3462f', grow: 840, seed: 600, sell: 1480, xp: 18, lvl: 16, seasons: [2] },
  { id: 'moonbean',   name: 'Moonbean',    shape: 'magic',  leaf: '#4c8a7a', fruit: '#c9d8ff', grow: 1200, seed: 1400,  sell: 3400,   xp: 26, lvl: 18, seasons: [] },
];

// Animals: product every `every` seconds per animal, uses `feed` from the feed bin.
export const ANIMALS = [
  { id: 'chicken', name: 'Chicken', home: 'Coop',      product: 'egg',     every: 60,  feed: 1, cost: 120,   costGrow: 1.35, lvl: 4,  baseCap: 3 },
  { id: 'duck',    name: 'Duck',    home: 'Duck House', product: 'duckegg', every: 120, feed: 1, cost: 600,   costGrow: 1.3, lvl: 6,  baseCap: 3, seasons: [0, 1, 2] },
  { id: 'cow',     name: 'Cow',     home: 'Barn',      product: 'milk',    every: 180, feed: 2, cost: 900,   costGrow: 1.4,  lvl: 7,  baseCap: 2 },
  { id: 'goat',    name: 'Goat',    home: 'Goat Shed', product: 'goatmilk', every: 240, feed: 2, cost: 2200, costGrow: 1.33,  lvl: 9,  baseCap: 2 },
  { id: 'sheep',   name: 'Sheep',   home: 'Pasture',   product: 'wool',    every: 300, feed: 2, cost: 3500,  costGrow: 1.4,  lvl: 11, baseCap: 2 },
  { id: 'bee',     name: 'Beehive', home: 'Apiary',    product: 'honey',   every: 400, feed: 0, cost: 8000,  costGrow: 1.45, lvl: 13, baseCap: 2 },
  { id: 'alpaca',  name: 'Alpaca',  home: 'Paddock',   product: 'fleece',  every: 720, feed: 3, cost: 14000, costGrow: 1.38, lvl: 15, baseCap: 2 },
  { id: 'pig',     name: 'Pig',     home: 'Pigpen',    product: 'truffle', every: 600, feed: 3, cost: 22000, costGrow: 1.5,  lvl: 17, baseCap: 2 },
];
export const PRODUCTS = {
  egg:     { name: 'Egg',     sell: 16,   xp: 1 },
  milk:    { name: 'Milk',    sell: 75,   xp: 3 },
  wool:    { name: 'Wool',    sell: 170,  xp: 5 },
  honey:   { name: 'Honey',   sell: 280,  xp: 6 },
  truffle: { name: 'Truffle', sell: 950,  xp: 14 },
  duckegg: { name: 'Duck Egg',  sell: 48,   xp: 2 },
  goatmilk:{ name: 'Goat Milk', sell: 160,  xp: 4 },
  fleece:  { name: 'Alpaca Fleece', sell: 1100, xp: 13 },
  custard: { name: 'Custard',     sell: 380,  xp: 8 },
  goatcheese: { name: 'Goat Cheese', sell: 720, xp: 11 },
  scarf:   { name: 'Alpaca Scarf', sell: 2300, xp: 26 },
  // kitchen dishes
  bread:   { name: 'Bread',        sell: 75,   xp: 3 },
  jam:     { name: 'Jam',          sell: 400,  xp: 8 },
  cheese:  { name: 'Cheese',       sell: 340,  xp: 8 },
  soup:    { name: 'Pumpkin Soup', sell: 1050, xp: 16 },
  sweater: { name: 'Sweater',      sell: 780,  xp: 14 },
  cake:    { name: 'Honey Cake',   sell: 1100, xp: 18 },
  sorbet:  { name: 'Melon Sorbet', sell: 2500, xp: 28 },
  pie:     { name: 'Truffle Pie',  sell: 3500, xp: 36 },
  // orchard fruit and fruit dishes
  apple:   { name: 'Apple',   sell: 110,  xp: 2 },
  cherry:  { name: 'Cherry',  sell: 210,  xp: 3 },
  pear:    { name: 'Pear',    sell: 360,  xp: 5 },
  peach:   { name: 'Peach',   sell: 650,  xp: 8 },
  plum:    { name: 'Plum',    sell: 1100, xp: 12 },
  cider:   { name: 'Apple Cider',    sell: 620,  xp: 10 },
  tart:    { name: 'Cherry Tart',    sell: 1050, xp: 16 },
  cobbler: { name: 'Peach Cobbler',  sell: 2500, xp: 30 },
  // pond fish and fish dishes
  perch:   { name: 'Perch',      sell: 22,   xp: 1 },
  trout:   { name: 'Trout',      sell: 45,   xp: 2 },
  carp:    { name: 'Carp',       sell: 80,   xp: 2 },
  catfish: { name: 'Catfish',    sell: 160,  xp: 3 },
  pike:    { name: 'Pike',       sell: 300,  xp: 4 },
  salmon:  { name: 'Salmon',     sell: 600,  xp: 6 },
  eel:     { name: 'Eel',        sell: 1000, xp: 8 },
  koi:     { name: 'Golden Koi', sell: 3000, xp: 15 },
  stew:    { name: 'Fish Stew',  sell: 200,  xp: 5 },
  fishpie: { name: 'Fish Pie',   sell: 420,  xp: 9 },
  grilled: { name: 'Grilled Salmon', sell: 2000, xp: 24 },
};
// Kitchen recipes: ingredients are used when cooking starts; the dish goes to the barn when done.
export const KITCHEN_LVL = 8;
export const RECIPES = [
  { id: 'bread',   lvl: 8,  time: 120, items: { wheat: 3 } },
  { id: 'jam',     lvl: 9,  time: 180, items: { strawberry: 4 } },
  { id: 'cheese',  lvl: 10, time: 240, items: { milk: 3 } },
  { id: 'soup',    lvl: 12, time: 300, items: { pumpkin: 2, milk: 2 } },
  { id: 'sweater', lvl: 13, time: 360, items: { wool: 3 } },
  { id: 'cake',    lvl: 15, time: 420, items: { honey: 2, egg: 2, wheat: 3 } },
  { id: 'sorbet',  lvl: 16, time: 360, items: { melon: 2, honey: 1 } },
  { id: 'pie',     lvl: 19, time: 600, items: { truffle: 1, garlic: 3, wheat: 2 } },
  { id: 'cider',   lvl: 10, time: 240, items: { apple: 4 } },
  { id: 'tart',    lvl: 12, time: 360, items: { cherry: 3, wheat: 2, egg: 2 } },
  { id: 'cobbler', lvl: 17, time: 480, items: { peach: 2, honey: 1, wheat: 2 } },
  { id: 'stew',    lvl: 8,  time: 150, items: { perch: 3, potato: 2 } },
  { id: 'fishpie', lvl: 11, time: 300, items: { trout: 2, potato: 2, milk: 1 } },
  { id: 'custard', lvl: 10, time: 240, items: { duckegg: 3, milk: 1 } },
  { id: 'goatcheese', lvl: 11, time: 300, items: { goatmilk: 3 } },
  { id: 'scarf',   lvl: 18, time: 420, items: { fleece: 1, wool: 2 } },
  { id: 'grilled', lvl: 16, time: 300, items: { salmon: 1, garlic: 2 } },
];
export const STORE_PER_ANIMAL = 6;   // products an animal can hold before it stops producing
export const FEED_PRICE = 3;
export const FEED_FROM = { wheat: 3, corn: 6 };   // the mill turns crops into feed

// Upgrades bought in the shop. cost(level) = base * grow^level.
// Orchard: fruit trees are planted once. A sapling grows up over a while (any season), then fruits in its seasons
// and holds the fruit until you pick it, up to TREE_HOLD pickings' worth.
export const ORCHARD_LVL = 9;
export const TREE_PLOTS = 6;
export const PLOT_COST = [0, 3000, 15000, 60000, 240000, 900000];   // cost to open plot i (the first is free)
export const PLOT_LVL  = [9, 10, 12, 14, 17, 20];
export const TREE_HOLD = 3;
export const TREES = [
  { id: 'apple',  name: 'Apple',  lvl: 9,  cost: 1500,   grow: 600,  every: 150, yield: 3, seasons: [1, 2], fruit: '#e0473f' },
  { id: 'cherry', name: 'Cherry', lvl: 11, cost: 6000,   grow: 900,  every: 200, yield: 3, seasons: [0, 1], fruit: '#b3203a' },
  { id: 'pear',   name: 'Pear',   lvl: 13, cost: 20000,  grow: 1200, every: 240, yield: 3, seasons: [1, 2], fruit: '#c8d24a' },
  { id: 'peach',  name: 'Peach',  lvl: 16, cost: 70000,  grow: 1500, every: 300, yield: 3, seasons: [1],    fruit: '#f4a261' },
  { id: 'plum',   name: 'Plum',   lvl: 19, cost: 220000, grow: 1800, every: 360, yield: 3, seasons: [2, 0], fruit: '#6b3fa0' },
];

// Pond: cast a line and reel in when the float dips (a hands-on extra), or set crab pots that catch slowly while you're away.
// What bites depends on your level and the season; a golden koi is a rare treat.
export const FISH_LVL = 5;
export const FISH = [
  { id: 'perch',   lvl: 5,  w: 5,   seasons: [0, 1, 2, 3], col: '#9bb35a' },
  { id: 'trout',   lvl: 5,  w: 3,   seasons: [0, 2],       col: '#b98a6a' },
  { id: 'carp',    lvl: 7,  w: 3,   seasons: [1],          col: '#c9a040' },
  { id: 'catfish', lvl: 10, w: 2,   seasons: [1, 2],       col: '#7a6a5a' },
  { id: 'pike',    lvl: 12, w: 2.5, seasons: [3],          col: '#6f8f5a' },
  { id: 'salmon',  lvl: 15, w: 1.5, seasons: [2],          col: '#e8836a' },
  { id: 'eel',     lvl: 18, w: 1,   seasons: [3, 0],       col: '#4f5f6a' },
];
export const KOI_CHANCE = 0.005;                // per rod catch
export const ROD_CAP = 30;                      // rod bites per season before the fish get shy
export const BITE_MIN = 3, BITE_MAX = 8;       // seconds before a bite (real time, rod only)
export const BITE_WINDOW = 1.1;                  // seconds you have to reel in
export const POTS = 6, POT_COST = [600, 2500, 9000, 30000, 100000, 300000], POT_LVL = [6, 7, 9, 11, 13, 15];
export const POT_EVERY = 120, POT_HOLD = 4;      // each pot catches a fish every 2 minutes and holds up to 4

export const UPGRADES = [
  { id: 'basket',     name: 'Wicker Basket',    desc: 'Adds a "Harvest all" button.',               base: 90,   grow: 1,   max: 1,  lvl: 1 },
  { id: 'can',        name: 'Big Watering Can', desc: 'Adds a "Water all" button.',                 base: 220,  grow: 1,   max: 1,  lvl: 2 },
  { id: 'sprinkler',  name: 'Soaker Hoses',     desc: 'Watering lasts 60s longer per level.',       base: 80,   grow: 2.1, max: 10, lvl: 2 },
  { id: 'fertilizer', name: 'Compost Heap',     desc: 'Crops grow 10% faster per level.',           base: 160,  grow: 2.3, max: 10, lvl: 3 },
  { id: 'market',     name: 'Market Sign',      desc: 'Everything sells for 8% more per level.',    base: 300,  grow: 2.35, max: 10, lvl: 4 },
  { id: 'farmhouse',  name: 'Cosy Farmhouse',   desc: 'Offline progress lasts 1 hour longer per level (starts at 2h).', base: 250, grow: 2.2, max: 10, lvl: 3 },
  { id: 'coop',       name: 'Bigger Homes',     desc: 'Every animal home holds 2 more animals.',    base: 600,  grow: 2.6, max: 6,  lvl: 5 },
  { id: 'feedbin',    name: 'Feed Bin',         desc: 'Holds 40 more feed per level (starts at 40).', base: 150, grow: 2,  max: 10, lvl: 4 },
  { id: 'stove',      name: 'Kitchen Stove',    desc: 'One more dish cooking at once (starts with 1).', base: 2500, grow: 4, max: 3, lvl: 8 },
  { id: 'greenhouse', name: 'Greenhouse',       desc: 'Glass over one more row, from the top. Crops under glass grow as if in season all year.', base: 40000, grow: 9, max: 2, lvl: 10 },
  { id: 'seedbag',    name: 'Seed Club',        desc: 'Seeds cost 6% less per level.',               base: 500,  grow: 2.4, max: 8,  lvl: 6 },
];

export const ROW_COST = [0, 0, 120, 700, 3200, 14000, 55000, 200000];     // cost to unlock row index i
export const ROW_LVL  = [1, 1, 2, 4, 7, 10, 13, 16];
export const COL_COST = [0, 0, 0, 260, 2600, 26000];                         // cost to unlock column index i
export const COL_LVL  = [1, 1, 1, 3, 6, 11];

export const HELPER_NAMES = ['Pip', 'Mabel', 'Otis', 'Juniper', 'Rowan', 'Hazel', 'Fern', 'Bram'];
export const HELPER_COST = (n) => Math.round(250 * Math.pow(2.6, n));       // n = helpers already hired
export const HELPER_LVL_COST = (lvl) => Math.round(200 * Math.pow(2.5, lvl)); // cost to go from lvl to lvl+1
export const HELPER_MAX = 8;
export const HELPER_INTERVAL = (lvl) => Math.max(0.75, 6 * Math.pow(0.75, lvl - 1));  // seconds per action
export const HELPER_UNLOCK_LVL = 3;

// Village projects: the long arc. Each needs coins, goods and goodwill (hearts from orders).
export const PROJECTS = [
  { id: 'bridge',   name: 'Mend the Footbridge', lvl: 4,  coins: 400,    hearts: 4,   items: { carrot: 10, wheat: 8 },                    reward: 'A 4th order slot on the board, and bigger orders.' },
  { id: 'mill',     name: 'Raise the Old Mill',   lvl: 7,  coins: 3500,   hearts: 10,  items: { wheat: 30, egg: 15, potato: 15 },           reward: 'The mill turns wheat and corn into animal feed.' },
  { id: 'well',     name: 'Dig the Village Well', lvl: 9,  coins: 15000,  hearts: 18,  items: { corn: 25, milk: 10, kale: 15 },             reward: 'Every watering lasts twice as long.' },
  { id: 'stall',    name: 'Build a Market Stall', lvl: 12, coins: 60000,  hearts: 28,  items: { pumpkin: 20, sunflower: 20, milk: 20 },      reward: 'Everything sells for 15% more, and a 5th order slot.' },
  { id: 'school',   name: 'Repaint the Schoolhouse', lvl: 14, coins: 140000, hearts: 40, items: { wool: 20, blueberry: 25, honey: 10 },   reward: 'Helpers work 25% faster.' },
  { id: 'festival', name: 'Host the Harvest Festival', lvl: 18, coins: 600000, hearts: 60, items: { moonbean: 10, saffron: 16, truffle: 8, melon: 24, honey: 16 }, reward: 'The village crowns you Festival Champion, and the County Fair opens.' },
];

export const ACHIEVEMENTS = [
  { id: 'firstHarvest', name: 'First Pick',        desc: 'Harvest your first crop.' },
  { id: 'h100',         name: 'Bushel',            desc: 'Harvest 100 crops.' },
  { id: 'h1000',        name: 'Cartload',          desc: 'Harvest 1,000 crops.' },
  { id: 'h10000',       name: 'Breadbasket',       desc: 'Harvest 10,000 crops.' },
  { id: 'water200',     name: 'Rain Dance',        desc: 'Water 200 times.' },
  { id: 'c1k',          name: 'Coin Jar',          desc: 'Earn 1,000 coins in total.' },
  { id: 'c100k',        name: 'Piggy Bank',        desc: 'Earn 100,000 coins in total.' },
  { id: 'c10m',         name: 'Land Baron',        desc: 'Earn 10 million coins in total.' },
  { id: 'helper1',      name: 'Extra Hands',       desc: 'Hire your first helper.' },
  { id: 'helperAll',    name: 'Full Crew',         desc: 'Have a helper on all 8 rows.' },
  { id: 'chicken',      name: 'Cluck',             desc: 'Buy a chicken.' },
  { id: 'cow',          name: 'Moo',               desc: 'Buy a cow.' },
  { id: 'animals10',    name: 'Menagerie',         desc: 'Own 10 animals.' },
  { id: 'allAnimals',   name: 'Old MacFarm',       desc: 'Own one of every animal.' },
  { id: 'gen2',         name: 'Next Generation',   desc: 'Pass the farm on for the first time.' },
  { id: 'heir25',       name: 'Seed Keeper',       desc: 'Hold 25 heirloom seeds.' },
  { id: 'gen2fest',     name: 'Family Tradition',  desc: 'Host the Harvest Festival again in a later generation.' },
  { id: 'quicker',      name: 'Quicker Than Before', desc: 'Host the Harvest Festival faster than the generation before you.' },
  { id: 'gen5',         name: 'Family Album',      desc: 'Reach the fifth generation.' },
  { id: 'heirCrops',    name: 'Heirloom Garden',   desc: 'Grow all three heirloom crops.' },
  { id: 'duck',         name: 'Quack',             desc: 'Buy a duck.' },
  { id: 'goat',         name: 'Kid Gloves',        desc: 'Buy a goat.' },
  { id: 'alpaca',       name: 'Fluffy Neighbour',  desc: 'Buy an alpaca.' },
  { id: 'animals25',    name: 'Full Barnyard',     desc: 'Own 25 animals.' },
  { id: 'order1',       name: 'Good Neighbour',    desc: 'Fill a village order.' },
  { id: 'order25',      name: 'Village Favourite', desc: 'Fill 25 village orders.' },
  { id: 'order100',     name: 'Pillar of the Town', desc: 'Fill 100 village orders.' },
  { id: 'allLand',      name: 'Every Last Acre',   desc: 'Unlock the whole field.' },
  { id: 'project1',     name: 'Builder',           desc: 'Finish a village project.' },
  { id: 'festival',     name: 'Festival Champion', desc: 'Host the Harvest Festival.' },
  { id: 'year',         name: 'Full Circle',       desc: 'Harvest a crop in each of the four seasons.' },
  { id: 'allCrops',     name: 'Seed Collector',    desc: 'Grow every kind of crop.' },
  { id: 'lvl10',        name: 'Green Thumb',       desc: 'Reach farm level 10.' },
  { id: 'lvl20',        name: 'Master Farmer',     desc: 'Reach farm level 20.' },
  { id: 'offline1h',    name: 'Welcome Home',      desc: 'Come back after an hour away.' },
  { id: 'chef1',        name: 'Home Cook',         desc: 'Cook your first dish.' },
  { id: 'chef100',      name: 'Village Chef',      desc: 'Cook 100 dishes.' },
  { id: 'ribbon1',      name: 'Blue Ribbon',       desc: 'Win a ribbon at the County Fair.' },
  { id: 'gold',         name: 'Best in Show',      desc: 'Win gold at a County Fair.' },
  { id: 'ribbon24',     name: 'Ribbon Wall',       desc: 'Win 24 fair ribbons.' },
  { id: 'glass',        name: 'Under Glass',       desc: 'Build a greenhouse.' },
  { id: 'winterCrop',   name: 'Frost Grower',      desc: 'Harvest a thriving crop in winter.' },
  { id: 'decor1',       name: 'Homemaker',         desc: 'Put up your first decoration.' },
  { id: 'decorAll',     name: 'Picture Perfect',   desc: 'Put up every decoration.' },
  { id: 'visitor1',     name: 'Open Gate',         desc: 'Look after your first visitor.' },
  { id: 'visitor50',    name: 'Talk of the County', desc: 'Look after 50 visitors.' },
  { id: 'cards6',       name: 'Pen Pals',          desc: 'Collect 6 different postcards.' },
  { id: 'friend1',      name: 'Pen Friend',        desc: 'Make a friend town (8 postcards from it).' },
  { id: 'friend6',      name: 'Well Connected',    desc: 'Have 6 friend towns.' },
  { id: 'cardsAll',     name: 'Postcard Wall',     desc: 'Collect a postcard from every town.' },
  { id: 'fish1',        name: 'First Bite',        desc: 'Catch a fish.' },
  { id: 'fish100',      name: 'Old Salt',          desc: 'Catch 100 fish.' },
  { id: 'allFish',      name: 'Full Creel',        desc: 'Catch every kind of fish in the pond.' },
  { id: 'koi',          name: 'Golden Koi',        desc: 'Reel in a golden koi.' },
  { id: 'pots6',        name: 'Pot Line',          desc: 'Set all six crab pots.' },
  { id: 'fruit1',       name: 'First Fruit',       desc: 'Pick fruit from your orchard.' },
  { id: 'fruit500',     name: 'Fruit Stand',       desc: 'Pick 500 fruit.' },
  { id: 'grove',        name: 'Little Grove',      desc: 'Have six grown fruit trees.' },
  { id: 'allTrees',     name: 'Five Kinds',        desc: 'Grow one of every fruit tree.' },
];

// Decor: one-off buys that make the farm charming. Charm brings visitors sooner, rarer towns, and a small price bonus.
export const DECOR = [
  { id: 'scarecrow', name: 'Scarecrow',       cost: 400,   lvl: 3,  charm: 2 },
  { id: 'flowers',   name: 'Flower Bed',      cost: 2000,  lvl: 5,  charm: 3 },
  { id: 'bench',     name: 'Garden Bench',    cost: 7000,  lvl: 7,  charm: 4 },
  { id: 'birdbath',  name: 'Birdbath',        cost: 20000, lvl: 9,  charm: 5 },
  { id: 'windmill',  name: 'Little Windmill', cost: 60000, lvl: 11, charm: 7 },
  { id: 'pond',      name: 'Duck Pond',       cost: 150000, lvl: 13, charm: 9 },
  { id: 'gazebo',    name: 'Gazebo',          cost: 400000, lvl: 15, charm: 11, note: 'Room for one more visitor at the gate.' },
  { id: 'lanterns',  name: 'Lantern String',  cost: 1e6,   lvl: 17, charm: 13 },
  { id: 'fountain',  name: 'Fountain',        cost: 2.5e6, lvl: 19, charm: 16 },
  { id: 'topiary',   name: 'Topiary Hedge',   cost: 6e6,   lvl: 21, charm: 20 },
  { id: 'statue',    name: 'Giant Pumpkin Statue', cost: 15e6, lvl: 23, charm: 25 },
  { id: 'balloon',   name: 'Hot-Air Balloon', cost: 40e6,  lvl: 25, charm: 30 },
];
export const CHARM_PRICE = 0.001;              // +0.1% sale prices per charm point
// Visitors come to the farm gate. Each town sends visitors only once the farm has enough charm.
export const VISIT_AWAY_WAIT = 3;            // visitors who arrive while you're away wait this many times longer
export const FRIEND_CARDS = 8, FRIEND_GIFT = 2;   // 8 postcards from a town make it a friend; each friend sends 2x your best crop's price every season
export const VISIT_LVL = 3, VISIT_EVERY = 600, VISIT_LIFE = 20 * 60, VISIT_CAP = 2;
export const TOWNS = [
  { id: 'brookside', name: 'Brookside',    charm: 0 },
  { id: 'millhaven', name: 'Millhaven',    charm: 0 },
  { id: 'pebblebay', name: 'Pebble Bay',   charm: 0 },
  { id: 'foxglove',  name: 'Foxglove',     charm: 5 },
  { id: 'highmoor',  name: 'Highmoor',     charm: 9 },
  { id: 'cinderhill', name: 'Cinder Hill', charm: 14 },
  { id: 'saltmarsh', name: 'Saltmarsh',    charm: 21 },
  { id: 'larkspur',  name: 'Larkspur',     charm: 30 },
  { id: 'ironvale',  name: 'Ironvale',     charm: 41 },
  { id: 'starfall',  name: 'Starfall',     charm: 54 },
  { id: 'glasswater', name: 'Glasswater',  charm: 70 },
  { id: 'farcity',   name: 'the Far City', charm: 100 },
];
export const VISITOR_NAMES = ['Ada', 'Bo', 'Cass', 'Dot', 'Eli', 'Flo', 'Gus', 'Hal', 'Iris', 'Jem', 'Kit', 'Lou', 'Mo', 'Nell', 'Ozzie', 'Pru', 'Quill', 'Ruby', 'Sid', 'Tess'];

export const ORDER_LIFE = 40 * 60;            // an unfilled order leaves after this many farm seconds
export const RIBBON_BONUS = 0.02, RIBBON_CAP = 50;   // each fair ribbon: +2% sell prices, up to 50 ribbons

export const RAIN_SLOT = 240, RAIN_CHANCE = 0.45, RAIN_LEN = 60;   // spring/autumn: a 60s shower in about 45% of 4-minute slots

// Passing the farm on (after the Harvest Festival): start a new generation and keep heirloom seeds.
// Heirlooms earned = floor(sqrt(coins earned this generation / HEIR_DIV)); each one is permanent.
export const HEIR_DIV = 1e5;
export const HEIR_PRICE = 0.06, HEIR_XP = 0.08, HEIR_GROW = 0.03;   // per heirloom: sell prices, XP and crop growth
export const HEIR_FULL = 10;   // the first 10 heirlooms count in full; past that each counts for less (10 + 10·ln(1 + extra/10)), so generations level off instead of racing to zero
export const HEIR_HEARTS = 3, HEIR_HEARTS_CAP = 60;   // village goodwill: a new generation starts with this many hearts per heirloom
export const MAX_LEVEL = 30;
export const XP_NEED = (lvl) => Math.round(18 * Math.pow(lvl, 1.85) + 8 * Math.pow(1.22, lvl));
