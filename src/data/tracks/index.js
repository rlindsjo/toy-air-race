// Every track in the game. To add one, write a file like race.js and list it here.
// The menu offers the races in this order, easiest first, and starts on the first.
import cruise from './cruise.js';
import reef from './reef.js';
import harbour from './harbour.js';
import race from './race.js';
import circuit from './circuit.js';
import slalom from './slalom.js';
import circus from './circus.js';
import quick from './quick.js';
import aerobatics from './aerobatics.js';
import marathon from './marathon.js';
import practice from './practice.js';
export const TRACKS = [cruise, reef, harbour, race, circuit, slalom, circus, quick, aerobatics, marathon, practice];
export const track = id => TRACKS.find(t => t.id == id);
