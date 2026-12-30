// Half the gates want a trick: loops or dives take turns with rolls. See race.js for the letters.
export default {
  id: 'circus', kind: 'race', name: 'Air circus', section: 'Tricks',
  par: 130, // seconds the time bonus counts down from
  medals: {gold: 12700, silver: 10900, bronze: 8600}, // points
  gates: [
    {t: 'gate', d: 110, a: 0},
    {t: 'loop', d: 115, a: 0, y: 15},
    {t: 'ring', d: 115, a: 26, y: 9},
    {t: 'roll', d: 115, a: 21, y: 12},
    {t: 'over', d: 115, a: 11, y: 9},
    {t: 'dive', d: 115, a: 0, y: 15},
    {t: 'gate', d: 115, a: -11},
    {t: 'roll', d: 115, a: -21, y: 12},
    {t: 'under', d: 115, a: -26, y: 10},
    {t: 'loop', d: 115, a: -26, y: 15},
    {t: 'ring', d: 115, a: -21, y: 12},
    {t: 'roll', d: 115, a: -11, y: 12},
    {t: 'gate', d: 115, a: 0},
    {t: 'dive', d: 115, a: 11, y: 15},
    {t: 'over', d: 115, a: 21, y: 9},
    {t: 'roll', d: 115, a: 26, y: 12},
    {t: 'ring', d: 115, a: 26, y: 10},
    {t: 'loop', d: 115, a: 21, y: 15},
    {t: 'gate', d: 115, a: 11, swirl: 6},
    {t: 'finish', d: 115, a: 0, swirl: 6},
  ],
};
