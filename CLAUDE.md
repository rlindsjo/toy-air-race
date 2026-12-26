# Toy air race

A short browser air race: a cartoon toy Spitfire flies a timed course of pylons, rings and bars, and loops or rolls around trick obstacles. `README.md` has the rules, the file map and how to run it.

## Decisions already made by the owner

- **Style:** chubby, rounded toy planes in bright flat colours, with wings that flex and bodies that stretch and squash. The owner called this style perfect, so keep it.
- **Never delete or replace existing planes.** New planes are added beside the seven in `planes/`.
- **Tricks go around obstacles,** and can't be repeated in a row: one trick per gate, then the trick button locks until the next gate is cleared.
- **It must be obvious how to fly each gate correctly.** The first version was unclear, which is why the golden line, the prompt at the top, explained mistakes and the practice flight exist. Any new obstacle needs all four.
- **Inspired by air racing, not a copy.** No Red Bull name, logo, gate designs or other real race branding.
- **The two German planes carry invented toy roundels.** Keep real wartime markings off them.
- **Browser first, phone app later.** The plan is to wrap this same code with Capacitor, not to write a second game.

## Technical notes

- Plain ES modules and three.js 0.170.0 from a CDN through the import map in `index.html`. No build step, so keep it that way unless the owner agrees.
- Axes: +Y up, +Z forward, +X is the plane's left. Heading 0 looks along +Z, and turning right lowers the heading.
- The game runs in fixed steps of 1/90 s: `step(dt)` changes state, `draw()` only renders.
- Pink always means "do a trick here". Green bar: over. Red bar: under.
- Planes share bone, blend shape and animation names (see `planes/README.md`). `src/plane.js` bends the bones itself and does not play the baked animations. The Me 163 S has no tailplane bones, so check before using them.
- The guide line and the autopilot both come from the course list. A new gate type needs `layout` and `racingLine` in `src/course.js`, `buildGate` in `src/world.js`, and `judge`, `why` and `TASK` in `src/game.js`.
- After changing the course, reset the saved best time by renaming the `best-score` key in `src/game.js`, and set new medal scores from the autopilot runs.
- It has to work with touch on a phone, upright and sideways, as well as with a keyboard.

## Before each commit

    cd tests && npm install   # first time only
    npm test

The autopilot flies the whole course and checks penalties, the trick lock and practice. It also saves two pictures in `tests/shots`, so look at them after any visual change. The tests can't judge how the steering feels: ask the owner to try it.

## Not done yet

- Never tested on a real phone: frame rate, steering feel and the timing of the Loop and Roll prompts are unknown.
- More courses
- More tricks, wanted for later: an inverted loop first (fly over a bar, loop down around it and back up). A course does not need every trick.
- Ghost replay of the best run
- Smaller model files (meshopt compression), lighter versions for distant planes
- Phone app with Capacitor
