# JustMusic Express API

This package is the Express implementation of the JustMusic REST API. It
preserves the Nest API's feature routes, Neon Auth JWT verification, Neon
PostgreSQL schema, YouTube Music discovery, playlist imports, and optional
Neon Object Storage uploads. It is an independent workspace package; the
NestJS API in `api/` remains unchanged.

## Local setup

From the repository root, install dependencies and create the Express
environment file if needed:

```powershell
pnpm install
if (!(Test-Path api-express\.env)) { Copy-Item api-express\.env.example api-express\.env }
```

Set `DATABASE_URL`, `NEON_AUTH_BASE_URL`, and `CORS_ORIGIN` as required.
`AWS_*` values are required only for cover/avatar upload features.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | For database features | Neon PostgreSQL connection |
| `NEON_AUTH_BASE_URL` | For authenticated routes | Neon Auth JWKS endpoint base |
| `CORS_ORIGIN` | No | Allowed frontend origin; defaults to `http://localhost:3000` |
| `PORT` | No | Local port; defaults to `3002` |
| `COFLYN_SCRAPR_ENABLED` | No | Enables Spotify playlist metadata previews |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | For uploads | Neon Object Storage S3-compatible credentials |

Run and validate:

```powershell
pnpm dev:api:express
pnpm --filter @justmusic/api-express typecheck
pnpm --filter @justmusic/api-express test
pnpm --filter @justmusic/api-express build
```

The local base URL is `http://localhost:3002/api/v1`; `GET /api/v1/health` is
public. All other feature endpoints require `Authorization: Bearer <token>`.

## API routes

Paths are relative to `/api/v1`. Except for health, all routes require Neon
Auth.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/home` | Music recommendations and trending tracks |
| GET | `/search?q=...&category=...` | Search tracks, artists, and albums |
| GET | `/tracks/:id` | Track details |
| GET | `/tracks/:id/lyrics` | Track lyrics |
| GET | `/artists/:id` | Artist details |
| GET | `/albums/:id` | Album details |
| GET | `/sources/:trackId` | Playback sources |
| GET, POST | `/playlists` | List or create playlists |
| GET, PATCH, DELETE | `/playlists/:id` | Read, update, or remove a playlist |
| PATCH | `/playlists/:id/pin` | Pin or unpin a playlist |
| POST | `/playlists/:id/tracks` | Add a playlist track |
| DELETE | `/playlists/:id/tracks/:trackId` | Remove a playlist track |
| POST | `/playlists/import/preview` | Preview a YouTube Music or Spotify playlist |
| POST | `/playlists/import` | Save an imported playlist |
| POST | `/playlists/cover/upload-url` | Create a signed cover upload URL |
| DELETE | `/playlists/cover` | Delete an uploaded cover |
| GET | `/library` | Read the user's library |
| POST | `/library/likes` | Like a track |
| DELETE | `/library/likes/:id` | Remove a liked track |
| GET, POST, DELETE | `/history` | Read, record, or clear listening history |
| PATCH | `/history/:id` | Save a listening-history entry's playback position |
| GET, POST | `/profile` | Read or complete the user's profile |
| POST | `/profile/avatar/upload-url` | Create a signed avatar upload URL |
| POST | `/profile/avatar/initials` | Store an initials avatar |
| POST | `/profile/avatar/google` | Copy a Google profile image to storage |

## Architecture

- `domain/` contains shared types and application errors.
- `application/services/` contains music, library, playlist, import, and profile
  use cases; `application/validation/` contains request schemas.
- `infrastructure/` contains Neon/Drizzle persistence, YouTube Music, and
  object storage; `src/container.ts` composes their application services.
- `interfaces/http/` contains Express routers and HTTP middleware.
- `src/app.ts` exports the Express app for Vercel; `src/server.ts` is the local
  server entry point.

The database schema and SQL migrations are mirrored from `api/src/database`.
Apply the migrations in `api-express/src/infrastructure/database/migrations`
to the same Neon database before deployment. Apply
`0002_add_playback_progress.sql` to existing databases to add song artists and
saved playback positions, and keep the migrations synchronized when the
schema changes.

## Vercel deployment

Create a separate Vercel project for this workspace package:

| Vercel setting | Value |
| --- | --- |
| Root Directory | `api-express` |
| Framework Preset | Express (auto-detected) |
| Build Command | `pnpm build` |
| Output Directory | Leave blank |

Vercel serves the default Express app exported from `src/app.ts`; no custom
rewrite or API function wrapper is needed. Make sure the project's Root
Directory is `api-express`, not the repository root, otherwise Vercel searches
the wrong directory for the Express entry point. Set `DATABASE_URL`,
`NEON_AUTH_BASE_URL`, and `CORS_ORIGIN` in Vercel project environment
variables; configure `AWS_*` variables if storage uploads are enabled. Do not
upload `.env`. Apply required database migrations before directing traffic to
this API.

Set the web project's `NEXT_PUBLIC_API_URL` to the deployed URL ending in
`/api/v1`, for example `https://<project>.vercel.app/api/v1`.
