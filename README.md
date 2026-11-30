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

A missing path is a station that signed off at 04:04. The document status is a real 404. Home stays in the top bar.

1. A beacon counts past 100 into 404. Skip lock-on is on screen from the start. The counter then lands on the dotted 404.
2. START opens the receiver. The copy sits at the top of the column and stays there while the rest of it types. Turn sounds on shakes until the set is live.
3. Move until the hidden mark is warm, then mark it, or use Tune automatically. The "move slowly" line stays on the radio.
4. The dial locks at 40.4 MHz and the last transmission comes through.
5. Go ahead opens a dark walk. Footprints, bone sonar rings, red walls in the shape of 404. The house is home. Reaching it shows the whole maze and a way back to `/`.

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