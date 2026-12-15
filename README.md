# JustMusic

JustMusic is a web-based music discovery and playback application with an
installable Progressive Web App (PWA). The project is organized as a pnpm
workspace with a Next.js web client and NestJS and Express API options.

## Features

- Discover and search tracks, artists, and albums.
- Play music with queue controls, lyrics, artwork-only Now Playing, and resume
  from the last saved position.
- Create playlists, add multiple tracks, pin playlists, and import playlist
  metadata from YouTube Music or Spotify.
- Keep a personal library with liked tracks and listening history.
- Install the web app on supported devices.

Spotify imports provide playlist metadata only. JustMusic searches YouTube
Music for playable matches and saves those matched tracks.

## Project structure

| Directory     | Purpose                                                     |
| ------------- | ----------------------------------------------------------- |
| `web/`        | Next.js App Router frontend and PWA                         |
| `api/`        | NestJS REST API, database schema, and migrations            |
| `api-express/`| Express REST API with matching features and Vercel entry    |

The application uses Neon for PostgreSQL and Auth. Neon Object Storage can be
configured for playlist covers and profile photos.

## Production deployment

The web app and either API implementation are deployed as separate Vercel
projects. Configure the web project using [the Vercel deployment guide](./web/README.md#deploy-to-vercel)
and deploy the chosen API using its package deployment guide:
[NestJS](./api/README.md#vercel-monorepo-project) or
[Express](./api-express/README.md#vercel-deployment).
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
if (!(Test-Path api-express\.env)) { Copy-Item api-express\.env.example api-express\.env }
```

Fill in the values in `web/.env.local` and the selected API's `.env`. The web
and APIs use separate environment files; the repository root does not use a
`.env` file.
See the package guides for the required settings:

- [Web setup and configuration](./web/README.md)
- [API setup, database, and endpoints](./api/README.md)
- [Express API setup and deployment](./api-express/README.md)
- [Web environment example](./web/.env.example)
- [API environment example](./api/.env.example)
- [Express API environment example](./api-express/.env.example)

For local development, the web app defaults to port `3000`, Nest API to port
`3001`, and Express API to port `3002`. Keep `NEXT_PUBLIC_API_URL` pointed at
the API base URL you are running, and set that API's `CORS_ORIGIN` to the web
app origin.

## Database setup

Apply the SQL migrations in `api/src/database/migrations` to the Neon database.
The Express package has a mirrored copy at
`api-express/src/infrastructure/database/migrations`; keep both copies
synchronized when changing the schema.
For an existing database that predates pinned playlists, apply
[`0001_add_pinned_playlists.sql`](./api/src/database/migrations/0001_add_pinned_playlists.sql)
once in the Neon SQL Editor. To store track artists and playback positions,
also apply `0002_add_playback_progress.sql` from the selected API's migration
folder. See the [API guide](./api/README.md#database-migrations) for
fresh-database instructions and the destructive reset utility.

## Run the application

Start the chosen API and web app in separate terminals from the repository root:

```powershell
pnpm dev:api
```

Or run the Express implementation instead:

```powershell
pnpm dev:api:express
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
| `pnpm dev:api:express`       | Start the Express API in watch mode                |
| `pnpm build`                 | Build all workspace packages                      |
| `pnpm typecheck`             | Type-check all workspace packages                 |
| `pnpm test`                  | Run NestJS and Express API tests                   |
| `pnpm db:fresh -- --dry-run` | Preview the database reset target without changes |

Never commit `.env`, `.env.local`, or other files containing credentials.
