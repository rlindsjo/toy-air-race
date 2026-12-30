# Toy air race

A browser air race with seven toy planes to choose from. Plain JavaScript and three.js, with no build step.

## Play it locally

    python3 -m http.server 8000

Run it in this folder and open http://localhost:8000. To play on a phone on the same Wi-Fi, open http://YOUR-MAC-IP:8000. Three.js and the font are in `vendor/`, so it needs no internet.

## Put it on a web server

The game is only static files, so any web server can host it. From this folder:

    ./deploy.sh user@example.com:/var/www/html/air-race --dry-run   # lists the files, copies nothing
    ./deploy.sh user@example.com:/var/www/html/air-race             # uploads

- You need SSH access to the server, and rsync installed on it. The destination's parent folder must already exist.
- It copies `index.html`, `manifest.json`, `icons/`, `vendor/`, the code in `src/` and `planes/models/*.glb`, readable by everyone, and never deletes anything on the server. If a file is removed from the game, remove it on the server by hand.
- Open the folder's address with a trailing slash, for example https://example.com/air-race/.
- The server must send `.js` files as `text/javascript`, which nearly all do. Players' browsers also fetch three.js from jsDelivr and the font from Google Fonts.
- To update, run it again. If browsers keep showing the old version, have the server send `Cache-Control: no-cache`.

## On a phone

On an iPhone the game is only played sideways. The app is locked to landscape; in the browser, held upright it says to turn the phone (and that rotation may be locked) and waits, pausing a race under way. In Safari it first says how to keep it on the Home Screen.

On an iPhone, open the game in Safari and choose Share, then **Add to Home Screen**. Started from that icon it runs without Safari's bars. It still needs a network connection, and it keeps its own best score and settings, separate from Safari's.

## Track editor

    python3 -m http.server 8000     # in the project folder

Then open http://localhost:8000/tools/editor/. It needs no Node.

- **Gates:** drag them on the map, pick the item (which also decides the trick), and add or delete. Heights are dragged in the side view.
- **Ball line:** draw it roughly, drag its points, or press Smooth. Bends too tight to follow are red.
- **Timing:** the autopilot flies the shortest way and the ball line after every change, with the time for each gate.
- **Fly it** opens the game with your track. **Download track file** gives the file for `src/data/tracks/`; list it in `index.js`.

The editor keeps your work in the browser, but only the downloaded file is safe. It is not deployed by `deploy.sh`.

## iPhone app

The app is this same game inside [Capacitor](https://capacitorjs.com). It needs Xcode 26 or later and iOS 16.4 or later on the phone.

    npm install       # first time only, in the project folder
    npm run ios       # copies the game into ios/ and opens it in Xcode

After the first time, `npm run phone` copies, builds, installs and starts it without opening Xcode, over a cable or Wi-Fi.

In Xcode, pick your iPhone and press Run. The first time, choose your Apple ID as the team (target App, Signing & Capabilities), and turn on Developer Mode on the phone. With a free Apple ID the app stops opening after 7 days; run it again from Xcode. Run `npm run ios` again after every change to the game.

## Easy mode

A switch on the menu. The plane leans towards the golden line when you are not steering hard, flies a little slower, shows one more gate of balls, reaches further for them, and takes a trick pressed much earlier (a roll also a little late). It keeps its own best scores. The numbers are in `src/data/easy.js`.

## Ghost plane

A switch on the menu. A pale copy of your plane flies a clean run of the track a little ahead of you, however fast you go, tricks included. It is the autopilot's flight, recorded when the race starts.

## Adding and changing things

The races, easiest first: Lagoon cruise, Long reef, Harbour hop, Island race, Grand circuit, Slalom sprint, Air circus, Quick hands, Aerobatics and Island marathon (the order in `src/data/tracks/index.js`).

- **A track:** make one in the track editor (above), or copy `src/data/tracks/race.js`, give it a new `id` and `name`. List it in `src/data/tracks/index.js`. The menu lists it under its `section`. Set its medals from `node tools/fly.js <id>`.
- **An item:** add an entry to `src/data/items.js` using the existing parts and ways of passing, and use its name in a track. Give it colours in `src/view/looks.js` if you like.
- **A plane:** put its `.glb` in `planes/models/` and list it in `src/data/planes.js`. It needs the rig described in `planes/README.md`.
- **Scoring:** `src/data/scoring.js`, and each track's medals.
- **Physics:** `src/data/physics.js`, and what each item adds to the boost meter in `items.js`.

These need code: a new way of passing an item (`src/core/rules.js`), a new trick (`rules.js` and `core/flight.js`), and a new kind of shape (`src/view/world.js`).

After a deliberate change to how the game plays, record the reference flights again: `RECORD=1 npm test` in `tests/`.

## Try a track without graphics

    node tools/fly.js          # every track, or give a track's id

The autopilot flies it and reports the time, points, balls and any gate it could not fly.

## Where things are

- `src/data/tracks/`: one file per track, listing its gates and medal scores. The guide line follows your changes by itself.
- `src/core/`: the game logic, which runs without a browser
- `src/core/course.js`: turns a track into positions and the ideal line. The rules that judge items are in `src/core/rules.js`.
- `src/data/items.js`: what each item is made of, how it is passed and its sizes
- `src/data/scoring.js`: points and penalty seconds
- `src/data/physics.js`: all the handling and boost numbers
- `src/core/flight.js`: how the plane moves
- `src/core/race.js`: the game: countdown, tricks, gates, hits, penalties and score. It reports events.
- `src/core/pilot.js`: the autopilot
- `src/core/analyze.js`: flies a track and times the ways through
- `tools/editor/`: the track editor
- `src/view/controls.js`: keyboard, thumb stick and buttons
- `src/view/iphone.js`: the notice an iPhone browser shows: Home Screen, and turn sideways
- `src/view/haptics.js`: what you feel in the app when you hit something
- `src/view/spray.js`: the spray when flying low
- `src/view/camera.js`: the camera that follows the plane
- `src/view/plane.js`: the model and its cartoon bending
- `src/game.js`: puts drawing, sound, controls and menus together
- `src/view/world.js`: sea, islands, clouds, items, smoke and confetti
- `src/view/looks.js`: the colours and extras of each item
- `src/view/sound.js`: synthesised sound effects
- `tests/`: tests of the core that need no browser (`tests/unit/`), and an autopilot test in Chrome. Run `npm install` once in that folder, then `npm test`.
- `planes/`: all seven plane models and the Python source that generates them

The planes on the menu are listed in `src/data/planes.js`. They all fly the same.

## Rules

- Follow the golden balls. Each one adds a little boost. Where they swirl, each one also gives a burst of speed.
- The score is in points: 100 for every second under 90 (penalties count), 10 for each ball, and 100 more for every 10 balls in a row.
- Pink balls are collected by flying the trick, rolling either way.
- On a keyboard, hold left or right to roll, nose up to loop, or nose down for an inverted loop (low down, the plane hops up first), and press F. Space boosts.
- On a phone, hold the stick the same way and tap Trick. Away from signs, a centred stick rolls.
- At a sign only that sign's trick works: nose up for a loop, nose down for a dive, left or right for a roll, which rolls the way you push. Anything else says what to do and costs nothing.
- Pink signs are trick obstacles: fly under the LOOP bar and loop around it, fly over the DIVE bar and loop down around it, or barrel roll around the ROLL pole. Press early and the trick starts at the right spot. A clean one fills half the boost meter.
- One trick per gate: tricks stay locked until the next gate is cleared.
- Practice flight has one of everything, with no clock. A mistake means another try.
- Missed gate or wrong side: +3 s. Hit pylon, bar or ring: +2 s.
- Clean gates, rings and tricks fill the boost meter.
