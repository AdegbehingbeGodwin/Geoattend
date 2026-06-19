# Deployment

GeoAttend can run as a local demo without Supabase, but production deployment should use Supabase and HTTPS.

## 1. Create Supabase project

1. Create a Supabase project.
2. Open the SQL editor.
3. Run `supabase/schema.sql`.
4. Create at least one admin profile and one office location.

## 2. Configure Vercel

Create a Vercel project from this repository.

Add these environment variables:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

`SUPABASE_SERVICE_ROLE_KEY` must stay server-only. Do not expose it in client code.

## 3. Deploy

```bash
npm run build
```

Then deploy through Vercel.

## 4. Production checks

- App is served over HTTPS
- Browser asks for location permission
- Office geofence is saved by an admin
- Attendance window is configured by an admin
- User GPS is checked against the saved office geofence
- Poor GPS accuracy above 20m is rejected
- A second successful check-in for the same location/day is rejected as duplicate

## 5. Known MVP limits

- Demo auth is still local until Supabase Auth is connected to the UI.
- Advanced spoofing detection is not included.
- Offline mode is not included.
- QR code verification is intentionally excluded from V1.
