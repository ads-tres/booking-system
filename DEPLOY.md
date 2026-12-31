# Put the app online

About 20 minutes. You need your Supabase project, and a free Vercel account
(sign up with GitHub at vercel.com). Do the steps in this order.

## 1. Update the database

In the Supabase dashboard, open **SQL Editor > New query**.

1. Paste `supabase/check-setup.sql` and run it. It only reads.
2. For each row that says MISSING, paste that file and run it, from top to bottom.
3. Run the check again. Every row should say OK.

Running a file twice does no harm. Supabase may show an error, but nothing is lost.

## 2. Let owners sign up

Supabase's own email service only sends to members of your Supabase team, so real
owners would never get their confirmation email.

- **To start testing:** in **Authentication**, open the settings of the **Email** sign-in
  method and turn off **Confirm email**. Owners then log in right after signing up.
- **Later:** connect an email service (custom SMTP), then turn it on again.

## 3. Put the code on main

Vercel puts the `main` branch online, so merge the open pull request first.

## 4. Create the site on Vercel

1. In Vercel, choose **Add New > Project** and import `booking-system` from GitHub.
2. Under **Environment Variables**, add these two. In Supabase, the **Connect** button
   shows both values.

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | the project URL, `https://....supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the **publishable** key, `sb_publishable_...` |

   Never use a key that starts with `sb_secret_`. It would let every visitor read and
   change everything. The build refuses it.
3. Press **Deploy**. If it fails with "Supabase settings: ...", the message says which
   value to correct.

## 5. Move the site close to the database

Vercel runs in Washington, D.C. unless you change it, and every page asks the database
several questions. When the two are far apart, every page is slow.

1. In Supabase, find your project's region in the project settings.
2. In Vercel, open the project's **Settings > Functions** and choose the matching region:

   | Supabase | Vercel |
   |---|---|
   | Frankfurt `eu-central-1` | `fra1` |
   | Ireland `eu-west-1` | `dub1` |
   | London `eu-west-2` | `lhr1` |
   | Paris `eu-west-3` | `cdg1` |
   | Stockholm `eu-north-1` | `arn1` |
   | Mumbai `ap-south-1` | `bom1` |
   | Singapore `ap-southeast-1` | `sin1` |
   | North Virginia `us-east-1` | `iad1` (already the default) |

3. Open **Deployments** and redeploy the latest one. The change only applies after that.

## 6. Tell Supabase the address

In Supabase, open **Authentication > URL Configuration**:

- **Site URL:** `https://your-site.vercel.app`
- **Redirect URLs:** add `https://your-site.vercel.app/**`

## 7. Try it on your phone

1. Sign up as an owner, create a business, add a service.
2. Open the booking link in a private window and book a time.
3. Back in the dashboard, check the booking is there, then cancel it.
4. In the private window, reload the confirmation page. It should say it was cancelled.

From now on, every change merged into `main` goes online by itself. Database changes do
not: run new files from `supabase/migrations` yourself, before merging.

## Before real businesses depend on it

- **Vercel's free plan is for personal, non-commercial use.** Move to a paid plan before
  you charge money, and ask Vercel if you are unsure about a free trial with businesses.
- **Supabase pauses free projects** after about a week with very little use. The data is
  kept and you can restore the project in the dashboard, but until then the site is down.
- **Forgotten passwords:** there is no "Forgot password" page yet. It needs the email
  service from step 2.
- **New bookings:** owners only see them by opening the dashboard. An alert is planned.
