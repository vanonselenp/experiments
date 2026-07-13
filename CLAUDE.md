# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A collection of tiny, single-screen browser games, developed and playtested
primarily on a **phone** over Tailscale. Each game is small, disposable, and
self-contained. There is no shared runtime, no build, and no server code.

## Hard constraints (do not violate these)

These are not preferences. Every game, including throwaway experiments, obeys
them:

1. **Self-contained file.** Every game is one HTML file at
   `games/<name>/index.html` with **inline JS and CSS**. No frameworks, no
   build step, no bundler, no npm dependencies for games. Vanilla JS with
   Canvas or DOM only.
2. **Touch-first.** The game must be fully playable with **one thumb, in
   portrait**. Mouse support is a bonus, never a requirement. Never design a
   control that needs a keyboard, two hands, or hover.
3. **No backend.** No server, no accounts, no network calls. Persistence is
   limited to `localStorage`.
4. **Spec before code.** Every game starts as `games/<name>/SPEC.md`
   (from `templates/SPEC-template.md`), readable in under two minutes:
   mechanic, controls, win/lose, out of scope. Write it first; do not open the
   HTML until the spec exists.
5. **Mobile viewport correctness is non-negotiable.** Every game must have the
   correct `<meta viewport>` (no user zoom, `viewport-fit=cover`), no
   accidental scrolling or zooming (`touch-action: none`, `overflow: hidden`,
   `overscroll-behavior: none`), touch handlers that call `preventDefault()`
   with `{ passive: false }`, and a canvas scaled for `devicePixelRatio`.
   `templates/game-template.html` gets all of this right — start from it so no
   game gets it wrong.

## Adding a game (the workflow)

1. Copy `templates/SPEC-template.md` → `games/<name>/SPEC.md` and fill it in.
   **Do this first.**
2. Copy `templates/game-template.html` → `games/<name>/index.html`. It already
   handles viewport, no-scroll/no-zoom CSS, DPR canvas setup, touch input with
   `preventDefault`, and a clamped `requestAnimationFrame` loop. Build the game
   inside it; do not re-implement the plumbing.
3. Add an entry to `games.json` so the root menu links to it:
   `{ "name": "<name>", "title": "…", "description": "…" }`. `name` must match
   the folder.
4. Test on the phone over Tailscale before considering it done.

## Working style for game sessions

- **Sessions are short.** Prefer shipping a rough, playable version over
  polishing. A crude game that runs on the phone beats a clean one that
  doesn't exist.
- Follow the SPEC's "out of scope" list — no sound, menus, levels, or
  persistence unless the spec calls for them.
- If a mechanic isn't fun in the first rough pass, change the spec, don't
  keep polishing the wrong game.

## `shared/game-kit.js` is copy-only

`shared/` holds correct reference implementations (DPR canvas, pointer input,
clamped loop). **Games copy snippets from it inline; they never `<script src>`
or import it** — that would break the self-contained-file rule. If you improve
a snippet, fix it in `shared/game-kit.js` so the next copy is correct, but do
not wire games up to load it.

## Running / testing

Static files only — no build. Serve from the repo root:

```
./serve.sh
```

Binds `0.0.0.0:8000` so it is reachable over Tailscale. Open
`http://<tailscale-hostname>:8000/` on the phone; individual games are at
`http://<tailscale-hostname>:8000/games/<name>/`. The root `index.html` renders
the menu by fetching `games.json` (so it must be viewed over HTTP, not
`file://`).
