# Setup guide

From nothing to a live app that parents can install. About an hour the first time. You'll create three free accounts: GitHub (the code), Supabase (data and sign-in) and Netlify (hosting). The AI feature also needs an Anthropic API key, which is billed per use.

## 1. Put the code on GitHub

1. Sign up at github.com if you don't have an account.
2. Create a new repository called `little-hands-art-studio`. Choose **Public** if you want interviewers to see it.
3. Upload this project's files to it. The repository's empty-page instructions include **uploading an existing file**: drag the project folder in, leaving out `node_modules` and `dist`.

## 2. Create the database (Supabase)

1. Sign up at supabase.com and click **New project**. Pick a region near you and save the database password somewhere safe.
2. When it's ready, open **SQL Editor → New query**. Paste all of `supabase/migrations/0001_init.sql` and click **Run**.
3. Make yourself the teacher. In a new query, run this with your own email, in lowercase:
   ```sql
   insert into teachers values ('you@example.com');
   ```
4. Open **Project Settings → API** and keep the tab open. You'll need the **Project URL** and the **anon public** key in step 3.

## 3. Put the app online (Netlify)

1. Sign up at netlify.com with your GitHub account.
2. Add a new project and choose to import an existing project from GitHub. Pick `little-hands-art-studio`.
3. Check the build settings: build command `npm run build`, publish directory `dist`.
4. Under **Environment variables**, add:
   - `VITE_SUPABASE_URL`: the Project URL from step 2.4
   - `VITE_SUPABASE_ANON_KEY`: the anon public key from step 2.4
5. Deploy. When it finishes, copy your site's address, such as `https://little-hands-art-studio.netlify.app`.
6. Back in Supabase, open **Authentication → URL Configuration**. Set **Site URL** to that address, and add it under **Redirect URLs**. Sign-in links will then open your app.

Netlify's free plan allows commercial use, which matters for a real studio. (Vercel's free Hobby plan is for non-commercial use only.)

Open the address and sign in with your teacher email. You'll see the teacher view, empty for now.

## 4. Turn on plain-English updates

This needs an Anthropic API key and the Supabase command-line tool. Run these in a terminal, in the project folder.

1. Get a key at console.anthropic.com (**API Keys → Create Key**). API use is billed separately from a Claude subscription. Each update is one short request.
2. Deploy the function and store the key:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF     # the id in your Supabase project URL
   npx supabase functions deploy ai-update
   npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
   npx supabase secrets set STUDIO_TIMEZONE=America/Los_Angeles
   ```

Without this step, everything else works. The "Tell Claude what happened" box shows an error explaining the key isn't set up.

## 5. Bring over your records

1. Save the old app's records as `data/ledger-export.json`. The `data` folder is git-ignored, so it never goes to GitHub.
2. Run:
   ```bash
   npm install
   npm run import:ledger -- data/ledger-export.json > import.sql
   ```
3. Paste `import.sql` into the Supabase SQL Editor and click **Run**. It's safe to run again.
4. In the app, check **Settings → Class times** and each student's class. A weekday that had no time in the old app gets 6:00 PM to edit.

## 6. Add families

In **Families**, add each parent's name, their email, and their children. Brothers and sisters go on one family. Tell parents to open your app's address and sign in with that email.

## 7. Install on a phone

- **iPhone (Safari):** tap Share, then **Add to Home Screen**.
- **Android (Chrome):** tap ⋮, then **Install app** or **Add to Home screen**.

## Good to know

- **Free plans have limits.** Supabase may pause a free project after a period of inactivity. Check their current plan details, and open the app at least weekly.
- **Backups:** Supabase's dashboard can export tables as CSV. Do it now and then.
- **Updates:** change the code on GitHub and Netlify redeploys automatically.
