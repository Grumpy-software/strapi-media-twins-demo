# strapi-media-twins-demo

Strapi 5 TypeScript playground with seed content and photos for [strapi-plugin-media-twins](https://github.com/Grumpy-software/strapi-plugin-media-twins). Clone it, run it locally, then point Dokploy at this repo when you want it online.

This app does **not** ship Cloudflare, GitHub Actions, or a Dokploy config. You deploy; the repo only stays Dokploy-ready (Dockerfile + env list).

## What you get

- Official Strapi 5 (`5.52.x`) on **SQLite** so `npm run develop` needs no extra services
- **Media Twins** enabled (`similarityThreshold: 10`) — it appears in the admin sidebar after develop/build
- Two collection types: **Article** (cover, gallery, Blocks body) and **Place** (cover, gallery)
- Seed photos under `seed/images/` plus `npm run seed`:
  - **Exact twins** — `lighthouse.png` and `lighthouse-copy.png` (same bytes, two Media Library files)
  - **Similar** — `lighthouse-small.png` (same picture, resized)
  - **Orphans** — `unused-sunset.png` and `unused-map.png` (uploaded, referenced nowhere)
  - **Used** — cover + gallery + one image inside a Blocks field
  - A couple of text-only entries so Content Manager is not empty

## Local run

Requires Node 20–22 and npm.

```bash
git clone https://github.com/Grumpy-software/strapi-media-twins-demo.git
cd strapi-media-twins-demo
cp .env.example .env
npm install
npm run develop
```

`npm install` pulls Media Twins from GitHub (the package is not on npm yet) and builds it. First install can take a few minutes because the plugin repo does not publish a `dist/` folder.

In another terminal, **after the first develop has finished compiling**, stop the server (`Ctrl+C`) and seed:

```bash
npm run seed
npm run develop
```

`npm run seed` boots its own Strapi instance, so it must not share the port with `develop`. Re-running seed is **idempotent**: it skips files already uploaded (matched by caption `seed:…`) and entries already created (matched by slug). It will not keep adding duplicate photos.

Optional: set `SEED_ON_BOOTSTRAP=true` in `.env` if you want the same seed to run when the app starts instead of calling `npm run seed`.

### Admin login (local demo)

| | |
| --- | --- |
| URL | http://localhost:1337/admin |
| Email | `admin@example.com` |
| Password | `AdminDemo1` |

Override with `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` **before** the first seed/bootstrap. The password must include a lowercase letter, an uppercase letter, and a number (Strapi admin rules).

Then: **Media Twins** in the sidebar → **Scan**. Super Admin already has the plugin permissions.

## Seed images

PNG fixtures live in `seed/images/`. To regenerate them:

```bash
npm run generate-seed-images
```

`npm run seed` uploads those files through Strapi’s **upload API** (the same service the Media Library uses) and then creates Article / Place documents.

## Docker (local check)

```bash
cp .env.example .env
# put real APP_KEYS / salts in .env for anything other than a throwaway box
docker compose up --build
```

SQLite and uploads persist on volumes (`.tmp` and `public/uploads`). A commented Postgres example is in `docker-compose.yml`. If you switch to Postgres, also install the `pg` driver (`npm i pg`) and set the `DATABASE_*` variables.

## Dokploy

You turn on Git auto-deploy. Point Dokploy at this GitHub repo.

1. **Build** — Dockerfile at the repo root. Image is Node 20, `npm ci && npm run build`, start command `npm start`.
2. **Port** — `1337` (or set `PORT`).
3. **Env** — copy every variable from `.env.example` into the Dokploy environment UI. Generate new secrets; do not reuse the placeholders:
   - `APP_KEYS` (comma-separated, at least two values)
   - `API_TOKEN_SALT`
   - `ADMIN_JWT_SECRET`
   - `TRANSFER_TOKEN_SALT`
   - `JWT_SECRET`
   - `ENCRYPTION_KEY`
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` (your real admin, not the demo pair)
   - `DATABASE_CLIENT=sqlite` and `DATABASE_FILENAME=.tmp/data.db` unless you switch to Postgres
   - `HOST=0.0.0.0`
   - Optional `SEED_ON_BOOTSTRAP=true` on the first deploy so the library is not empty
4. **Persist a volume** on:
   - `/opt/app/.tmp` (SQLite file)
   - `/opt/app/public/uploads` (Media Library files)

Without that volume, every redeploy wipes the database and uploads.

After the first successful deploy, open `/admin`, log in, and confirm **Media Twins** is in the sidebar.

## Plugin install

```json
"strapi-plugin-media-twins": "github:Grumpy-software/strapi-plugin-media-twins"
```

Enabled in `config/plugins.ts`. When the package is published to npm you can switch the dependency to the registry version.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run develop` | Local Strapi with admin rebuild / watch |
| `npm run seed` | Create admin (if missing), upload seed photos, create entries |
| `npm run verify-seed` | Boot Strapi and confirm Media Twins sees twins, similar photos, and orphans |
| `npm run generate-seed-images` | Rewrite PNGs under `seed/images/` |
| `npm run build` | Production admin + server build |
| `npm start` | Production server (what Docker/Dokploy run) |

## License

MIT. Media Twins is a separate MIT project.
