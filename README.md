# WNTD

Wishlists that keep the surprise. Save gift ideas from any shop, share one link, and let friends reserve gifts without an account.

Strategy (features, free vs premium, scraping approach): [WNTD: Product & Scraping Strategy](https://claude.ai/artifact/D19q1RKLA7fYcnjAi5sqWW).

## Layout

| Path | What |
| --- | --- |
| `apps/web` | Angular 22 app: SSR for shared list pages, PWA with an Android share target |
| `apps/extension` | Manifest V3 extension (Chrome + Firefox): reads the open product page and saves it |
| `packages/extractor` | Shared parser: JSON-LD, microdata, OpenGraph, Shopify JSON, URL canonicalising |
| `supabase` | Postgres schema + RLS, RPCs, `resolve-url` edge function, seed data, database tests |

## Run it locally

Needs Node 22+ and Docker Desktop.

```powershell
npm install
npx supabase start          # first run downloads images; prints the API URL and publishable key
npx supabase status         # shows them again
```

The real environment files are git-ignored. Create yours from the examples:

```powershell
Copy-Item apps/web/src/environments/environment.example.ts apps/web/src/environments/environment.ts
Copy-Item apps/web/src/environments/environment.prod.example.ts apps/web/src/environments/environment.prod.ts
```

Put the publishable key into `environment.ts`, then:

```powershell
npm run web                 # http://localhost:4200
npm run fn:serve            # resolve-url edge function, in a second terminal
```

Seed accounts are listed at the top of `supabase/seed.sql`. A shared demo list is at `/l/demo-birthday`.
Emails (magic links) go to the local mail catcher at http://127.0.0.1:54324.

## Emails

Guests who reserve without an account get a confirmation email with their cancel link. The web app calls the `reserve-item` edge function, which runs the `reserve_item()` RPC as the caller and then sends the email.

- **Locally** emails go to Mailpit at http://127.0.0.1:54324. No setup needed.
- **In production** set the secrets from `supabase/functions/.env.example` (a [Resend](https://resend.com) API key, the sender address and the site URL), then deploy:

```powershell
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy reserve-item --no-verify-jwt
npx supabase functions deploy resolve-url
```

`reserve-item` runs without the gateway's JWT check because guests have no account; it never uses the service role to reserve, only to read the reservation back for the email.

## Tests

```powershell
npm test                    # extractor unit tests
npx supabase test db        # surprise mode, privacy and reservation rules
```

## Extension

```powershell
$env:WNTD_SUPABASE_KEY = "<publishable key>"; npm run build:extension
```

Load `apps/extension/dist` unpacked at `chrome://extensions` (Developer mode), or as a temporary add-on at `about:debugging` in Firefox.

## Changing the extractor

The edge function can only import files under `supabase/functions`, so it uses a copy. After editing `packages/extractor/src`, run:

```powershell
npm run sync:supabase -w @wntd/extractor
```

## How surprise mode is enforced

Owners have no read access to the `reservations` table. They read their list through `get_list_for_editor()`, which returns only a reservation count while surprise mode is on and the list is not archived. Givers use `get_shared_list()`, which shows what is taken but never who reserved it or the delivery address. Anyone with the share link can see reserved status, so an owner who opens their own link signed out will see it too; that is the same trade-off Listy makes.

## Not built yet

Billing (Stripe), Secret Santa, price alerts, follower digests, guest confirmation emails, AI extraction, native apps. See the roadmap in the strategy doc.
