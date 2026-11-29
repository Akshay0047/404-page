# 404 Page — The Last Transmission

Entry for the [haX.baby 404 Hackathon](https://hax.baby/hack404): a haunted missing-URL experience where a dead route is the last frequency of a station that went silent. Visitors recover a fragment of the final broadcast and find a way home.

**World:** Haunted — restraint, slow drift, tactile controls, no cheap jumpscares.

## Stack (planned)

- [Next.js](https://nextjs.org/) (App Router) + TypeScript + [Tailwind CSS](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/) for UI motion (`prefers-reduced-motion` respected)
- Deployed on [Vercel](https://vercel.com/)

## Local development

_App scaffolding is in progress. After `package.json` exists:_

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Missing routes should render the custom 404 via `app/not-found.tsx` with a real HTTP **404** (verify with `curl -I http://localhost:3000/ghost`).

## 404 routing

- Custom page: `app/not-found.tsx` — used for any unmatched route.
- No client-only fake 404s and no middleware redirect to a `/404` route that returns 200.
- Home: `app/page.tsx` at `/`.

## Project docs

- [BRIEF.md](./BRIEF.md) — official hackathon digest
- [AGENTS.md](./AGENTS.md) — build rules and concept notes
- [AI_USAGE.md](./AI_USAGE.md) — AI tools and asset credits

## License

TBD (hackathon submission; source public on GitHub).