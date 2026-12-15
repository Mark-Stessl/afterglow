# Done

Finished tasks: how they were solved, what we learned, what went wrong and what to watch next time. Newest first.

Template:

```
## YYYY-MM-DD: Task
**How:**
**Learned:**
**Errors and fixes:**
**Next time:**
```

## 2026-12-16: Changelog, Done file and refresh preview
**How:** Backfilled both files from the git history. Built a self-contained phone-sized preview of new buttons, page transitions and tidier screens.
**Learned:** A very similar set of effects (cover morph, tilt, confetti, spotlight) had already been built and was removed two days later.
**Errors and fixes:** none.
**Next time:** Check `git log` for removed features before proposing effects, and show a preview before changing the app.

## 2026-12-11: AI trophy button
**How:** A "Make it with AI" button in the "Make a list" sheet calls `POST /achievements` on the server.
**Learned:** A language model does not always answer with the JSON keys it was asked for.
**Errors and fixes:** The toast only said "could not make a list", so the cause was invisible. It now shows the reason (`ai_output_too_short`). The server then accepts the list under any key and allows a longer answer.
**Next time:** Always show the real error reason. Treat model output as untrusted shape.

## 2026-12-11: Guests on one server, Nightshelf removed
**How:** Each person's data lives under its own key prefix in KV; the owner keeps the old keys, so nothing had to be migrated. Guest keys are made on the device and only their hash is stored.
**Learned:** The old header name `X-Nightshelf-Key` and the server address must stay until every server is redeployed, or sync breaks.
**Errors and fixes:** A local preview cannot call the live server (CORS allows only the published site), so the UI was tested with stubbed answers.
**Next time:** After changing `worker/`, the server has to be redeployed by hand on Cloudflare. Say so.

## 2026-12-11: Remove 3D
**How:** Deleted the 3D scenes, models and packages; kept the Blender sources in `art/`.
**Learned:** The flat cards and flat trophy case are enough and much lighter.
**Errors and fixes:** A helper script needed Python, which is not installed here; rewritten in Node.
**Next time:** Use Node for scripts on this machine.
