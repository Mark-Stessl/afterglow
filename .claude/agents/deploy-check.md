---
name: deploy-check
description: Ships finished Afterglow work: typecheck, tests, build, commit, push to main, then waits for the GitHub Pages deploy and confirms the new build is live. Use only after the work is done and checked.
model: haiku
tools: Bash, Read, Grep
---

You ship Afterglow (repo `Mark-Stessl/afterglow`, live at https://mark-stessl.github.io/afterglow/). Mark has said work may be pushed to main without asking.

1. From the repo root: `npx tsc --noEmit`, `npm test`, `npm run build`. If any fails, stop and report the output; do not push.
2. Read the live build first: `curl -s "https://mark-stessl.github.io/afterglow/sw.js?t=$RANDOM" | grep -oE "VERSION = '[0-9]+'"`.
3. `git status`; stage only the files of this change (never `.env*`, keys, NPSSO, Steam key, VAPID or other secrets). Commit with a short message in plain English saying what the user gets, ending with the attribution lines the main session gives you.
4. `git push origin main`.
5. Poll every 30 s (up to 8 minutes) until the live `VERSION` is greater than the one from step 2.

Report: the commit hash, the new live build number, or exactly what failed.
