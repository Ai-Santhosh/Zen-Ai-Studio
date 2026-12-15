# Zen-Ai-Studio

A game-based lab for a 2-day "LLMs with Python" workshop. Students run an AI consultancy and solve 12 company problems, 6 on each day. Students sign up, their progress is saved, and the mentor follows the class live at `/teacher`.

Plain HTML, CSS and JavaScript. The server part runs on Cloudflare Pages with a D1 database. No packages to install.

## Try it on your computer

You need [Node.js](https://nodejs.org) 22.13 or newer.

```bash
node dev.mjs
```

- Students: http://localhost:4180
- Mentor: http://localhost:4180/teacher, with the key `local-teacher-key`

## Host it in your own Cloudflare account

The free plan is enough to start. You need a GitHub account and a Cloudflare account.

1. **Copy the code.** Press **Fork** at the top of this GitHub page. Keep the branch `regular-html`.
2. **Make the database.** In Cloudflare, open **Storage & databases**, then **D1**, and create a database called `zen-ai-studio`. Leave it empty: the app makes its own tables.
3. **Make the site.** Open **Workers & Pages**, create a **Pages** project (not a Worker), connect GitHub and pick your copy. Use these settings:

   | Setting | Value |
   |---|---|
   | Production branch | `regular-html` |
   | Framework preset | None |
   | Build command | `mkdir -p site && cp -R index.html teacher.html assets css js site/` |
   | Build output directory | `site` |

4. **Connect the database.** In the project, open **Settings**, then **Bindings**, and add a **D1 database**. The variable name must be `DB`. Choose the `zen-ai-studio` database.
5. **Set the mentor key.** In **Settings**, then **Variables and secrets**, add a **Secret** called `TEACHER_KEY`. Choose your own key of 12 characters or more, and keep it private.
6. **Publish again.** In **Deployments**, open the menu on the newest one and choose **Retry deployment**. Steps 4 and 5 only start working after this.

## Check that it works

- Open your site, create an account and take the first company, Swiggy. Refresh: your work should still be there.
- Open `/teacher` on your site and type your key. You should see that account.
- Remove the test account: click the name, then **Remove student**.

| You see | Do this |
|---|---|
| "Accounts are not set up yet" | Check step 4: the name must be exactly `DB`. Then do step 6 |
| "The dashboard is not set up yet" | Check step 5: the key needs 12 characters or more. Then do step 6 |
| "Wrong teacher key" | The key you typed is not the one saved in Cloudflare |

## What opens when

Companies open one by one. Day 2 opens at 9:00 am Indian time on the day after a student starts, once Day 1 is finished. On `/teacher` the mentor can open more for the class or for one student, and can open all 12 companies to look around.

## Tests

```bash
node tests/accounts.test.mjs
node tests/kinds.test.mjs
node tests/engine.test.mjs
```

## Disclaimer

The company names are used for education purposes only. Zen-Ai-Studio is not associated with, endorsed by or affiliated with these companies. All policies, customers and figures are made up.
