// Every track in the game. To add one, write a file like race.js and list it here.
// The menu offers the races in this order, easiest first, and starts on the first.
import cruise from './cruise.js';
import harbour from './harbour.js';
import race from './race.js';
import slalom from './slalom.js';
import quick from './quick.js';
import practice from './practice.js';
export const TRACKS = [cruise, harbour, race, slalom, quick, practice];
export const track = id => TRACKS.find(t => t.id == id);
