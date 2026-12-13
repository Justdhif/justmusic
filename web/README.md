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

## Deploy to Netlify

The web app is a Next.js App Router application. Netlify supports it through
its OpenNext adapter, which is automatically detected; do not add a separate
Next.js runtime plugin. The deployment settings are in
[`netlify.toml`](./netlify.toml).

Create a separate Netlify site for this workspace package and configure:

| Netlify setting   | Value                                |
| ----------------- | ------------------------------------ |
| Base directory    | Leave blank (repository root)        |
| Package directory | `web`                                |
| Build command     | `pnpm --filter @justmusic/web build` |
| Publish directory | `web/.next`                          |

These settings let Netlify use the root `pnpm-lock.yaml` while building only
the web workspace. Set the package directory to `web` in Netlify's site
settings.

Add these variables to the Netlify site environment before building:

| Variable                  | Value/purpose                               |
| ------------------------- | ------------------------------------------- |
| `NEXT_PUBLIC_API_URL`     | Vercel API URL ending in `/api/v1`          |
| `NEXT_PUBLIC_APP_URL`     | Deployed Netlify site origin                |
| `NEON_AUTH_BASE_URL`      | Neon Auth base URL                          |
| `NEON_AUTH_COOKIE_SECRET` | Private secret for the web auth integration |

After the site has a Netlify URL, set the API's `CORS_ORIGIN` to that exact
origin and add it to the allowed origins and redirect URLs in Neon Auth. Do
not upload `web/.env.local`; configure environment variables in Netlify.

## Package scripts

| Command                                  | Description                             |
| ---------------------------------------- | --------------------------------------- |
| `pnpm --filter @justmusic/web dev`       | Start Next.js in development mode       |
| `pnpm --filter @justmusic/web build`     | Create a production build               |
| `pnpm --filter @justmusic/web start`     | Serve the production build              |
| `pnpm --filter @justmusic/web typecheck` | Generate route types and run TypeScript |
| `pnpm --filter @justmusic/web lint`      | Run ESLint                              |
