# JustMusic Web

The web package is the Next.js App Router client for JustMusic. It provides the
music discovery and playback interface, user library, playlist management, and
installable PWA experience.

For the full project overview and workspace commands, see the
[root README](../README.md). API configuration and endpoint details are in the
[API README](../api/README.md).

## Requirements

- Node.js 20.9 or later
- pnpm 12.18.0
- A running JustMusic API and a configured Neon Auth project

## Local configuration

From the repository root, create `web/.env.local` from
[`.env.example`](./.env.example) if it does not already exist. Keep secrets in
this server-side environment file; do not add secrets to variables prefixed
with `NEXT_PUBLIC_`.

| Variable                  | Description                                     |
| ------------------------- | ----------------------------------------------- |
| `NEXT_PUBLIC_API_URL`     | API base URL, including `/api/v1`               |
| `NEXT_PUBLIC_APP_URL`     | Public origin of the web app                    |
| `NEON_AUTH_BASE_URL`      | Neon Auth base URL                              |
| `NEON_AUTH_COOKIE_SECRET` | Private secret used by the web auth integration |

The default local origins are `http://localhost:3000` for the web app and
`http://localhost:3001` for the API. Configure the API's `CORS_ORIGIN` to match
the web origin. See the [API environment example](../api/.env.example).

## Development

Run these commands from the repository root:

```powershell
pnpm install
pnpm dev:web
```

Start the API in a separate terminal with `pnpm dev:api`, then open
[http://localhost:3000](http://localhost:3000).

## Application areas

- **Home and search** — browse recommendations and search tracks, artists, and
  albums.
- **Playback** — control the queue, lyrics, Now Playing view, and available
  artwork/video display modes.
- **Library and playlists** — manage liked tracks and history; create, edit,
  pin, play, and import playlists.
- **Account and settings** — authenticate with Neon Auth, complete a profile,
  manage profile imagery, and clear listening history.

## Progressive Web App

The app publishes its install metadata through `src/app/manifest.ts`; icons are
in `public/icons/` and the service worker is `public/sw.js`. The install button
uses the browser's native install prompt when available and provides platform
instructions when it is not.

## Deploy to Vercel

The web app is a Next.js App Router application. Create a separate Vercel
project for the web workspace, alongside the API project, and configure:

| Vercel setting   | Value       |
| ---------------- | ----------- |
| Root Directory   | `web`       |
| Framework Preset | Next.js     |
| Build Command    | `pnpm build` |
| Output Directory | Leave blank |

Vercel detects Next.js automatically. The `web` root directory selects this
workspace package while Vercel uses the repository's pnpm workspace and lock
file.

Add these variables to the Vercel web project's Production environment (and
Preview environments if you use preview deployments):

| Variable                  | Value/purpose                          |
| ------------------------- | -------------------------------------- |
| `NEXT_PUBLIC_API_URL`     | API Vercel URL ending in `/api/v1`     |
| `NEXT_PUBLIC_APP_URL`     | Deployed web app origin                |
| `NEON_AUTH_BASE_URL`      | Neon Auth base URL                     |
| `NEON_AUTH_COOKIE_SECRET` | Private secret, at least 32 characters |

After assigning the web project's production domain, set the API project's
`CORS_ORIGIN` to that exact origin and add the origin to Neon Auth's allowed
origins and redirect URLs. Do not include a trailing slash in the origin.
Configure Google OAuth's redirect URI using the callback URL shown by Neon
Auth. Do not upload `web/.env.local`; configure environment variables in
Vercel.

## Package scripts

| Command                                  | Description                             |
| ---------------------------------------- | --------------------------------------- |
| `pnpm --filter @justmusic/web dev`       | Start Next.js in development mode       |
| `pnpm --filter @justmusic/web build`     | Create a production build               |
| `pnpm --filter @justmusic/web start`     | Serve the production build              |
| `pnpm --filter @justmusic/web typecheck` | Generate route types and run TypeScript |
| `pnpm --filter @justmusic/web lint`      | Run ESLint                              |
