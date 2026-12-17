# Committing to this repo

Every test passes before work is committed or pushed. Never switch a check off, loosen a rule or skip a hook to get there; fix the cause.

- `npm install` turns on the git hooks in `.githooks/` (the `prepare` script). Before a commit, `pre-commit` runs `npm run check`: a rebuild plus `tests/rules.mjs` (a few seconds), and it fails if the rebuilt `dist/` isn't staged. Before a push, `pre-push` runs the whole `npm test` (several minutes).
- Don't use `--no-verify`. If a hook is wrong, fix the hook in its own commit.
- On GitHub every push and pull request runs the full suite and checks `dist/` is up to date. `main` requires those checks and a review from outside contributors; admins are exempt on purpose (Chris, 2026-12-16), so the local hooks are what hold Chris's own pushes to the same bar.
- A change to `src/` or `scss/` comes with a change to `tests/` (see `contributions.md`).
- Each commit says what changed and why. No attribution lines (see `working-style.md`).
