# Toy air race

A short browser air race: a cartoon toy Spitfire flies a timed course of pylons, rings and bars, and loops or rolls around trick obstacles. `README.md` has the rules, the file map and how to run it.

## Decisions already made by the owner

- **Style:** chubby, rounded toy planes in bright flat colours, with wings that flex and bodies that stretch and squash. The owner called this style perfect, so keep it.
- **Never delete or replace existing planes.** New planes are added beside the seven in `planes/`.
- **Tricks go around obstacles,** and can't be repeated in a row: one trick per gate, then the trick button locks until the next gate is cleared.
- **The player flies each trick.** At a sign, Trick only works with the matching push: nose up for a loop, nose down for a dive, left or right for a roll.
- **It must be obvious how to fly each gate correctly.** The first version was unclear, which is why the golden line, the prompt at the top, explained mistakes and the practice flight exist. Any new obstacle needs all four.
- **Inspired by air racing, not a copy.** No Red Bull name, logo, gate designs or other real race branding.
- **The two German planes carry invented toy roundels.** Keep real wartime markings off them.
- **Browser first, phone app later.** The plan is to wrap this same code with Capacitor, not to write a second game. The iPhone project is in `ios/`; `npm run app` copies the game into it. The game must still run in a browser with no build step.

## Technical notes

- Plain ES modules and three.js 0.170.0, copied into `vendor/`, through the import map in `index.html`. No build step, so keep it that way unless the owner agrees.
- Axes: +Y up, +Z forward, +X is the plane's left. Heading 0 looks along +Z, and turning right lowers the heading.
- The game runs in fixed steps of 1/90 s: `Race.step` in `src/core/race.js` changes state and notes events, `src/game.js` reacts to them, and `draw()` only renders.
- `tests/golden.json` records how fixed flights go. A restructuring must not change it; record it again only with a deliberate change to how the game plays.
- Pink always means "do a trick here". Green bar: over. Red bar: under.
- Planes share bone, blend shape and animation names (see `planes/README.md`). `src/view/plane.js` bends the bones itself and does not play the baked animations. The Me 163 S has no tailplane bones, so check before using them.
- The guide line and the autopilot both come from the track's list. A new item made of existing parts only needs an entry in `src/data/items.js`; a new way of passing also needs `src/core/rules.js`.
- After changing a track, reset the saved best time by raising its number in `REMADE` in `src/game.js`, and set new medal scores from the autopilot runs.
- It has to work with touch on a phone, upright and sideways, as well as with a keyboard. The exception: on an iPhone the owner wants it played sideways only (the app is locked in `Info.plist`, the browser asks in `src/view/iphone.js`).

## Code structure

The owner's rules. `tests/unit/structure.test.js` checks some of them.

- **Game logic is separate from presentation.** Flight, gates, touches and hits, balls, streaks, scoring, penalties and the autopilot live in `src/core/`. Nothing there uses three.js, the page, sound or storage. It takes input and a time step, keeps the state and reports events (gate cleared, pylon hit).
- **Presentation only shows.** Drawing, sound, menus and controls read the state and react to events. They never decide an outcome, and the game must play the same without them.
- **Data is separate from code.** Tracks only say which items go where. What an item is (size, hit shape, how it is passed, its points) is defined once, apart from the tracks. How an item looks belongs to presentation.
- **The core is tested without a browser,** with Node's built-in test runner. The browser test checks that the two sides are connected.
- When files move, update the file map in `README.md`. `deploy.sh` copies every `.js` file under `src/`.

## Commits

- One change per commit. Split functionality wherever it reasonably can be split.
- Moving or restructuring code is never in the same commit as a change in how the game behaves.
- Short messages that say what changed.

## Before each commit

    cd tests && npm install   # first time only
    npm test

The core is tested in Node (`tests/unit/`). Then the autopilot flies the whole course in Chrome and checks penalties, the trick lock and practice. It also saves two pictures in `tests/shots`, so look at them after any visual change. The tests can't judge how the steering feels: ask the owner to try it.

## Not done yet

- Never tested on a real phone: frame rate, steering feel and the timing of the Loop and Roll prompts are unknown.
- More courses
- More tricks, wanted for later. The inverted loop is in (the DIVE sign: in the practice flight, Air circus, Aerobatics and Island marathon). A course does not need every trick.
- Ghost replay of the best run
- Smaller model files (meshopt compression), lighter versions for distant planes
- Phone app with Capacitor
