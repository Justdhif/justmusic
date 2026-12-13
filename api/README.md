# JustMusic API

The API is a NestJS REST service for JustMusic. It validates Neon Auth access
tokens, serves music discovery data, and persists each user's library,
playlists, profile, and listening history in Neon PostgreSQL.

For the complete application overview and workspace setup, see the
[root README](../README.md). The web client setup is documented in
[web/README.md](../web/README.md).

## Requirements

- Node.js 20 or later (Node.js 20.9+ is required by the web workspace)
- pnpm 12.18.0
- A Neon PostgreSQL database
- A Neon Auth project

## Local setup

Run commands from the repository root. Install workspace dependencies and
create `api/.env` from the example if it does not already exist:

```powershell
pnpm install
if (!(Test-Path api\.env)) { Copy-Item api\.env.example api\.env }
```

Fill in the local values in `api/.env`. The API loads this file when it starts;
the database reset script and Drizzle configuration also read it. Never commit
the local env file.

### Environment variables

| Variable                | Required                     | Purpose                                                    |
| ----------------------- | ---------------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`          | Yes                          | Neon PostgreSQL connection string                          |
| `NEON_AUTH_BASE_URL`    | Yes for authenticated routes | Neon Auth URL used to verify bearer tokens                 |
| `PORT`                  | No                           | API port; defaults to `3001`                               |
| `CORS_ORIGIN`           | No                           | Allowed web origin; defaults to `http://localhost:3000`    |
| `COFLYN_SCRAPR_ENABLED` | No                           | Set to `true` to enable Spotify playlist metadata previews |
| `AWS_ENDPOINT_URL_S3`   | For uploads                  | Neon Object Storage S3-compatible endpoint                 |
| `AWS_REGION`            | For uploads                  | Object Storage region                                      |
| `AWS_ACCESS_KEY_ID`     | For uploads                  | Object Storage access key                                  |
| `AWS_SECRET_ACCESS_KEY` | For uploads                  | Object Storage secret key                                  |
| `OBSERVE_APP_KEY`       | No                           | Optional NestJS Observe application key                    |
| `OBSERVE_APP_SECRET`    | No                           | Optional NestJS Observe application secret                 |

Use [`api/.env.example`](./.env.example) as the configuration template.
Google sign-in is handled by Neon Auth; the API does not read Google OAuth
client credentials directly.

## Run and validate

| Command                                  | Description                 |
| ---------------------------------------- | --------------------------- |
| `pnpm dev:api`                           | Start the API in watch mode |
| `pnpm --filter @justmusic/api build`     | Create a production build   |
| `pnpm --filter @justmusic/api typecheck` | Run TypeScript checks       |
| `pnpm --filter @justmusic/api lint`      | Run Oxlint                  |
| `pnpm --filter @justmusic/api test`      | Run unit tests              |
| `pnpm --filter @justmusic/api test:e2e`  | Run end-to-end tests        |

The local API base URL is `http://localhost:3001/api/v1`. The unauthenticated
health check is `GET /api/v1/health`.

## Authentication

Except for the health check, API routes require a Neon Auth JWT in the request
header:

```http
Authorization: Bearer <access-token>
```

The API verifies tokens using the Neon Auth JWKS endpoint derived from
`NEON_AUTH_BASE_URL`.

## API routes

Paths below are relative to `/api/v1`. All routes listed here except
`GET /health` require authentication.

### Music

| Method | Path                         | Purpose                                        |
| ------ | ---------------------------- | ---------------------------------------------- |
| `GET`  | `/home`                      | Home recommendations and trending music        |
| `GET`  | `/search?q=...&category=...` | Search `all`, `tracks`, `artists`, or `albums` |
| `GET`  | `/tracks/:id`                | Track details                                  |
| `GET`  | `/tracks/:id/lyrics`         | Track lyrics                                   |
| `GET`  | `/artists/:id`               | Artist details                                 |
| `GET`  | `/albums/:id`                | Album details                                  |
| `GET`  | `/sources/:trackId`          | Playback sources for a track                   |

### Playlists

| Method                   | Path                             | Purpose                                     |
| ------------------------ | -------------------------------- | ------------------------------------------- |
| `GET`                    | `/playlists`                     | List the signed-in user's playlists         |
| `POST`                   | `/playlists`                     | Create a playlist                           |
| `GET`, `PATCH`, `DELETE` | `/playlists/:id`                 | Read, update, or delete a playlist          |
| `PATCH`                  | `/playlists/:id/pin`             | Pin or unpin a playlist                     |
| `POST`                   | `/playlists/:id/tracks`          | Add a playlist track                        |
| `DELETE`                 | `/playlists/:id/tracks/:trackId` | Remove a playlist track                     |
| `POST`                   | `/playlists/import/preview`      | Preview a YouTube Music or Spotify playlist |
| `POST`                   | `/playlists/import`              | Save an imported playlist                   |
| `POST`                   | `/playlists/cover/upload-url`    | Create a signed cover upload URL            |
| `DELETE`                 | `/playlists/cover`               | Delete an uploaded cover                    |

### Library and profile

| Method                  | Path                         | Purpose                                  |
| ----------------------- | ---------------------------- | ---------------------------------------- |
| `GET`                   | `/library`                   | Get the user's library                   |
| `POST`                  | `/library/likes`             | Like a track                             |
| `DELETE`                | `/library/likes/:id`         | Remove a liked track                     |
| `GET`, `POST`, `DELETE` | `/history`                   | Read, record, or clear listening history |
| `GET`, `POST`           | `/profile`                   | Read or complete the user's profile      |
| `POST`                  | `/profile/avatar/upload-url` | Create a signed avatar upload URL        |
| `POST`                  | `/profile/avatar/initials`   | Create an initials-based avatar          |
| `POST`                  | `/profile/avatar/google`     | Save a Google profile image to storage   |

## Database migrations

SQL migrations are in [`src/database/migrations`](./src/database/migrations):

- [`0000_initial_schema.sql`](./src/database/migrations/0000_initial_schema.sql)
  creates the baseline application schema for a new database.
- [`0001_add_pinned_playlists.sql`](./src/database/migrations/0001_add_pinned_playlists.sql)
  adds the pin table for existing databases created before playlist pinning.
  Run it once in the Neon SQL Editor when upgrading such a database.

### Reset a development database

The `db:fresh` utility drops and recreates the 16 explicitly listed
application tables in the `public` schema. It does not target Neon Auth tables
or delete Object Storage files. All application data in those tables is lost.
Use it only for disposable development or test databases.

Inspect the target before running the reset:

```powershell
pnpm db:fresh -- --dry-run
pnpm db:fresh
```

The reset requires an interactive confirmation of the Neon database name and
refuses to run when `NODE_ENV=production`.

## Playlist imports and storage

YouTube Music and Spotify imports are previewed before they are saved. Spotify
provides metadata only; the API searches YouTube Music and saves matched,
playable tracks. Spotify API credentials are not required. Set
`COFLYN_SCRAPR_ENABLED=true` in the API environment to enable Spotify previews.

Playlist covers and profile photos use Neon Object Storage through its
S3-compatible API. For playlist covers, create the `playlist-covers` bucket in
the Neon Console, enable public reads for cover URLs, and allow browser `PUT`
requests from the web app origin for signed uploads. Configure the `AWS_*`
variables listed above. Uploaded covers are owner-scoped and removed when
replaced or when their playlist is deleted.

## Deployment checklist

- Set API environment variables in the API hosting environment; do not deploy
  local `.env` files.
- Apply required database migrations before directing traffic to the API.
- Set `CORS_ORIGIN` to the deployed web app's exact origin.
- Configure Neon Auth and, if uploads are enabled, Neon Object Storage.

### Vercel monorepo project

The API is deployed as an Express-backed Vercel Function. The entry point at
[`index.js`](./index.js) initializes NestJS without opening a listening port,
and [`vercel.json`](./vercel.json) builds the API before Vercel bundles it.
Create a separate Vercel project for this workspace package and use:

| Vercel setting   | Value                             |
| ---------------- | --------------------------------- |
| Root Directory   | `api`                             |
| Framework Preset | Express (or let Vercel detect it) |
| Build Command    | `pnpm build`                      |
| Output Directory | Leave blank                       |

The project root is the API package, so the build command runs its NestJS
production build. Vercel serves the Nest routes under `/api/v1`. The public
root route `GET /api/v1/` returns basic API status; the health check is
`GET /api/v1/health`.

Add the API environment variables in the Vercel project's Settings under
Environment Variables. Do not upload `api/.env`. Set `DATABASE_URL`,
`NEON_AUTH_BASE_URL`, and `CORS_ORIGIN`; add the `AWS_*` variables if storage
uploads are enabled, and set `COFLYN_SCRAPR_ENABLED=true` if Spotify playlist
previews are needed. `PORT` is only used for local development. Apply database
migrations before directing traffic to the API.

Configure the web project's `NEXT_PUBLIC_API_URL` separately to the deployed
API URL with the `/api/v1` suffix, for example
`https://<api-project>.vercel.app/api/v1`.

See Vercel's guides for [monorepos](https://vercel.com/docs/monorepos),
[Express](https://vercel.com/docs/frameworks/backend/express), and
[project configuration](https://vercel.com/docs/project-configuration/vercel-json).
