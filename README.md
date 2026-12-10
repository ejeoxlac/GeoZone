# GeoZone

GeoZone is a public, open map editor for creating, editing, and splitting work
zones anywhere in the world, with GeoJSON import and export. It is designed to
run entirely in the browser.

The first milestone provides the world map, four free OpenFreeMap basemaps, and
English, Spanish, and Portuguese UI. Polygon editing and project tools are being
built in later milestones.

## Run locally

Requirements: Node.js 24 LTS and pnpm 11.

```sh
pnpm install
pnpm dev
```

Open the local URL printed by Vite. Check the production build with:

```sh
pnpm lint
pnpm build
pnpm preview
```

## Deploy to GitHub Pages

Push to the `main` branch to run `.github/workflows/deploy.yml`. In the
repository settings, set Pages' build and deployment source to **GitHub
Actions**. The workflow builds with the repository's subpath automatically, so
no repository name is hardcoded in the Vite config.

To test a subpath build locally:

```sh
# PowerShell
$env:VITE_BASE = '/your-repository/'
pnpm build
```

```sh
# Bash
VITE_BASE=/your-repository/ pnpm build
```

## Basemaps

The basemap list and style URLs are maintained in
`src/config/basemaps.ts`. Edit that file to change or replace a provider; the
display names come from the typed dictionaries in `src/i18n/`.

## Privacy and project data

GeoZone has no backend, accounts, analytics, or API keys. Project data is
designed to stay in the user's browser in IndexedDB and is not uploaded to a
server. This map-first milestone does not yet save project records; browser
storage and backup tools will be added in later milestones.
