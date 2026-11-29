# BRIEF — haX.baby 404 Hackathon (official brief digest)

Sources (re-check if anything is unclear):
- https://hax.baby/hack404
- https://hax.baby/hack404/problem

This is a digest of the official brief, written for the agent. The official pages win if anything here is wrong or out of date. AGENTS.md holds our working rules; this file holds the event's rules.

## Dates (IST)
- Kickoff and build start: 29 Nov 2026, 17:17
- Submissions open: 30 Nov 2026, 05:17
- Hard deadline: 30 Nov 2026, 17:17 (form locks, late entries not accepted)
- Judging, results and Hall of Fame: December 2026

## The challenge
Build ONE deployed error page, served whenever someone visits a route on our site that does not exist. Turn the dead end into the strangest, kindest, most unforgettable detour. Teams of 1 to 3, any web stack, free entry.

Four pillars:
1. Return a true HTTP 404. Shallow (/ghost) and nested (/deep/lost/page) missing URLs must both show our page with document status 404. No redirect to /404 with a 200, and no SPA catch-all that masks missing routes as 200.
2. Commit to one world (Haunted, Cute or Old Computer). Adopt its visual voice, craft and writing style, then invent our own original place inside it. Use the organizers' sample pages for tone only; never copy them.
3. Hide something worth finding. One memorable interaction a visitor would want to screenshot. Audio starts silent (visible mute if sound is used) and there is a graceful reduced-motion path.
4. Offer a clear escape route. Explain the miss in plain human language and keep a visible Home, Back or suggested route that works in a fresh tab with zero history. A visitor who skips the interaction entirely must still understand what broke and how to leave.

## Our world: Haunted — "The Last Transmission"
- Tagline: static, distance, and one signal that still remembers the way back.
- Design problem: a missing URL is the last frequency of a station that went silent. Build its receiver. The visitor recovers a fragment of the final broadcast and finds a working route home.
- Art direction: bone-white station lettering, red recording ink, a tuning scale worn smooth at one frequency. Silence and pacing do half the storytelling.
- Palette tokens given by the organizers (tone reference; we make our own variant):
  - #12090c blackout cabinet
  - #f1e6d6 station lettering
  - #ff5c61 recording ink
  - #9dff7a tuning phosphor
- Do: restraint, slow carrier drift, tactile controls, legible contrast.
- Avoid: cheap jumpscares, unmuted loud screams, unreadable black-on-black text.
- Organizer inspiration (do NOT copy): a lunar weather station whose last entry is a night operator's message; a lighthouse log where sweeping the beam uncovers a vanished ship's name; an abandoned railway board where only one midnight platform leads home.

## Pass/fail containment gates (fail any one = not ranked)
1. Missing routes render our custom page (judges test two invented URLs on the live host).
2. Document status is HTTP 404, verified in the browser Network panel (Doc filter) and with curl -I. A 200 means no ranking.
3. Built inside the 24-hour sprint. Planning and tooling setup may come before 17:17 IST on 29 Nov; submitted code and design are made during the window.
4. Honest AI and asset disclosure. Credit open-source assets, fonts, audio and art, and list every AI tool used (or state none). Keep content safe and kind.

## Judging rubric (100 points)
- 30 Weirdness & originality: a clear, memorable idea, not a template with a joke on it; surprises on the first visit and still on the third; commits to its own strange logic.
- 20 Helpfulness while lost: a visible way home, back or to search; explains the problem in human words; actually returns 404.
- 20 Craft & code quality: clean repo with a working README; no console errors or broken assets; works on phone and laptop.
- 15 Delight & interaction: something to play with, find or discover; motion, sound or copy with care and timing; a screenshot-worthy moment.
- 15 Accessibility & performance: keyboard and screen reader friendly; respects reduced motion; readable contrast; loads fast on a slow connection.
- Tie-breakers: Weirdness first, then Helpfulness.

## Optional side quests (no separate points; they lift Weirdness, Helpfulness and Delight)
1. Guestbook of the lost: visitors leave a note for the next lost person.
2. It knows the way back: guess what the visitor meant from the broken URL and offer it.
3. Sound, with a mute: ambient hum, creak, etc., always with a visible mute.
4. Works offline: the 404 still shows when the network is gone.
5. A secret for the curious: something hidden for people who poke (a key, a code, a click).
6. Lost in three languages: help visitors who do not read English find their way home.

## House rules
- Teams of 1 to 3; each person registers with their own haX.baby account; one submission per team.
- Any language, framework or library. Credit all third-party material.
- No reusing a finished project. No malware, hidden trackers, crypto miners, pop-up traps, or hateful, gory or explicit content. Audio stays silent until clicked.
- Accessibility baseline: check at 360px width, keyboard-only Tab navigation, readable contrast, prefers-reduced-motion.
- Judges' decisions are final; organizers may disqualify entries that break the gates or rules.

## Technical reality check (Next.js)
- Add app/not-found.tsx (App Router). Next.js then responds with 404 for unmatched routes automatically.
- Do not add wildcard [...slug] routes unless they call notFound() when data is missing; otherwise they return 200.
- Test: `curl -I https://<host>/this-route-does-not-exist` and `curl -I https://<host>/a/b/c` must show 404 (never 200 or 302). Also check DevTools Network, Doc filter, with a hard reload, and confirm zero console errors.
- Real routes (/) and assets (CSS, JS, fonts, favicon, images) must still return 200.

## What the judge's visit looks like
Judges open the live site, mistype two URLs (one shallow, one nested), inspect the document status in DevTools, and try to leave from a fresh tab with no history. They also try hard to get lost.

## Submission checklist (30 Nov, 05:17 to 17:17 IST, via the haX.baby workspace)
1. Public live site URL: working home route (/), assets returning 200.
2. A verified broken URL on the same host that returns 404 (shallow and nested both tested).
3. Public repository with a README: stack, local run steps, 404 routing setup.
4. Short project story: which world, what the lost destination is, how we built it.
5. Honest AI disclosure and asset credits (see AI_USAGE.md).
6. Optional: a 60-second walkthrough recording showing the interaction, keyboard flow and the DevTools 404 check.

## How the agent should use this file
- Treat the gates and the escape-route pillar as non-negotiable.
- The organizers publish a long generic prompt (interview, concept pitch, spec, plan, QA, critique, submission). We have already chosen the world and are supplying our own concept, so skip the interview and pitch steps and start at art direction and the interaction state spec once AGENTS.md's CONCEPT section is filled in.
- During QA and before submission, audit the build against the gates and the 100-point rubric, report observed results separately from anything still untested, and propose the two highest-impact fixes that fit the remaining time.