# Outlay, front-end only

Browser-only port of the Outlay expense demo. No backend and no persistence. A reload resets to the seed data. Next.js 16 static export, hosted on GitHub Pages at https://outlay-expenses.bcgxdemos.com. Repo: `madmaxlax/outlay-front-end-only`.

## Where things are

| Need | Look at |
|---|---|
| How pages reach the back end | `lib/api-client.ts`. Same exported functions and JSON shapes as the HTTP client it replaced |
| Wiring and the in-memory database | `lib/browser-app.ts`, `lib/db/browser-database.ts` (sql.js adapter that mimics `node:sqlite`'s `DatabaseSync`) |
| Business rules | `lib/services/` |
| SQL | `lib/repositories/`, schema in `lib/db/migrations.ts` |
| Seed data | `lib/db/seed.ts` |
| Card feed button | `components/CardFeed.tsx`, events built in `lib/card-feed.ts` |
| Demo disclaimer banner | `components/DemoBanner.tsx`. Closing it lasts until the next page load |
| Share preview | `metadata` in `app/layout.tsx`, image `app/opengraph-image.png` (1200x630, served as a static file) |
| Deploy pipeline | `.github/workflows/deploy.yml` |

## Rules

- Pages and components reach data only through `lib/api-client.ts`. Keep its signatures stable.
- Nothing under `lib/` imports a `node:*` module, because it all ships to the browser. The tests open SQLite through `tests/node-database.ts`.
- Keep state in module memory. Do not add localStorage or sessionStorage, because a reload is supposed to reset the demo.
- Money is whole cents inside the back end and a two-decimal string at the API boundary. Use `parseAmount` and `formatAmount` from `lib/domain/money.ts`.
- A relative import ends in `.ts` or `.tsx`. Only erasable TypeScript works, so no enums, parameter properties, namespaces or decorators.
- People, merchants and the customer are invented. Add no real brand and no real person.
- Built with base path `/` because it is served from the custom domain root.
- Run `npm test` and `npm run build` before pushing. CI runs both.
