# AI usage and asset credits

Honest disclosure for the haX.baby 404 Hackathon. Updated as we build.

## AI tools used
| Tool | What it was used for |
| --- | --- |
| Cursor (AI agent) | Phases 1–5, the lattice gate, the dial hold, the 15-second tear, the ink selection, and the receiver chassis (fogged glass, meters, socket). The glass mist, wipe, and rain drips take the idea of a condensation effect. The drawing is original canvas code: no WebGL, no photographs, and no copied shader. |
| Cursor agent (Grok) | The walk home (red walls from the dotted 404 map, the start mark, the zoom-out at the house), landing the lock-on 404 on the lattice, the 3-second main tear, keeping the hunt hint on the radio, pinning the receiver copy to the top, the Turn sounds on shake, holding the hunt until the glass is wiped, scrolling to the dial as it fades in, and the README pass that lists the controls and the easter eggs. Also the phone hunt, finishing the typed copy on a click, click-to-walk, and the start line in the maze. |
| Claude (claude.ai) | Planning, tooling setup, brainstorming and reviewing ideas |
| Agent skills: Taste Skill, antislop, web-design-guidelines, Playwright CLI | Design guidance, copy/UI filtering, accessibility and browser checks |

(Edit this table so it matches what was really used. Add a row whenever a new tool or model is used, and say what it did.)

## Open-source libraries
- [Next.js](https://nextjs.org/), [React](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/), [Framer Motion](https://www.framer.com/motion/), [ESLint](https://eslint.org/) — see `package.json`

## Fonts
- [Archivo Narrow](https://fonts.google.com/specimen/Archivo+Narrow) (600, 700) and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) (400, 500), both SIL Open Font License 1.1, via `next/font`

## Audio
- Synthesized in the browser with the Web Audio API. No audio files. Silent until START (or Enable receiver). Visible mute. Antenna chirp plays only while the receiver is on.

## Images, art and other assets
- Radio tower: original line-art SVG in `app/components/TowerMark.tsx`
- Lattice 404, sonar rings, footprints, and the house: drawn in canvas. No reference image is shipped as an asset.
- Maze walls: a bit mask in `app/lib/echo-maze.ts`, traced from a supplied dotted-404 map. The source image is not served.

## Reference ideas

These boards suggested the shape of the page. They were not copied in as pictures, code, or shaders.

| Idea | What we took | What we made |
| --- | --- | --- |
| Red dot field, 404 and a tower lit out of the dots, START pill underneath | The field, the figure, the button under it | `MatrixGate`: our own dot lattice and START control |
| Footprints in the black, a house in the far corner | Start as feet, end as home | Footprints and the house in `EchoGame` |
| Bone sonar rings, a wall turning red on a hit | Ring color and the red return | Cast rings in `EchoGame`. Bone rings, red ticks on walls |
| Dotted outline of 404, feet at the first 4, house in the last 4 | The maze shape | Wall mask in `echo-maze.ts`. Dots are walls, black is walkable. An earlier board's red strokes on the 4 were not used |
| Generated dot-burst stylesheet | A short pulse on the dots | Our keyframes in `app/globals.css` |
| Condensation on glass | Mist, a wipe, rain drips | Canvas in `Chassis`. No shader or photograph |

## Human-made
- Concept, the reference boards, and the calls on what shipped (maze shape, copy at the top, the sound button, the hint staying up): the project owner