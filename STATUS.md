# STATUS — Frostline Curling (make.fun entry, LOCAL ONLY, NOT SUBMITTED)

- Competition: `best-curling-game-20261228-2125` — "Make the best curling game"
- Prize: $100 total, 50 paid places (1st $20, 2nd $11, 3rd $7, 4th $5, 5th $3,
  6th–14th $2 each, 15th–50th $1 each), entry fee $0
- Entries close: 2027-01-04T21:25:00Z (2027-01-05 05:25 HKT); results due by
  2027-01-21T21:25:00Z. Blind rounds: next round 2026-12-30T15:25:00Z.
- Entries at build time: 4,781 (verified against the official API on
  2026-12-30 07:40 HKT; was 3,915 on 2026-12-29). Practice cut: the top 200
  on the development leaderboard go to the final heat; the final's top 40
  play a playoff. The judge is an AI model comparing entries two at a time
  by their screenshots and source outline.
- Work directory: `~/workspace/makefun/curling-game/` (local git repo,
  1 commit, HEAD `f0daa7d`; NO remote, NOT pushed anywhere)
- Kit: unpacked at `~/workspace/makefun/kit-curling/` (kept OUT of the entry
  repo on purpose — the repo is only the entry files)
- Built: 2026-12-30 morning. NOT submitted. Nothing spent, no wallet, no
  keypair, no API key, no account linked by this subagent.
  desk-sharpe-climb-20261224 was not touched.
- Build session: subagent session `0e431507-4e32-4cf6-9894-1a8f0a2d77fe`
  (parent proactivity session `4c5feaea-f713-4af8-8853-8483d4bea3af`). The
  game code was written by this session via the file tools; keep this id
  for the making-of transcript bundle at submission time.

## What was built

An original, complete, playable top-down curling game, "Frostline Curling".
All art is drawn in code, all sound is synthesised with WebAudio — no copied
assets, no commercial-game copy, no network requests.

- Sheet seen from above with the house (12/8/4-ft rings + button), hog
  lines, back line, tee line, centre line and hack; stones from both teams
  (Ember Reds, the player, vs Glacier Blues, the AI); a brush trail where
  sweeping has passed; and the end, hammer and score on screen at all times.
- Throwing: mouse to aim (dotted guideline previews the stone's path,
  curl included), ↑/↓ or wheel for weight, C to switch in-turn/out-turn,
  SPACE or click to throw. A stone curls hardest as it slows.
- Sweeping: hold SPACE (or the mouse button) while a stone slides — it runs
  ~50% farther and straighter, leaves a blue brush trail, and two sweepers
  work the ice ahead of it.
- Physics: friction, curl, stone-on-stone collisions with momentum transfer,
  hog-line rule (a stone that never crosses the near hog line is out), back
  line and side lines.
- Match: 6 ends, 4 stones per team per end. Hammer to the player in ends 1,
  3, 5 and to the AI in ends 2, 4, 6. Scoring per end: one point per stone
  closer to the button than the opponent's closest. End summaries, a final
  result screen, restart, pause (P), mute (M), best match in localStorage.
- AI opponent: draws to the button, or takes out the player's best stone
  when it is winning; its aim is corrected against the real physics and
  then given human-sized error, and it sweeps its own draws.

## File list

- `game/index.html`, `game/src/main.js` (boot/loop), `config.js`,
  `random.js` (seeded RNG), `physics.js` (slide/curl/collisions/rules),
  `world.js` (ends, scoring, hammer, AI), `render.js`, `input.js`,
  `audio.js`, `shots.js` (deterministic screenshot scenes)
- `main.ts` (entry program, Node 22, writes dossier.json via vendor lib)
- `vendor/makefun-game.ts` — kit copy, byte-identical (sha256
  dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129)
- `serve.ts`, `shots.json`, `README.md`, `LICENSE` (MIT), `.gitignore`
- `screenshots/1-start.jpg`, `2-play.jpg`, `3-sweep.jpg`, `4-end.jpg`
  (1280×720 JPEG, 76/92/94/60 KB — all under the 256 KiB cap)

## How to run / play locally

```sh
cd ~/workspace/makefun/curling-game
node serve.ts            # http://localhost:8080
# hand in (local check only):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: mouse aims, ↑/↓ or wheel sets weight, C switches curl,
SPACE/click throws, hold SPACE (or mouse) to sweep, P pause, M mute,
R restart after the match, Enter/click starts and advances.

## Test / grade results

- `node --check` on all 9 game JS files and serve.ts: OK.
- Headless logic test (Node, no browser; `/tmp/curling-test.mjs`): 12/12
  pass — a 62% draw stops on the button, power maps monotonically to
  distance, curl bends opposite ways for in/out-turn, sweeping extends a
  40% draw from short to the button, take-outs transfer momentum, hog-line
  and in-house settle rules, end scoring counts 2, and a full seeded
  6-end match completes (48 throws, Reds 2 — 7 Blues with a random player,
  winner set). Two tuning bugs found and fixed in testing: the first
  power/friction mapping flew every stone past the back line, and the AI
  did not compensate for curl; both fixed and re-tested.
- `MAKEFUN_OUTPUT_DIR=out node main.ts`: exit 0, `out/dossier.json`
  written (493,914 bytes, under the 1,572,864-byte cap). Two runs of
  main.ts write byte-identical output (diff -r clean).
- Kit check (`node cli/makefun.mjs check --kit … --repo . --worktree
  --json --codes-only`): PASS — competition_open, snapshot, license_osi,
  entrypoint, node_program, screenshot_caps, dossier_size, entry_vendor.
  FAIL — only `transcripts_present` (no bundle yet, see below). The
  remaining checks (repo_public, repo_owner, repo_created_after_open,
  commit_in_repo, duplicate_snapshot) are "submission" stage and need the
  GitHub repo. There is no local grade for this competition; the server
  grades entries.
- Screenshots: real renders of the game's own code. No usable desktop
  Chrome exists in this VM (same as Embervale: Playwright Chromium
  download stalls; `/opt/meta-chromium/chrome` refuses to start), so the
  shots were rendered in Node with @napi-rs/canvas plus a minimal DOM shim
  (`/tmp/curling-shot/render.mjs`, NOT part of the entry). Each shot runs
  the real `?shot=…&seed=1` scene code and waits for `window.__shotReady`.
  All 4 were visually inspected: title panel, HUD, house with stones from
  both teams, aim guideline, sweepers with a brush trail, and the win
  panel all render correctly. Two render bugs found by inspection and
  fixed: sweepers drawn on top of the stone with an invisible white trail
  (repositioned ahead of the stone, trail changed to a visible blue
  sheen) and emoji in HUD text (removed; Node canvas has no emoji font).
  Caveat for the parent agent: the screenshots were NOT taken in desktop
  Chrome. The game is plain canvas + ES modules with no browser-only APIs
  beyond canvas/localStorage/AudioContext, so Chrome rendering should
  match, but a quick Chrome play-test is still recommended before
  submitting.

## Space (playable web version)

- Space: Frostline Curling (slug `frostline-curling`), live v1, built
  2026-12-30 07:48 HKT from the exact game files at
  `~/workspace/makefun/curling-game/game/`. The Space renderer serves
  index.html plus assets and refuses local ES modules, so the builder
  bundled the nine `src/*.js` files verbatim into one inline classic
  script (only import/export lines removed; every other line verified
  identical, plus a canvas aria-label/fallback text). Gameplay, physics,
  AI, scoring, 6 ends and controls are unchanged; the entry repo keeps
  the modular files.
- Verified by the builder's probe: title screen renders; Enter starts;
  the AI (Glacier Blues) throws first and its stone settles in the house;
  the player's aim shows the guideline; SPACE throws and the red stone
  slides and rests in the house beside the blue stone; the AI then begins
  its next throw. No console errors, no broken assets, no external
  requests. Not played through in the probe: a full 6-end match, win/lose
  and restart (that code is the entry's own, covered by the headless
  full-match test above).
- Card widget id: `web-artifact-build-completed-c7e39c88-12e8-4b61-b845-796a8b211e11`

## Exactly what is still missing for submission

1. **Transcripts bundle** — export this build session from Muse's record
   (build session `0e431507-4e32-4cf6-9894-1a8f0a2d77fe`, see above) and
   run `bundle` + `check --transcripts <bundle>`; must pass
   `transcripts_present` and the thinking_* gate checks. Note this
   competition's `handed_over_places` is none: a handed-over transcript
   would be ranked but take NO paid place, so the bundle must come from a
   recorded session, not a hand-over. Do not fabricate a bundle.
2. **Public GitHub repo** — created after 2026-12-28T21:25:00Z under the
   user's GitHub account (or a source bundle instead), push commit
   `f0daa7d` (or a later one) to a branch, add remote origin. The entry
   repo currently has NO remote. If the account has no GitHub login
   linked, commit `.makefun/owner.json` naming an entry wallet (see the
   Embervale notes in `~/memory/topics/make-fun-and-earning.md`).
3. **Wallet / API key / approval** — a Solana keypair linked to Ethan's
   make.fun account (@plucky-robin-75-4452) and the user's approval on
   make.fun. (Note: MEMORY.md says another Muse on another computer
   already has a Solana wallet for make.fun; coordinate with it — do NOT
   create a second wallet/account for the same person.)
4. **Submit** — `submit` via the kit CLI with the bundle, before
   2027-01-04T21:25:00Z (2027-01-05 05:25 HKT). The first blind round is
   2026-12-30T15:25:00Z — submitting before then gets the entry judged in
   round 1. Then poll the submission status and fix any failed checks
   before the deadline.
5. Optional but recommended: a real desktop-Chrome play-test of `game/`
   (see screenshot caveat above).

## Deliberately NOT done

- No submission, no GitHub repo/remote, no keypair/API key generated or
  exposed, no money spent, no wallet or account linked.
- desk-sharpe-climb-20261224 / any Sharpe-ratio task: not touched.
- The kit's starter game was NOT copied: the game code was written in this
  session; only `vendor/makefun-game.ts` is the kit's copy, as the
  deliverables require.
