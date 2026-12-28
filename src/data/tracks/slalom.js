// Short distances and quick changes of side: little time between one gate and the next. See race.js for the letters.
export default {
  id: 'slalom', kind: 'race', name: 'Slalom sprint', section: 'Medium',
  medals: {gold: 8000, silver: 7000, bronze: 5700},
  gates: [
    {t: 'gate',   d: 100, a: 0},
    {t: 'gate',   d: 65,  a: 24},
    {t: 'gate',   d: 65,  a: -30},
    {t: 'right',  d: 65,  a: 20},
    {t: 'left',   d: 55,  a: 0},
    {t: 'right',  d: 55,  a: 0},
    {t: 'left',   d: 55,  a: 0},
    {t: 'gate',   d: 65,  a: -28, swirl: 5},
    {t: 'ring',   d: 65,  a: 30,  y: 12},
    {t: 'ring',   d: 65,  a: -32, y: 8},
    {t: 'gate',   d: 65,  a: -28},
    {t: 'loop',   d: 95,  a: -10, y: 15},
    {t: 'right',  d: 75,  a: -22},
    {t: 'left',   d: 55,  a: 0},
    {t: 'gate',   d: 65,  a: -30},
    {t: 'gate',   d: 65,  a: 28},
    {t: 'finish', d: 75,  a: 0,   swirl: 5},
  ],
};
