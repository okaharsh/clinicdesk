# ClinicDesk

Premium React + Vite appointment and practice management platform.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`.

## Supabase setup

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL editor.
3. Create exactly one doctor account in Authentication → Users. No public registration is provided.
4. Keep the service-role key out of this repository and frontend.

The public booking RPC and patient lookup RPC enforce secure server-side validation. RLS keeps direct patient and appointment access restricted to the authenticated doctor account.
