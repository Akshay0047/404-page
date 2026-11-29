# AI usage and asset credits

Honest disclosure for the haX.baby 404 Hackathon. Updated as we build.

## AI tools used
| Tool | What it was used for |
| --- | --- |
| Cursor (AI agent) | Phase 1 skeleton and deploy; Phase 2 loader and type; Phase 3 path hash and hunt; Phase 4 synthesized receiver audio; Phase 5 dial, lock, transmission, route suggestion, idle decay |
| Claude (claude.ai) | Planning, tooling setup, brainstorming and reviewing ideas |
| Agent skills: Taste Skill, antislop, web-design-guidelines, Playwright CLI | Design guidance, copy/UI filtering, accessibility and browser checks |

(Edit this table so it matches what was really used. Add a row whenever a new tool or model is used, and say what it did.)

## Open-source libraries
- [Next.js](https://nextjs.org/), [React](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/), [Framer Motion](https://www.framer.com/motion/), [ESLint](https://eslint.org/) — see `package.json`

## Fonts
- [Archivo Narrow](https://fonts.google.com/specimen/Archivo+Narrow) (600, 700) and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) (400, 500), both SIL Open Font License 1.1, via `next/font`

## Audio
- Synthesized in the browser with the Web Audio API. No audio files. Silent until Enable receiver. Visible mute.

## Images, art and other assets
- Radio tower: original line-art SVG in `app/components/TowerMark.tsx`

## Human-made
- Concept, story and final creative decisions: TBD (fill in at the end)