// Every track in the game. To add one, write a file like race.js and list it here.
import race from './race.js';
import practice from './practice.js';
export const TRACKS = [race, practice];
export const track = id => TRACKS.find(t => t.id == id);
