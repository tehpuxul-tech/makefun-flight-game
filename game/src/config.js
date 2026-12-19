// Sky Courier: Archipelago Run — shared tuning constants.
export const COURSE = {
  viewDistance: 950,      // metres of course visible ahead
  focal: 620,             // projection focal length (px at 1m, scaled by height)
  minAlt: 6, maxAlt: 118,
  maxX: 105,              // lateral course bound (metres from centreline)
  cruiseSpeed: 62,        // m/s
  minSpeed: 34, maxSpeed: 118,
  ringRadius: 17,         // metres
  starRadius: 9,
  levels: 3,
};

export const LEVELS = [
  { name: 'Dawn Delivery', rings: 10, spacing: 330, time: 62, ringBonus: 4, storms: 5, birds: 4, stars: 14, sway: 34 },
  { name: 'Midday Rush',   rings: 13, spacing: 315, time: 66, ringBonus: 4, storms: 9, birds: 8, stars: 18, sway: 48 },
  { name: 'Golden Hour Dash', rings: 16, spacing: 300, time: 70, ringBonus: 3.5, storms: 14, birds: 12, stars: 22, sway: 60 },
];

export const PALETTES = [
  { skyTop: '#2e7fd9', skyMid: '#7ec8f2', skyLow: '#ffe3b3', seaTop: '#1b7fa8', seaLow: '#0a4d75', sun: '#fff3c4', cloud: 'rgba(255,255,255,0.92)' },
  { skyTop: '#1d6fe0', skyMid: '#63b8f5', skyLow: '#d9f4ff', seaTop: '#1593b8', seaLow: '#075a86', sun: '#ffffff', cloud: 'rgba(255,255,255,0.95)' },
  { skyTop: '#3a4fa3', skyMid: '#e07a4e', skyLow: '#ffd98a', seaTop: '#2a6f9e', seaLow: '#123c63', sun: '#ffb347', cloud: 'rgba(255,214,190,0.92)' },
];

export const SCORE = { ring: 500, perfect: 350, star: 150, nearMissBird: 40, timeLeftPerSec: 25, hullBonus: 400 };
