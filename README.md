# Photo Store 365

Photo viewer and organiser. Hierarchy: **Project → Album → Set → Photos**.
A set is (for now) a local folder of images.

Stack: Vite + React + TypeScript, Tailwind, TanStack Query, Supabase (auth + Postgres).
Target hosting: Cloudflare Pages (static SPA; `public/_redirects` handles client routes).

## Setup

```sh
npm install
cp .env.example .env.local   # fill in the Supabase URL + publishable key
npm run dev                  # http://localhost:5173
```

Supabase auth: magic link. Site URL / redirect URL must include `http://localhost:5173`.

## Database

Migrations live in `supabase/migrations`. The CLI is linked to the remote project.

```sh
npx supabase migration new <name>   # create a migration
npm run db:push                     # apply to the remote project
npm run db:types                    # regenerate src/lib/database.types.ts
```

All tables have RLS: users only see their own rows. Child rows must belong to the same
user as their parent (enforced by trigger).

## Local folders

Uses the File System Access API, so **Chrome or Edge** are required. Browsers never expose real
paths: the folder you pick is stored as a handle in IndexedDB *on that device*, and the path text
saved in Supabase is a label. On another device/browser a set shows its cached data and asks you to
locate the folder again.

- Supported formats: JPEG, PNG, WebP, GIF, AVIF, BMP. Top-level files only (no subfolders yet).
- Scanning a set upserts one `photos` row per file and marks vanished files `missing`.
- Thumbnails are generated in the browser and cached in IndexedDB.
