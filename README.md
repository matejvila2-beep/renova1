# RENOVA

Renovacija, ali pametnije.

Next.js app for the RENOVA renovation platform. The application source is in `src/src`.

## Required environment variables

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase publishable key)

## Development

```bash
cd src/src
npm install
npm run dev
```

The app uses Supabase Auth and the RENOVA project, quote, update and messaging tables.