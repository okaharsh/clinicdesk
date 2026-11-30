# ClinicDesk

- React 19, Vite, JavaScript, React Router.
- Supabase is required for persistence and authentication.
- Never expose service-role credentials in frontend code.
- Patient routes require no authentication.
- Admin routes are protected by Supabase Auth and RLS.
- Keep patient and admin layouts separate.
- Preserve modular components and the existing src structure.
