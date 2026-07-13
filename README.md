# web-game-project

A collection of tiny, single-screen browser games — built and playtested on a
phone. Each game is one self-contained HTML file: no frameworks, no build step,
no backend. Touch-first, portrait, one thumb.

## Run the server

From the repo root:

```sh
./serve.sh
```

This starts `python3 -m http.server 8000 --bind 0.0.0.0` — a plain static
server on **port 8000**, bound to all interfaces so it's reachable over
Tailscale.

## Open it on your phone

With the server running on your dev machine and both devices on your Tailscale
network, open on the phone:

```
http://<tailscale-hostname>:8000/
```

Replace `<tailscale-hostname>` with your machine's Tailscale name (e.g.
`http://my-mac:8000/`, or the `100.x.y.z` Tailscale IP). The root page lists
every game; each game lives at `…:8000/games/<name>/`.

> Note: view over HTTP, not `file://` — the menu loads `games.json` via
> `fetch`, which the browser blocks on `file://`.

## Add a new game

1. **Spec first.** Copy `templates/SPEC-template.md` to
   `games/<name>/SPEC.md` and fill it in (mechanic, controls, win/lose, out of
   scope). Keep it under a two-minute read.
2. **Then code.** Copy `templates/game-template.html` to
   `games/<name>/index.html`. The template already handles the mobile viewport
   meta tag, no-scroll/no-zoom CSS, `devicePixelRatio` canvas scaling, touch
   input with `preventDefault`, and a `requestAnimationFrame` loop — build your
   game inside it.
3. **List it.** Add an entry to `games.json`:
   ```json
   { "name": "my-game", "title": "My Game", "description": "One line." }
   ```
   `name` must match the folder under `games/`.

## Layout

```
index.html      root menu, renders from games.json
games.json      manifest of games shown on the menu
serve.sh        static server on 0.0.0.0:8000
games/<name>/   one folder per game: SPEC.md + index.html
templates/      SPEC-template.md, game-template.html — start here
shared/         game-kit.js: copy-only reference snippets, never imported
```

See `CLAUDE.md` for the full set of constraints.
