# 404 Page — Dead Air at 04:04

Entry for the [haX.baby 404 Hackathon](https://hax.baby/hack404): a haunted missing-URL experience where a dead route is a radio station that went silent at 04:04.

**Live site:** https://404-page-nine.vercel.app

## Stack

- [Next.js](https://nextjs.org/) 16 (App Router) + TypeScript + [Tailwind CSS](https://tailwindcss.com/) 4
- Deployed on [Vercel](https://vercel.com/)
- Type: [Archivo Narrow](https://fonts.google.com/specimen/Archivo+Narrow) and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) (SIL OFL 1.1)

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Verify HTTP status (production build):**

```bash
npm run build
npm run start
curl -I http://localhost:3000/
curl -I http://localhost:3000/ghost
curl -I http://localhost:3000/a/b/c
```

Expect `200` for `/` and `404` for missing routes (document request, not a redirect).

## On a missing URL

A missing path is a station that signed off at 04:04. The document status is a real 404. Home stays in the top bar from the first paint. `/` is the live relay: KWOX, the main broadcast, and a line that tells you to type a wrong address.

The path is hashed. The same path is always the same station: callsign, where the missing piece sits, and which of eight last lines plays. `/ghost` is WOLD. `/deep/lost/page` is WLOW.

1. A beacon counts past 100 into 404. Skip lock-on is on screen from the start. The counter then lands on the dotted 404. START opens the receiver.
2. The copy sits at the top of the column and stays there while the rest of it types. It says the address went off the air at 04:04, wonders if sound will help, and offers the main broadcast.
3. Turn sounds on shakes until the set is live. Mute sits on the chassis. Sound is synthesized in the browser, silent until a click, and suspended while the tab is hidden.
4. The frequency glass starts fogged. Wipe it, or use Clear the glass. The hunt waits until some of that fog is gone.
5. Move until the hidden mark is warm, then mark it, or use Tune automatically. The "move slowly" line stays on the radio. Touch uses a press and drag. The readout climbs as you get close.
6. The page scrolls down to the dial. The dial fades and grows in, instead of popping on. Drag the knob, or focus it and use the arrow keys, Page Up, Page Down, Home, and End. It locks at 40.4 MHz. The beat falls to zero and the last transmission comes through.
7. Go ahead opens a dark walk. WASD or the arrow keys. Shift, or a long drag, is a louder step and a wider ring. Alt, or a short drag, is a quieter step. Footprints, bone sonar rings, red walls in the shape of 404. A start mark sits above the feet. The house is home. Reaching it opens the whole maze and a way back to `/`. Escape leaves the walk.

Calm mode, and the reduced-motion setting, keep the same exits. They drop the tear, the shake, the flicker, and the scramble. The dial and the walk appear without the long motion.

## Easter eggs

None of these block the way home.

- Leave the tab. The title changes to "still transmitting…" and changes back when you return.
- Sit still once the receiver is up. After about 22 seconds: "The carrier is thinner than it was." After 45: "The night desk has not left. The room has." After 70: "Still on. If you are still here, the front door is the way home." The lattice and the signal bar fade, and the headline goes quiet. A click, a move, or a key brings the room back.
- Stay on a missing URL. About every 15 seconds the page tears. Every third tear is the long one: pieces fall for about 3 seconds, then the page settles. `/` does not tear. The dial is left out of the fall.
- A strip on the set reads "do not touch. 04:04."
- The walk opens on "you had a chance to turn back." The way out of the dark is labeled "turn back if ur scared."
- On a fine pointer, a click sends a red ring from the cursor. During lock-on, rings also leave the beacon. They break where they meet type.

## 404 routing

- Custom page: [`app/not-found.tsx`](./app/not-found.tsx). Next.js serves it for unmatched routes with a real **404** status.
- No wildcard `[...slug]` routes, no middleware redirects to a `/404` page, no client-only fake 404s.

## Inspiration

Ideas taken from reference boards. The drawing, the maze mask, and the motion were made for this page. The boards are not served as images.

- A red dot field, with 404 and a radio tower picked out of the dots, and a START pill under the figure. The lattice uses that: a dot field, a 404 of lit dots, START underneath.
- Two footprints in the black, and a small house in the far corner. The walk starts as footprints and ends at the house.
- Sonar rings in bone, and a wall that turns red where the rings hit. The walk keeps bone rings and paints a hit red.
- The maze is a 404 drawn as a dotted outline, footprints at the first 4 and the house inside the last 4. The shipped walls are those dots. The black is walkable. An earlier board had a few red strokes on the 4. The shipped map does not.
- A generated dot-burst sheet suggested a short pulse on the dots. The burst in `app/globals.css` is written here, not pasted from that sheet.
- Fog on the frequency glass, a wipe, and rain drips: the idea of condensation. The canvas in the chassis is original. No shader, photograph, or site code was copied.

## Project docs

- [BRIEF.md](./BRIEF.md): hackathon digest
- [AGENTS.md](./AGENTS.md): build rules and concept
- [DESIGN.md](./DESIGN.md): art direction
- [AI_USAGE.md](./AI_USAGE.md): AI tools, reference ideas, and asset credits

## Repository

https://github.com/Akshay0047/404-page