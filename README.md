# GeoAttend

GeoAttend is an open-source geofenced attendance web application. It lets an organization define an approved attendance location, then allows users to mark attendance only when their browser GPS position is inside that saved geofence.

The current app includes a landing page, a working MVP dashboard, OpenStreetMap geofence display, server-side attendance validation, duplicate check-in prevention, and CSV export.

## Features

- Browser-based attendance check-in
- Saved office geofence validation
- GPS accuracy limit of 20 meters
- Server-side distance calculation
- Admin-configurable attendance window
- Duplicate successful attendance prevention per user/location/day
- Admin location creation flow
- Attendance records and CSV export
- Supabase-ready schema with RLS policies
- Local in-memory demo fallback when Supabase is not configured

## Tech stack

- Next.js
- React
- Tailwind CSS
- Leaflet and OpenStreetMap
- Supabase-ready PostgreSQL backend

## Getting started

```bash
npm install
npm run dev
```

Open:

- Landing page: `http://127.0.0.1:3000/`
- App demo: `http://127.0.0.1:3000/app`

## Environment

Copy `.env.example` to `.env.local` and fill in Supabase values when you are ready to connect a real backend.

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

Without these values, GeoAttend runs with local in-memory demo data.

## Database setup

Run `supabase/schema.sql` in your Supabase SQL editor.

The schema creates:

- `profiles`
- `locations`
- `attendance`
- `attendance_with_details`
- RLS policies
- One-successful-attendance-per-day unique index

## Attendance rules

Attendance is approved only when:

- The selected location is active
- The attendance window is open
- GPS accuracy is `<= 20m`
- User distance from the saved geofence center is within the location radius
- The user has not already marked successful attendance for that location today

Final validation is done by `POST /api/attendance/mark`.

## Deployment

See `docs/DEPLOYMENT.md`.

## Open-source roadmap

- Replace demo user with full Supabase Auth session handling
- Add user and role management screens
- Add location edit/deactivate API routes
- Add automated tests for geofence validation
- Add deployment guide with screenshots

## License

MIT
