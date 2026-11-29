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

## 404 routing

- Custom page: [`app/not-found.tsx`](./app/not-found.tsx) — Next.js serves it for unmatched routes with a real **404** status.
- No wildcard `[...slug]` routes, no middleware redirects to a `/404` page, no client-only fake 404s.
- The fogged glass over the frequency is original canvas drawing. The creeping mist, the wipe, and the rain drips are inspired by a condensation effect on another site. No code, photographs, or shaders were copied from it.

## Project docs

- [BRIEF.md](./BRIEF.md) — hackathon digest
- [AGENTS.md](./AGENTS.md) — build rules and concept
- [DESIGN.md](./DESIGN.md) — art direction (fonts pending approval)
- [AI_USAGE.md](./AI_USAGE.md) — AI tools and asset credits

## Repository

https://github.com/Akshay0047/404-page