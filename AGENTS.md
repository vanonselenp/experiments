# Experiments

Build independent static apps for GitHub Pages. Read README.md
for publishing and starter paths. Everything committed is public; everything
in docs/ is served, including unlisted folders. Never commit secrets or drafts.

## Work in a worktree

Always work in a git worktree, one per experiment or change, so several can run
at once. Keep the main checkout on `main` for integrating; do not build there.
If you are already in a linked worktree for this task, stay in it.

- Start from the main checkout. Check `git worktree list` first and never reuse
  or edit a worktree belonging to another task:
  `git worktree add .claude/worktrees/<slug> -b worktree-<slug> main`
- Then edit, test and commit only inside that worktree. Uncommitted and ignored
  files in the main checkout do not carry over; ask before copying them.
- Give each server its own port: `./serve.sh 8001`. Stop only your own.
- Touch only your experiment's `docs/<slug>/`, `specs/<slug>.md`,
  `tests/<slug>.test.mjs` and its line in `docs/experiments.json`. Put changes
  to shared files (catalogue, templates, `shared/`, this file) in their own
  worktree.
- To finish, commit, rebase on `main` and rerun the tests. When the user
  approves, run `git merge --ff-only worktree-<slug>` in the main checkout.
  In `docs/experiments.json` conflicts, keep both entries.
- After merging, run `git worktree remove .claude/worktrees/<slug>` and
  `git branch -d worktree-<slug>`. Never force either; ask if they refuse.

## Build an experiment

1. Pick a unique lowercase hyphenated slug. Write a short `specs/<slug>.md`
   first: purpose, controls, success criteria and exclusions. For games use
   `templates/SPEC-template.md` and specify win, loss and score.
2. Copy the matching starter into `docs/<slug>/`. Use relative URLs throughout:
   production lives under `/experiments/`. No backend. For npm projects keep
   source outside docs/, build with the lockfile and publish static output only.
   Keep assets independent and dependencies pinned. Use trusted scripts only:
   all apps share the personal website's origin.
3. Set `device` in the catalogue. Desktop games may require keyboard and mouse;
   test their controls in a desktop browser. Mobile apps must support portrait
   and one thumb without required hover, keyboard or multitouch.
   For standalone mobile games use `templates/game-template.html`. Keep a single index.html
   with inline CSS and vanilla JS, no network calls or imports. Preserve viewport,
   no scroll/zoom, non-passive touch prevention, DPR scaling and clamped frames.
   Copy snippets from shared/game-kit.js inline; keep fixes in sync.
4. Three.js apps may use ES modules and assets. Handle unavailable WebGL.
   PWAs need their own manifest, icons and directory-scoped worker. Namespace
   storage and caches by slug; never clear another app's data. Test offline.
5. For larger games keep rules in a DOM-free `sim.mjs`, separate from rendering,
   and cover them in `tests/<slug>.test.mjs`. Run `node --test tests/*.test.mjs`.
6. Add a preview and entry to docs/experiments.json. Run ./serve.sh, test
   direct links, filters, mobile input and resize. Check a phone over Tailscale
   when available. Report missing checks. Stay within the spec.
7. Pushing main publishes immediately. Only push when authorized.
