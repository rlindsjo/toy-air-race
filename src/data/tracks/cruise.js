// The gentlest course: wide turns, lots of room, no tricks. See race.js for the letters.
export default {
  id: 'cruise', kind: 'race', name: 'Lagoon cruise', section: 'Easy',
  medals: {gold: 7500, silver: 6500, bronze: 5200},
  gates: [
    {t: 'gate',   d: 120, a: 0},
    {t: 'gate',   d: 120, a: 10},
    {t: 'ring',   d: 120, a: 12,  y: 9},
    {t: 'gate',   d: 120, a: 12},
    {t: 'over',   d: 120, a: 0,   y: 8},
    {t: 'gate',   d: 120, a: -12, swirl: 4},
    {t: 'ring',   d: 120, a: -15, y: 10},
    {t: 'finish', d: 120, a: 0},
  ],
};
