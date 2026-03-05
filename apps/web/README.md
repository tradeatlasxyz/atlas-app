# dHEDGE Web (Polygon)

Metalos-inspired Next.js UI for dHEDGE V2 pools on Polygon. Calls the local Express API in `services/api`.

## Quickstart

```bash
cd apps/web
pnpm install
pnpm dev
```

Set env:
```
cp .env.example .env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_POLYGON_RPC=... # your RPC
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=... # walletconnect project id
```

## Features
- Wallet connect (wagmi + walletConnect) preloaded with Polygon.
- Pool list (config-driven) with composition fetch.
- Create pool wizard (calls `/createPool`).
- Deposit (approve+deposit) and Trade (approve+trade) actions.
- Non-custodial withdraw to be added via wagmi write.

## Notes
- Pool list is seeded from `config/polygon.ts`. Replace with factory query or subgraph later.
- Prices/TVL currently not shown; composition is fetched on demand.

## Deployment (Vercel)
- This app is deployed with Vercel using `apps/web` as the project root directory.
- `apps/web/vercel.json` includes the Mintlify proxy rewrites so docs are served at `/docs` on the same domain.
- Ensure env vars set in Vercel: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_POLYGON_RPC`, `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`.

## Docs proxy (local sanity check)
`pnpm dev` does **not** apply `vercel.json` rewrites locally. To sanity-check `/docs` routing the same way Vercel will:

```bash
cd apps/web
npx vercel dev
```

Then visit `http://localhost:3000/docs`.
