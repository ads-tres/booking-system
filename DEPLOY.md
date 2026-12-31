# Put the app online

About 20 minutes. You need your Supabase project, and a free Vercel account
(sign up with GitHub at vercel.com). Do the steps in this order.

## 1. Update the database

In the Supabase dashboard, open **SQL Editor > New query**.

1. Open [`supabase/setup.sql`](supabase/setup.sql) on GitHub and tap **Copy raw file**.
2. Paste it and press **Run**. If Supabase warns about the query, confirm it.
3. Every row in the result should say OK.

It only adds what is missing and keeps all data, so you can run it again at any time. If it
shows an error instead, nothing was changed.

## 2. Let owners sign up

Supabase's own email service only sends to members of your Supabase team, so real
owners would never get their confirmation email.

- **To start testing:** in **Authentication**, open the settings of the **Email** sign-in
  method and turn off **Confirm email**. Owners then log in right after signing up.
- **Later:** connect an email service (step 9), then turn it on again.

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

## 8. Turn on Telegram alerts

Owners can get a Telegram message as soon as a customer books. It is free.

1. In Telegram, open **@BotFather** (with the blue check mark) and send `/newbot`. Choose a
   name, for example "Qetero", and a username that ends in `bot`.
2. BotFather answers with a token like `123456:ABC...`. Treat it like a password: whoever
   has it controls the bot. Don't put it in the code or in a chat.
3. In Vercel, open **Settings > Environment Variables** and add `TELEGRAM_BOT_TOKEN` with
   that token. Then redeploy.
4. On your phone, open **Settings** in the dashboard, tap **Connect Telegram**, then
   **Start** in Telegram. The bot should answer "Connected".
5. Book a time as a customer. The message should arrive within a few seconds.

Each owner does step 4 once. There is nothing else to set up at Telegram.

If Settings says it could not reach Telegram, check the token, and check that
**Automatically expose System Environment Variables** is on in Vercel under
**Settings > Environment Variables**. If you ever replace the token, owners must connect
again.

## 9. Send emails, so owners can reset their password

Until this is done, "Forgot your password?" tells owners that the email could not be sent.
A Gmail account is enough to start with. Owners see its address, so create a new one for
the business instead of using your own.

1. In that Google account, turn on **2-Step Verification**. Then create an **app password**
   at myaccount.google.com/apppasswords. Treat it like a password.
2. In Supabase, open **Authentication > Emails > SMTP Settings** and turn on custom SMTP:

   | Field | Value |
   |---|---|
   | Sender email | the Gmail address |
   | Sender name | Qetero |
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Username | the Gmail address |
   | Password | the app password |

3. In **Authentication > Emails**, open the **Reset password** template and replace its
   link with this one:

   ```html
   <a href="{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}">Choose a new password</a>
   ```

   Don't skip this. Supabase's own link only works in the browser that asked for it, so it
   fails when the email opens in another app or on another phone.
4. Try it: tap **Forgot your password?** on the login page, and open the email on a
   different phone or computer. If no email comes, look in the spam folder, then in
   Supabase under **Logs > Auth**.

When you have your own domain, use an email service that sends from it. Such emails are
less likely to end up in spam. If the service offers link tracking, turn it off, because
it changes the links.

---

From now on, every change merged into `main` goes online by itself. Database changes do
not: when a change adds a file to `supabase/migrations`, run `supabase/setup.sql` again
before merging.

## Before real businesses depend on it

- **Vercel's free plan is for personal, non-commercial use.** Move to a paid plan before
  you charge money, and ask Vercel if you are unsure about a free trial with businesses.
- **Supabase pauses free projects** after about a week with very little use. The data is
  kept and you can restore the project in the dashboard, but until then the site is down.
- **Forgotten passwords** can only be reset after step 9.
- **Telegram alerts** hold the customer's name and phone number, so those pass through
  Telegram. If a message can't be delivered, the booking is still on the dashboard.
