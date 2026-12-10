# PestX

Website for PestX — termite inspections, termite treatment and pest control across Greater Brisbane.

One static page (`index.html`) with its photos in `i/` and the Inter font in `fonts/`, plus two small serverless functions in `api/` that hold booking requests for PestX Flow. No build step: Vercel serves the folder as it is.

## Before going live

- Replace the placeholder phone numbers and email in `index.html` (search for `BIZ=`).
- The photos are licensed stock placeholders; swap in your own job photos when you have them.

## Bookings and PestX Flow

The booking form posts to `/api/book`, which stores each request (and up to four photos) in a private Vercel Blob store. PestX Flow collects them from `/api/inbox` and files each one as a customer, a site and a scheduled job.

It needs two things on the Vercel project:

- a **private Blob store** connected to the project (this provides `BLOB_READ_WRITE_TOKEN`);
- an `INBOX_KEY` environment variable — the connection code PestX Flow presents. Keep it secret.

If the store or the endpoint is unavailable, the form falls back to sending the request from the customer's own Messages or Mail, as before. Requests are kept for 180 days.
