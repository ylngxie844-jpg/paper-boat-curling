# Paper Boat Curling

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/ylngxie844-jpg/paper-boat-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/ylngxie844-jpg/paper-boat-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A quiet game on blue ice. An original, complete curling game that runs
offline in a desktop browser from static files — no build step, no network
requests, no external assets. All art is drawn on canvas; all sound is
synthesized with WebAudio.

## Play

Serve the `game/` folder with any static file server and open `index.html`,
for example:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080/
```

## The match

Four ends, six stones per team per end. You (red) play a rival skip (blue)
who reads the house and chooses draws, guards, freezes, and take-outs by
simulating candidate shots. Hammer (last stone) passes to the team that did
not score; a blank end keeps hammer where it is. Guards are protected by the
free guard zone for the first four stones of an end. Stones that fail to
cross the hog line come off.

Physics: constant ice friction, spin-driven curl that bends late as the
stone slows, elastic stone-on-stone collisions for take-outs and raises, and
sweeping that cuts friction and holds the line straighter — with a
visible brush trail on the ice.

## Controls

- **Mouse** — aim (the dotted line previews the curl)
- **Hold mouse / Space** — charge weight; release to deliver. The white tick
  on the meter is draw weight to the button
- **A/D or ←/→** — set spin (curl up / curl down)
- **Hold S or mouse while sliding** — sweep
- **H** — help overlay · **P** — pause · **R** — restart · **Enter** — advance

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/js/config.js` — rink geometry and tuning
- `game/js/state.js` — match state and rules (hammer, scoring, guards)
- `game/js/physics.js` — friction, curl, collisions, out-of-play
- `game/js/ai.js` — rival shot planning by simulation
- `game/js/render.js` — all canvas drawing
- `game/js/input.js` — mouse/keyboard to aim state
- `game/js/audio.js` — synthesized sound
- `game/js/main.js` — game loop and turn flow
- `screenshots/` — real renders of the game

Demo scenes for screenshots: `index.html?demo=house`, `?demo=aim`,
`?demo=sweep`.

## License

MIT — see `LICENSE`.
