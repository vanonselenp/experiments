# Experiments

Build independent static apps for GitHub Pages. Read README.md
for publishing and starter paths. Everything committed is public; everything
in docs/ is served, including unlisted folders. Never commit secrets or drafts.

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
5. Add a preview and entry to docs/experiments.json. Run ./serve.sh, test
   direct links, filters, mobile input and resize. Check a phone over Tailscale
   when available. Report missing checks. Stay within the spec.
6. Pushing main publishes immediately. Only push when authorized.
