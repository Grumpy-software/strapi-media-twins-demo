# strapi-media-twins-demo

Vanilla **Strapi 5** TypeScript playground with seed content and photos. Use it to try [strapi-plugin-media-twins](https://github.com/Grumpy-software/strapi-plugin-media-twins) after you install that plugin yourself.

This repo does **not** ship the plugin. No Cloudflare, no GitHub Actions, no Dokploy config. You deploy; the repo only stays Dokploy-ready (Dockerfile + env list).

## What you get

- Official Strapi 5 (`5.52.x`) on **SQLite** so `npm run develop` needs no extra services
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
# Local only — the example PUBLIC_URL is the Dokploy hostname:
# PUBLIC_URL=http://localhost:1337
npm install
npm run develop
```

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

## Add Media Twins (you do this)

The plugin is a separate package. Install it after clone — do not vendor it into this repo.

If it is on npm:

```bash
npm install strapi-plugin-media-twins
```

Until then, install from GitHub:

```bash
npm install git+https://github.com/Grumpy-software/strapi-plugin-media-twins.git
```

The GitHub package lists `dist/` in `files` but does not commit `dist`. After a git install, build the plugin (clone the plugin repo, `npm install && npm run build`, or run its build inside `node_modules/strapi-plugin-media-twins` once source is present).

Enable it in `config/plugins.ts`:

```ts
'media-twins': {
  enabled: true,
  config: {
    similarityThreshold: 10,
    similarSkipExact: true,
    deepScanDefault: true,
  },
},
```

Then rebuild the admin (`npm run develop` or `npm run build`). Grant the new permissions under **Settings → Administration panel → Roles** if you are not Super Admin. Open **Media Twins** in the sidebar and click **Scan**.

## Seed images

PNG fixtures live in `seed/images/`. To regenerate them:

```bash
npm run generate-seed-images
```

`npm run seed` uploads those files through Strapi’s **upload API** (the same service the Media Library uses) and then creates Article / Place documents. `npm run verify-seed` checks the inventory (twins, similar resize, orphans, referenced files) without needing the plugin.

## Docker (local check)

```bash
cp .env.example .env
# put real APP_KEYS / salts in .env for anything other than a throwaway box
docker compose up --build
```

SQLite and uploads persist on volumes (`.tmp` and `public/uploads`). A commented Postgres example is in `docker-compose.yml`. If you switch to Postgres, also install the `pg` driver (`npm i pg`) and set the `DATABASE_*` variables.

## Dokploy

David deploys this himself at **https://strapi.grumpysoftware.com**. Point Dokploy Git auto-deploy at this repo. Do not commit real secrets.

1. **Build** — Dockerfile at the repo root. Image is Node 20, `npm ci && npm run build`, start command `npm start`.
2. **Port** — `1337`.
3. **Env** — set these in the Dokploy environment UI (same keys as `.env.example`):
   - `PUBLIC_URL=https://strapi.grumpysoftware.com` (also pass it as a **build** argument/env so the admin panel is compiled against this host)
   - `HOST=0.0.0.0`
   - `PORT=1337`
   - `IS_PROXIED=true`
   - `SEED_ON_BOOTSTRAP=true` on the **first** boot so the Media Library is not empty; turn it off later if you want
   - `DATABASE_CLIENT=sqlite` and `DATABASE_FILENAME=.tmp/data.db` unless you switch to Postgres
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` (your real admin, not the demo pair)
   - Generate new secrets in the Dokploy UI — do not reuse placeholders, do not commit them:
     - `APP_KEYS` (comma-separated, at least two values)
     - `API_TOKEN_SALT`
     - `ADMIN_JWT_SECRET`
     - `TRANSFER_TOKEN_SALT`
     - `JWT_SECRET`
     - `ENCRYPTION_KEY`
4. **Volumes** (persist or every redeploy wipes data):
   - `/opt/app/.tmp`
   - `/opt/app/public/uploads`

`config/server.ts` reads `PUBLIC_URL` and sets `proxy.koa` so Strapi trusts `X-Forwarded-*` behind Dokploy TLS.

Install Media Twins in the running project (or add it in a local commit you control) the same way as [Add Media Twins](#add-media-twins-you-do-this). This Dockerfile does not bake the plugin in.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run develop` | Local Strapi with admin rebuild / watch |
| `npm run seed` | Create admin (if missing), upload seed photos, create entries |
| `npm run verify-seed` | Confirm the Media Library has twins, a similar resize, orphans, and used files |
| `npm run generate-seed-images` | Rewrite PNGs under `seed/images/` |
| `npm run build` | Production admin + server build |
| `npm start` | Production server (what Docker/Dokploy run) |

## License

MIT. Media Twins is a separate MIT project.
