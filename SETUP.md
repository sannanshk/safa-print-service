# SAFA PRINT SERVICE — Supabase setup

## Included
- `index.html`: existing Aadhaar PVC tool behind login.
- Admin panel: create operators, view operators, activate/deactivate.
- Operator login: access to the original PVC tool.
- `supabase-schema.sql`: profiles table and RLS policies.
- `supabase/functions/create-operator/index.ts`: secure operator account creation.

## Setup order
1. Create/open your Supabase project.
2. In Authentication > Users, create your own admin user with email and password.
3. Open SQL Editor and run `supabase-schema.sql`. Before running, replace `admin@example.com` with the admin email you created.
4. In Project Settings > API, copy the Project URL and anon/public key. Put them into `index.html`:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   Never put the `service_role` key in HTML.
5. Install Supabase CLI and log in from your computer.
6. From this package folder, link the project and deploy:
   - `supabase link --project-ref YOUR_PROJECT_ID`
   - `supabase secrets set SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY`
   - `supabase functions deploy create-operator`
   Supabase provides `SUPABASE_URL` automatically to Edge Functions.
7. Test admin login, create an operator, sign out, and test operator login.

## Security notes
- The service-role key belongs only in Supabase Edge Function secrets, never in browser code or GitHub.
- The Aadhaar PDF and card images are still processed in the browser by the existing tool; this integration does not upload them to Supabase.
- Keep the Supabase project and Edge Function secrets private.
- GitHub Pages deployment can be done later, as requested.

## Important
This package is prepared for your Supabase project, but it is not connected until you insert your project's URL and anon key, run the SQL, and deploy the Edge Function.
