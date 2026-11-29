# 404 Hackathon (haX.baby) — project context

Official brief and organizer prompts live in BRIEF.md. If BRIEF.md and this file conflict, BRIEF.md wins.

## Event
- 24-hour online hackathon. Kickoff 29 Nov 2026, 17:17 IST. Submissions open 30 Nov 05:17 IST and close 30 Nov 2026, 17:17 IST sharp.
- Deliverable: ONE deployed error page for arbitrary missing URLs, plus a tiny home page at /.
- Planning and tooling setup happened before kickoff. All submitted design and code is made during the window.

## Chosen world: Haunted — "The Last Transmission"
- Premise: a missing URL is the last frequency of a station that went silent. The visitor recovers a fragment of the final broadcast and finds a working route home.
- Tone: restraint. Slow drift, tactile controls, silence and pacing do half the storytelling.
- Do: legible contrast, slow pacing, one memorable interaction.
- Avoid: cheap jumpscares, loud or auto-playing audio, black-on-black or unreadable text.
- The organizers' sample pages (Lunar weather service, lighthouse log, railway board) are tone references only. Do not copy them. Avoid a plain tuning-dial mechanic; it is the default everyone will build.

## CONCEPT: "Dead Air at 04:04" (chosen; details in DESIGN.md)
- Place: every missing URL is a dead radio station that went silent at 04:04. The 404 page is the receiver for it.
- Station identity comes from the missing path. Hash the path (deterministic, same path = same station) to pick: a callsign, the position of the hidden control, and one of 6-8 short last-broadcast fragments. Different paths give different stations.
- Opening hook: a radio-tower loader. A beacon blinks as a percent counter climbs; at 100 rings burst outward, the counter keeps going past 100 and glitches into 404 (about 2-3 seconds, skippable, static under reduced motion). The broken URL's letters crack apart into static. Home link visible from first paint.
- The one core interaction (hot and cold): a frequency readout rises as the cursor nears a hidden control. Cues: static fades, tick rate rises, carrier pitch rises, stereo pan follows x, a static-glyph trail behind the cursor cleans up as you get close. Clicking the hidden control reveals the callsign. Then fine-tune to 40.4 MHz with a detented rotary dial; two close tones beat and the beat slows to zero at lock. At lock, the last transmission resolves from scrambled text, and the night operator gives the way home.
- Escape route: persistent Home link in the receiver frame, a "tune automatically" skip button, a keyboard range-slider scan, a "did you mean" real-route suggestion built from the broken path, and a Home button on the final message.
- Side quests (only these two): sound with a visible mute; it knows the way back (path-based suggestion).
- Idle and tab behavior: tab-away title change and audio suspended while hidden; if the visitor lingers, the signal slowly decays and the copy gets quieter and stranger. No timed redirects, no pop-ups.
- Sound: all synthesized with Web Audio, no audio files. Silent until the first click, visible mute, low start volume, limiter on the master bus, every cue has a visual equivalent.
- Mobile and keyboard: touch uses press-and-drag to sweep; keyboard uses the slider. Reduced motion: static readable version, no flicker, escape link unchanged.
- Out of scope (do not build): shared guestbook, falling-code or broken-computer visuals, other-world visuals, Three.js, Apple/iPod look-alikes, DVD-logo gag, ASCII or condensation effects.
- Build priority: (1) 404 status + home page + first deploy, (2) loader, (3) hot-and-cold hunt, (4) fine-tune dial with beat, (5) text resolving from static, (6) path-based station variety + "did you mean", (7) polish, QA, README.

## Hard requirements (fail any = not ranked)
1. Both a shallow missing URL (/ghost) and a nested one (/deep/lost/page) render our custom page with document status 404, on direct load and reload. Never 200, never a 302 to /404.
2. Real routes stay healthy: / and all assets (CSS, JS, fonts, favicon, images) return 200, including on nested missing paths.
3. Visible Home / Back / suggested route that works in a fresh tab with zero history. Someone who skips the interaction must still know what broke and how to leave.
4. Live public URL + public repo with a README (stack, local run steps, how 404 routing works).
5. Honest disclosure: list every AI tool used and what for (AI_USAGE.md); credit all open-source libraries, fonts, audio and art.
6. Safe and kind: no trackers/analytics, malware, crypto miners, pop-up traps; no hateful, gory or explicit content; audio silent until clicked, with a visible mute.

## Next.js 404 rules
- Use app/not-found.tsx. No wildcard [...slug] routes unless they call notFound().
- No client-side-only fake 404s, no middleware redirects to a /404 route.
- Needs a real home page at app/page.tsx (small, in-world). Keep it light.
- Verify after every deploy: `curl -I https://<host>/ghost` and `curl -I https://<host>/a/b/c` both show 404; `curl -I https://<host>/` shows 200.

## Judging (100 pts)
- 30 Weirdness & originality: a clear, memorable idea, not a template with a joke on it. Surprises on the first visit and still on the third.
- 20 Helpfulness while lost: human-language explanation, obvious route home, real 404 status.
- 20 Craft & code quality: clean repo, working README, no console errors or broken assets, works on phone and laptop.
- 15 Delight & interaction: something to play with, find or discover; a moment worth a screenshot; careful motion, sound and copy.
- 15 Accessibility & performance: keyboard + screen reader friendly, prefers-reduced-motion path, readable contrast, fast on slow connections.
- Ties: Weirdness first, then Helpfulness.
- Judges type two invented URLs (one shallow, one nested), check DevTools Network (Doc filter) and curl, then try to leave from a fresh tab.

## Stack
- Next.js (App Router) + TypeScript + Tailwind CSS, deployed on Vercel.
- Framer Motion for UI motion. Always honor useReducedMotion.
- 2D physics (e.g. Matter.js) or Three.js only if the concept needs it: lazy-load, small scenes, cap body counts, static fallback.
- No analytics of any kind.

## Look and feel (anti-vibe-coded)
- No purple/blue/cyan gradients, no glassmorphism, no generic card grids, no emoji as icons, no sparkle decorations, no rocket/astronaut clichés.
- Max 1-2 typefaces and 3-4 colors, all contrast-checked. Deliberate layout, not default centered stacks.
- Start from the Haunted palette tokens (#12090c, #f1e6d6, #ff5c61, #9dff7a) for tone, but make our own variant. Verify contrast (text at least 4.5:1).
- Do not imitate the organizers' own page style (boot sequence, redaction bars, cursor light) or any reference site. Borrow techniques only.

## Copy
- Dry, specific, atmospheric. No "Oops!", no hype, no exclamation spam, no filler jokes.
- Every line must serve the concept. Always include one plain-language sentence that explains what went wrong, and an unmistakable way Home.

## Accessibility and performance
- Check at 360px width, keyboard-only Tab flow with visible focus, readable contrast, screen reader labels, aria-live for state changes.
- prefers-reduced-motion: static, readable version of the interaction; the escape link still works.
- Loader or intro: max about 3 seconds, skippable, static under reduced motion. Home link available from first paint.
- Pause animation loops when the tab is hidden. Test on a mid-range phone; provide a lighter fallback if frame rate drops.
- Every overlay or dialog is closable by keyboard and mouse. No traps, no forced or timed redirects.
- Custom cursor is optional (the brief does not require it). If used, fall back to the system cursor on touch and for keyboard users.

## Skills and roles
- Taste Skill: visual direction and craft (palette, type, spacing, assets). Propose palette and fonts first and wait for approval.
- antislop (core, ui, copywriting, human): filter, not a direction-setter. Mode for this project: during; run an "after" audit before submission.
- Direction lives in DESIGN.md (written by me after choosing the concept). If it does not exist, ask me; do not invent a look.
- End of build: web-design-guidelines review, Playwright check at 1440 and 360/390 widths, axe accessibility check, curl 404 check.

## Workflow
- Concept is chosen by me. Skip the organizer prompt's interview and pitch phases and start at art direction and the interaction state spec once the CONCEPT section is filled.
- Do not write page code until the CONCEPT section is filled in.
- Order: art direction + state spec -> routing and home page + 404 status verified on a first deploy -> smallest playable slice -> interaction -> polish -> QA -> rubric self-critique -> submission prep.
- Deploy early and often. Commit small and often (history shows the work was made during the window).
- Log every AI tool used and what for in AI_USAGE.md as we go.

## Before submitting, verify
- Shallow and nested missing URLs return 404 on the live host; / and assets return 200.
- Home recovery works in a fresh tab; keyboard-only works; no console errors; no broken assets; 360px layout is fine.
- README explains how to run it and lists credits; repo is public.
- Submission package: live URL, a tested broken URL on the same host, public repo, short project story (world chosen, what the lost destination is, how it was built), asset credits, AI disclosure, optional 60-second walkthrough.

<!-- antislop:start -->
## antislop
For UI, copy, people, mobile layout, code comments, or a pixel clone from a reference, read these installed skill files directly (use these paths even if a same-named global skill exists):
- Core filter, always on: `antislop`: `.cursor/skills/antislop/SKILL.md`
- UI / visual: `antislop-ui`: `.cursor/skills/antislop-ui/SKILL.md`
- Copy & text: `antislop-copywriting`: `.cursor/skills/antislop-copywriting/SKILL.md`
- People: `antislop-human`: `.cursor/skills/antislop-human/SKILL.md`
Before starting, follow the core's "Two Usage Modes" section in strict order: explicit session instruction first, then global preference, then ask. A session instruction always wins. For a resolved mode, say `antislop active: <mode> (session override).` or `antislop active: <mode> (global preference).` once before presenting findings or making edits, using the actual mode and source. Acknowledging the user's request without naming the source does not replace this notice.
Only an explicit choice of antislop during or after selects a session mode. A request to review, audit, or avoid file edits does not select a mode; read the global preference in that case. Another skill's mode does not select antislop's mode.
If the mode is unresolved, ask during/after and end the response; wait for the answer before any UI review, planning, or concept. For read-only tasks, put the active-mode notice only at the start of the final answer, never in progress messages. For editing tasks, announce before the first edit and omit it from the final answer.
To update antislop later: `npx antislop-ai --update`, or run `npx antislop-ai` and pick Overwrite them.
<!-- antislop:end -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
