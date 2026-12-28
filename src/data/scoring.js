// How a race is scored, in points and in penalty seconds.
export const SCORING = {
  par: 90, timePoints: 100,          // points for every second under par, penalties included. A track may set its own par.
  ballPoints: 10,
  ballSpacing: 8, trickBallSpacing: 3.6, // metres between balls, golden and pink
  ballReach: 3,                          // how close the plane must come to collect one
  streak: 10, streakPoints: 100,     // a bonus for every so many balls in a row
  penalty: {miss: 3, wrong: 3, hit: 2}, // seconds
};
