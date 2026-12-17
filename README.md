# Daily Gratitude

A mobile-friendly shared gratitude journal. The original `Daily Gratitude.xlsx` is preserved; the web app lives alongside it.

## Set up the shared app

1. Create a project at [supabase.com](https://supabase.com).
2. In the Supabase SQL Editor, run the contents of [`supabase.sql`](supabase.sql). This enables `pg_cron`, removes any already-expired entries, and schedules a daily cleanup.
3. In Supabase **Authentication → Settings**, enable anonymous sign-ins. You can turn off regular public sign-ups; the app uses an automatic anonymous session instead.
4. From **Project Settings → API**, copy the project URL and the public `anon` key into `config.js`. The anon key is intended for browser use; **never** use a `service_role` key in this app.
5. Publish the repository with GitHub Pages (or another static web host) and send the site URL to the four people. Opening it creates an anonymous session automatically; no email or password is required.

Anyone with the URL can view and post to the journal, including anyone it is forwarded to. This link is not private or limited to four people. Each browser keeps its own anonymous identity, and that identity can write one entry per UTC day and update its entry for that day. Clearing browser data or switching browsers creates a new identity. Supabase row-level security protects entries from unauthenticated database access, but does not restrict access to people who have the site URL.

Entries are deleted from the live database at **00:00 UTC each day**. The app uses UTC as the shared day boundary and only shows the current UTC day's entries. The SQL also removes entries from earlier UTC dates when first set up. This daily row deletion prevents old entries from staying in the live tables; it does not necessarily erase copies in Supabase backups, which follow Supabase's backup retention settings.

## Run locally

After configuring `config.js`, serve this directory with any static file server and open its URL in a browser. Opening `index.html` directly as a `file://` URL is not supported by Supabase authentication.

## Notes

- The journal shows entries for the current UTC calendar day, shared consistently across time zones.
- The database is shared, so the group can sign in from different phones and computers.
- This is a static front end; Supabase handles authentication and data storage.
