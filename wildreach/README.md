# Wildreach (working title)

Open-world action RPG for PlayVolt. three.js + TypeScript, React for menus. The final name is undecided: change it in `src/config/brand.ts` only.

```
npm install
npm run dev          # play at the printed address
npm test             # rules, world, netcode and screen logic
scripts/verify.sh    # everything, including real browsers and the real Workers runtime
```

| Folder | What it holds | May import |
|---|---|---|
| `src/sim` | World, movement, combat, saves. No browser or network code. | nothing outside `sim` |
| `src/net` | Room (authoritative), prediction, hosts for solo and co-op | `sim` |
| `src/server` | Cloudflare Worker and Durable Object around `Room` | `net`, `sim` |
| `src/client` | three.js rendering, input, browser storage, game loop | `sim`, `net` |
| `src/ui` | React screens, wording (`copy.ts`), display decisions (`logic.ts`) | everything |

Rules that keep this healthy:

- Solo and co-op run the same `Room`. A mechanic is added once, in `sim`, and tested there.
- Clients send input only. The room decides everything else.
- `stepPlayer` must stay pure apart from the player it is given, or prediction breaks.
- Landmark order in `src/sim/atlas.ts` is part of the save format: only append.
- All art is drawn in code in `src/client/art.ts`.

Co-op needs a server address at build time: `VITE_WILDREACH_SERVER=https://... npm run build`. Without it the co-op tabs say that this build has none.
