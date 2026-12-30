# [Experiments](https://www.petervanonselen.com/experiments/)

Run `./serve.sh` and open http://localhost:8000/ or
`http://<tailscale-hostname>:8000/` on a phone. The server listens on all
interfaces. Pass a port to run several worktrees at once: `./serve.sh 8001`. Service workers need localhost or HTTPS; use the live HTTPS site
for phone installation and offline tests.

## Add an experiment

Write `specs/<slug>.md` first (see [AGENTS.md](AGENTS.md)). The live examples
double as starter templates. Copy one, e.g. `cp -R docs/knot docs/orbital`.

| Starter | Copy and adapt |
| --- | --- |
| Game | `templates/SPEC-template.md`, then `templates/game-template.html` as `docs/<slug>/index.html` |
| Three.js | `docs/knot/` — pinned CDN module, needs internet and WebGL 2 |
| Canvas simulation | `docs/ripple/` — interactive wave field |
| Offline PWA | `docs/tally/` — replace title, manifest names, icons and preview; storage and cache keys follow the folder |

Add `preview.svg` (or another image) and copy an entry in
`docs/experiments.json`. The `name` must match the folder. Use `./` for app
assets. Bump the worker cache version when changing PWA files and update the
precache list for new assets. Close old tabs before checking a worker update.

## Desktop builds

Run `./build-versus.sh` with Node and npm installed. Pass the path to the
versus checkout as an argument if it isn't at `~/workspace/versus`.
It builds `codex` (The Hollow Hour, Vite with relative URLs) and `game`
(The Diviner, esbuild) in temporary directories using their lockfiles.
Commit the generated files in `docs/` after testing. Changes in the separate
checkout require a fresh build. Refresh preview.jpg when visuals change.

Both games require a keyboard, mouse and WebGL 2. Press Q in The Hollow Hour
or Space in The Diviner to see possible futures. The original ferry mission
is available at `the-hollow-hour/?ferry`. Set `device` on catalogue cards
to `Desktop only`, `Mobile only` or `Mobile + desktop`.

## Publish

Review the diff, commit and push `main`. GitHub Pages serves `/docs` directly
at `https://www.petervanonselen.com/experiments/<slug>/`. Keep the Pages
custom domain blank to inherit the account site. Check the Pages deployment
in GitHub Actions. Revert a commit and push to roll back.

The repository and site are public. Removing a catalogue entry only hides
the link. Keep private experiments outside this repository.
