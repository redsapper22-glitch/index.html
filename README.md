# Daily Gratitude

A mobile-friendly shared gratitude journal. The original `Daily Gratitude.xlsx` is preserved; the web app lives alongside it.

## Set up the shared app

1. Create a project at [supabase.com](https://supabase.com).
2. In the Supabase SQL Editor, run the contents of [`supabase.sql`](supabase.sql). This enables daily cleanup at midnight UTC and removes any older posts already in the database.
3. In Supabase **Authentication → Settings**, enable anonymous sign-ins. You can turn off regular public sign-ups; the app uses an automatic anonymous session instead.
4. From **Project Settings → API**, copy the project URL and the public `anon` key into `config.js`. The anon key is intended for browser use; **never** use a `service_role` key in this app.
5. Publish the repository with GitHub Pages (or another static web host) and send the site URL to the four people. Opening it creates an anonymous session automatically; no email or password is required.

Anyone with the URL can view and post to the journal, including anyone it is forwarded to. This link is not private or limited to four people. Each browser keeps its own anonymous identity, and that identity can write one entry per UTC day and update its entry for that day. Clearing browser data or switching browsers creates a new identity. Supabase row-level security protects entries from unauthenticated database access, but does not restrict access to people who have the site URL.

Posts stay in the live database through the UTC day and are automatically deleted at **00:00 UTC**. The app displays only the current UTC day's posts. Deleted rows may still exist in Supabase backups according to its backup retention settings.

If you already applied the earlier SQL version for manual deletion, run [`supabase-manual-clear-migration.sql`](supabase-manual-clear-migration.sql) in the Supabase SQL Editor. It removes the manual delete permission and schedules the automatic cleanup. Do not rerun `supabase.sql` on an existing database.

## Run locally

After configuring `config.js`, serve this directory with any static file server and open its URL in a browser. Opening `index.html` directly as a `file://` URL is not supported by Supabase authentication.

## Notes

- The journal shows entries for the current UTC calendar day, shared consistently across time zones.
- The database is shared, so the group can sign in from different phones and computers.
- This is a static front end; Supabase handles authentication and data storage.
