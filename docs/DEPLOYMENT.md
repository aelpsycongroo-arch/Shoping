# Deployment

## 1. Supabase

The `shoping` project (`qkvcqgrfaltfjilzvays`, Seoul) already exists with every migration applied, so skip steps 1 and 2 for it. They are for a second environment.

1. Create a project. Singapore, Tokyo or Seoul are the nearest regions to Mongolia.
2. Apply the migrations:

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_REF
   npx supabase db push
   ```

   Do not run `supabase config push`: the config file holds localhost URLs.
3. **Authentication → URL configuration**: site URL `https://your-domain`, redirect URL `https://your-domain/**`.
4. **Authentication → Email**: keep "confirm email" on, set the minimum password length to 8, and connect your own SMTP service. Supabase's built-in sender is only meant for testing.
5. Google sign-in (optional): create an OAuth client in Google Cloud, enable Google under **Providers**, then set `NEXT_PUBLIC_GOOGLE_AUTH=true`.
6. Run the security and performance advisors. Warnings that signed-in users can call `SECURITY DEFINER` functions are expected: those functions are the app's only way to change orders, and each checks the caller itself.

## 2. Vercel

1. Import the GitHub repository. No build settings need changing.
2. Add the variables from `.env.example`. `NEXT_PUBLIC_SITE_URL` must be the final https address: QPay callbacks and email links use it. Mark every key without `NEXT_PUBLIC_` as sensitive.
3. Use a separate Supabase project for preview deployments, so tests never touch real orders.
4. Set the function region close to the database.
5. `vercel.json` checks missed QPay payments once a day (04:17 in Ulaanbaatar), because Vercel's free plan rejects anything more frequent. On a paid plan with QPay switched on, change the schedule to `17 * * * *` for an hourly check. Each run looks back three days. Assistant requests may run for up to 300 seconds; check your plan allows that.

## 3. First setup

Register, make yourself administrator with the SQL in the [README](../README.md#first-administrator), then follow the list on `/admin`.

## 4. Before taking real money

- [ ] Order something small yourself: link, agent price, bank transfer, purchase, cargo, delivery, refund
- [ ] QPay: run sandbox payment, lost callback and refund before switching `QPAY_BASE_URL` to production
- [ ] Each marketplace provider: compare ten products by hand before trusting its prices
- [ ] Have a native speaker proofread the Mongolian text in `src/lib/i18n`
- [ ] Publish terms, a privacy notice and a refund policy, reviewed by a Mongolian lawyer
- [ ] Turn on database backups and an alert for errors in the Vercel logs

## Updating

Apply migrations before deploying code that needs them. Migrations only move forward: undo one by adding another.
