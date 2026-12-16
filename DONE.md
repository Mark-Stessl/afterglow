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

## 2026-12-16: Refresh, step 1 (keys, transitions, tidier screens)
**How:** One `.key` style in `index.css`, one click listener in `ui/sound.ts`, one `Segmented` control built on the existing sliding pill, View Transitions in `router.ts`. No new libraries.
**Learned:** Options look finished when they share the full width equally. A button feels real through the press travel and the sound together.
**Errors and fixes:** Two siblings with the same React key showed the game stage twice (fixed with a different key). The new menu opened behind the stage (the room's z-index rule beats utility classes). Button padding squeezed the icons to a few pixels (`px-0!`).
**Next time:** Check pages in the browser before saying it works: none of the three showed up in types or tests.

## 2026-12-16: Refresh, round of feedback
**How:** A `.field` style (conic border that animates through `@property`), `PillTrack` for the status filters, a `Fold` panel using `grid-template-rows`, and a tiled search menu and add sheet.
**Learned:** "Finished" means every control reacts: filters, stars, fields and folding panels too, not only buttons.
**Errors and fixes:** The spring overshoot of the sliding pill flashed a horizontal scrollbar (clip the track and the sheet). `<details>` cannot animate smoothly, replaced. "Add cover" existed twice on the same screen.
**Next time:** After adding a menu, check that no action is now offered twice.

## 2026-12-16: Refresh, small fixes after testing
**How:** Replaced the two `<select>` lists with `Segmented` tiles, `scrollbar-gutter: stable`, a raised `.sheet-head`, toasts moved above the room bar.
**Learned:** Native drop-downs cannot be styled and stand out at once in a custom look.
**Errors and fixes:** A scripted block replacement matched the first of two similar blocks and removed both; typecheck caught it, restored from git.
**Next time:** Make script anchors unique and typecheck after every scripted edit.

## 2026-12-16: Item page as tiles
**How:** Three layouts as a clickable preview first (`docs/preview-detail.html`), then the chosen one: a `Tile` component, a non-modal `Panel` for the trophy list, the room scene moved behind the header.
**Learned:** A preview you can tap settles layout questions much faster than a description.
**Errors and fixes:** A modal window would have made messages and their Undo unclickable, so the trophy window is not modal.
**Next time:** Check where messages appear before putting actions inside a modal.

## 2026-12-16: README with animated graphics
**How:** SVG graphics in docs/readme/ with CSS animations inside, shown as images; the rest is the plain HTML GitHub allows.
**Learned:** A README cannot run styles or scripts, but an SVG used as an image keeps its own animations.
**Next time:** Text inside graphics needs alt text; keep it short, it gets small on phones.

## 2026-12-16: Afterglow pointer
**How:** src/ui/cursor.ts draws a dot and a short tail on a canvas, only with a mouse and without reduced motion. It is a manual popover, so it stays above open dialogs; text fields keep the text cursor.
**Learned:** A z-index never beats a modal dialog; the top layer does.
**Errors and fixes:** While clicking the dot jumped away: the CSS scale property also scales a translate() in transform. Position now uses the translate property.

## 2026-12-16: Cursor preview
**How:** Five cursors in docs/preview-cursor.html, plain script without a library; nothing in the app yet.
**Learned:** The React cursor packages found by search are small; each effect is a few lines of our own.

## 2026-12-16: Messages, Departures preview, shorter README
**How:** Sonner keeps its behaviour, only the look is ours (badge, key button, life line). Three clickable Departures ideas in docs/preview-releases.html. README cut down to the app itself.
**Errors and fixes:** Sonner's own styles won over the new classes; the few that clash need !important.

## 2026-12-16: Trophy room taps, README
**How:** The closed display case draws at most 24 cups, touch devices get no drop shadows or fly-in there, the hall comes after the slide. README rewritten for the app as it is.
**Learned:** Dozens of small CSS filters and staggered animations add up to seconds on a phone, even when a PC shows nothing.

## 2026-12-16: Page changes on iPhone
**How:** `useSettled()` builds only what is on screen until the slide has finished (first 12 covers, then all; the item backdrop later); large blurs and endless pans are off on touch devices.
**Learned:** Building a whole library while animating it is what stutters, not the animation itself.

## 2026-12-16: Sounds removed
**How:** Deleted `ui/sound.ts`, its calls and the Settings row.
**Learned:** The click felt good in the idea but not on the phone.
**Next time:** Let sounds be heard on the real device before shipping them.

## 2026-12-16: iPhone keyboard and scrolling
**How:** `visualViewport` gives the height the keyboard covers (`--kb`), sheets use it as bottom margin; `overscroll-behavior: none` on the page.
**Learned:** iOS does not resize the page for the keyboard, and Web Audio is muted by silent mode.
**Next time:** Anything with a text field has to be checked with a real on-screen keyboard.

## 2026-12-16: Performance fix for phones
**How:** Removed the View Transitions (only the new page slides in now), removed backdrop blurs, stopped the loops in the item page backdrop, stopped remounting the library grid on filter changes.
**Learned:** View Transitions photograph the whole page and hold back taps; with a big library on a phone that is seconds.
**Errors and fixes:** The refresh was only tried with three items on a PC and felt broken on the real phone.
**Next time:** Test with a few hundred items before going live, and be careful with blur, snapshots and remounting long lists.

## 2026-12-16: Windows that visibly open and close
**How:** The tap position sets where a sheet grows from; it stays mounted 240 ms after closing to animate out.
**Learned:** A 6 % scale is technically an animation but nobody sees it.
**Next time:** Every appearing thing needs an exit too, and it should be visible at a glance.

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
