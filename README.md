# RENOVA

Renovacija, ali pametnije.

The production Next.js application is in the repository root (app/, lib/, and package.json). The earlier recovered source snapshot is retained under src/src/ for reference.

## Required environment variables

- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY (Supabase publishable key)

## Development

Run npm install, then npm run dev.

The app connects to Supabase Auth and the RENOVA projects, quotes, updates, and messaging tables. AI image generation is not yet enabled.