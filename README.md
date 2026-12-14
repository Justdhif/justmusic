# JustMusic

JustMusic is a web-based music discovery and playback application with an
installable Progressive Web App (PWA). The project is organized as a pnpm
workspace with a Next.js web client and a NestJS API.

## Features

- Discover and search tracks, artists, and albums.
- Play music with queue controls, lyrics, and Now Playing artwork/video modes.
- Create playlists, add multiple tracks, pin playlists, and import playlist
  metadata from YouTube Music or Spotify.
- Keep a personal library with liked tracks and listening history.
- Install the web app on supported devices.

Spotify imports provide playlist metadata only. JustMusic searches YouTube
Music for playable matches and saves those matched tracks.

## Project structure

| Directory | Purpose                                          |
| --------- | ------------------------------------------------ |
| `web/`    | Next.js App Router frontend and PWA              |
| `api/`    | NestJS REST API, database schema, and migrations |

The application uses Neon for PostgreSQL and Auth. Neon Object Storage can be
configured for playlist covers and profile photos.

## Production deployment

The web app and NestJS API are deployed as separate Vercel projects. Configure
the web project using [the Vercel deployment guide](./web/README.md#deploy-to-vercel)
and deploy the API using [the API deployment guide](./api/README.md#vercel-monorepo-project).
Set the web app's `NEXT_PUBLIC_API_URL` to the API's Vercel URL ending in
`/api/v1`, then set the API's `CORS_ORIGIN` and Neon Auth allowed origin to the
deployed web app origin.

## Requirements

- Node.js 20.9 or later
- pnpm 12.18.0 (the version declared in the workspace)
- A Neon database and Neon Auth project

## Local setup

Install dependencies from the repository root:

```powershell
pnpm install
```

Create local environment files from the examples only if they do not already
exist. Do not overwrite existing local environment files:

```powershell
if (!(Test-Path web\.env.local)) { Copy-Item web\.env.example web\.env.local }
if (!(Test-Path api\.env)) { Copy-Item api\.env.example api\.env }
```

Fill in the values in `web/.env.local` and `api/.env`. The web and API use
separate environment files; the repository root does not use a `.env` file.
See the package guides for the required settings:

- [Web setup and configuration](./web/README.md)
- [API setup, database, and endpoints](./api/README.md)
- [Web environment example](./web/.env.example)
- [API environment example](./api/.env.example)

For local development, the web app defaults to port `3000` and the API to port
`3001`. Keep `NEXT_PUBLIC_API_URL` in the web configuration pointed at the API
base URL, and set the API's `CORS_ORIGIN` to the web app origin.

## Database setup

Apply the SQL migrations in `api/src/database/migrations` to the Neon database.
For an existing database that predates pinned playlists, apply
[`0001_add_pinned_playlists.sql`](./api/src/database/migrations/0001_add_pinned_playlists.sql)
once in the Neon SQL Editor. See the [API guide](./api/README.md#database-migrations)
for fresh-database instructions and the destructive reset utility.

## Run the application

Start the API and web app in separate terminals from the repository root:

```powershell
pnpm dev:api
```

```powershell
pnpm dev:web
```

Then open [http://localhost:3000](http://localhost:3000).

## Workspace commands

| Command                      | Description                                       |
| ---------------------------- | ------------------------------------------------- |
| `pnpm dev:web`               | Start the web app in development mode             |
| `pnpm dev:api`               | Start the API in watch mode                       |
| `pnpm build`                 | Build both workspace packages                     |
| `pnpm typecheck`             | Type-check both workspace packages                |
| `pnpm test`                  | Run API unit tests                                |
| `pnpm db:fresh -- --dry-run` | Preview the database reset target without changes |

Never commit `.env`, `.env.local`, or other files containing credentials.
