# Metroball Winnipeg — League Website

A complete website for the Metroball Winnipeg Filipino Intertown Basketball League, with an **Admin page** for managing everything. It's plain HTML, CSS and JavaScript, with no build step and nothing to install.

## What's in the folder

```
metroball/
├── index.html        Home: hero, latest scores, next games, standings, news
├── schedule.html     Schedule and results (filter by season and team)
├── standings.html    Standings by division or overall, calculated automatically
├── teams.html        Team cards. Click one to see its roster and next game
├── stats.html        League leaders and a sortable player stats table
├── gallery.html      Photo gallery with albums and a full-size viewer
├── register.html     Team Registration, Team League Interest and Player Interest forms
├── admin.html        ← ADMIN PAGE (password protected)
├── css/style.css     Website styling
├── css/admin.css     Admin page styling
├── js/data.js        All league data (made by the Admin page)
├── js/store.js       Loads the data (shared by the site and admin)
├── js/main.js        Builds the public pages
├── js/admin.js       Admin page logic. The ADMIN PASSWORD is set at the top
├── js/forms.js       The three registration forms (fields and wording)
├── google-apps-script/registrations.gs   Paste into your Google Sheet (see Registration forms)
├── images/gallery/   Gallery photos (added by the Admin page)
├── images/sponsors/  Sponsor logos (added by the Admin page)
└── images/           Logo and icons
```

## Using the Admin page

Go to **yoursite.com/admin.html**. There's also a small "Admin" link in the footer.

**Default password: `metroball2026`.** Change it by editing `ADMIN_PASSWORD` at the top of `js/admin.js`.

What you can do there:

| Tab | What you can do |
|---|---|
| **Seasons** | Add a season, rename it, set dates, choose which season is current, delete old ones |
| **Divisions** | Add or rename divisions, assign teams, set how many playoff spots there are |
| **Teams & Rosters** | Add a team, change its name, abbreviation, colour or division, add players to a roster, move players between teams, delete a team |
| **Players & Stats** | Add and edit players, see season totals (added up from every game), open any player's game log and fix a game's stats |
| **Games & Scores** | Add, edit or delete games, set each game's **location**, enter final scores, enter each game's **player stats (box score)**, or auto-generate a full round-robin schedule |
| **Gallery** | Add photos (many at once, or by dragging them in), group them into albums, add captions, delete photos |
| **Sponsors** | Add sponsor logos and website links for the home page band, change their order, feature or hide them |
| **News** | Post, edit or delete news stories |
| **Registrations** | See, update and export team registrations, team interest and player interest, and add them to the league |
| **League Settings** | League name, contact info, venue, social links |

Everything saves automatically as you type.

### Selecting several things at once

Games, players (including free agents), teams, news posts, seasons and divisions all have **checkboxes**. Tick the box at the top of a list to select everything in it, or tick one box and then **Shift-click** another to select everything between them.

When something is selected, an action bar appears at the bottom of the screen:

- **Games:** delete, clear scores, clear player stats, set week, set date, set location
- **Players / free agents:** delete, or move to a team (or make them free agents)
- **Teams:** delete, or set their division
- **Photos:** delete, or move to an album
- **Sponsors:** delete, show or hide
- **News, seasons, divisions:** delete

You're always asked to confirm before anything is deleted.

### Game locations

Each game has a **Location** box in **Games & Scores** (and in the Add a game form and the schedule generator). Places you've already used are suggested as you type. If you leave it empty, the game uses the **Venue** from League Settings. On the website, every game shows its location with a link that opens it in Google Maps.

### Gallery and sponsors

**Gallery:** open **🖼️ Gallery**, type an album name (for example "Week 5 · Oct 18"), then click **Choose photos** or drag photos onto the box. Big photos are made smaller automatically (up to 1600 pixels wide), and location data from phones is removed. Add captions under each photo if you like. Visitors see the newest photos first on the **Gallery** page, can filter by album, and can tap a photo to see it full size.

**Sponsors:** open **🤝 Sponsors**, type the sponsor's name and website, choose their logo file, and click **Add sponsor**. A PNG logo with a clear background looks best. Use the ↑ ↓ buttons to change the order, tick **Featured** for a bigger logo, or untick **Show** to hide one without deleting it. The **Our Sponsors** band on the home page only appears when at least one sponsor is shown.

New photos and logos are kept in your browser until you publish, so you can preview them on the website right away. When you publish:
- **One-click Publish** uploads the new images to GitHub for you, and removes images you've deleted.
- **Publishing by hand:** the download becomes a **.zip** with `js/data.js` and the new images. Unzip it and upload its `js` and `images` folders to your host.

> Publish from the same browser you added the photos in. A backup (.json) holds the photo list but not photos that haven't been published yet.

### Entering player stats (game by game)

Stats are entered **for each game**, and the website adds up season totals and averages automatically.

1. Go to **Games & Scores** and click **📋 Stats** next to the game. (Or go to **Players & Stats → Enter stats for a game**.)
2. Both teams' rosters appear. Type each player's **PTS, REB, AST and 3PM**. A player is ticked ✓ as "played" as soon as you type a number. Leave players who didn't play unticked.
3. Click **Save stats**, or **Save + use points as final score** to set the game's score from the players' points.

To fix a mistake later, click **✓ Edit stats** on that game, or open the player's **Game log** in Players & Stats.

On the website, visitors can click **Box score** on any final game, and click any player's name to see their game-by-game log.

### Publishing your changes

Admin changes are first saved **in your own browser only**. You'll see a yellow "previewing" bar on the website while you have unpublished changes. You can publish in two ways.

#### Option A: One-click Publish (recommended)

Set this up once, and from then on you just press **🚀 Publish now** in the admin page. The live site updates by itself within about 1–2 minutes.

**1. Put the site on GitHub (free)**
- Create an account at github.com.
- Click **+ → New repository**, name it (e.g. `metroball`), make it **Public**, and click **Create**.
- Click **"uploading an existing file"**, drag in **everything inside** the `metroball` folder (`index.html` must be at the top level, not inside a subfolder), and click **Commit changes**.

**2. Turn on hosting from GitHub (choose one)**
- **GitHub Pages:** in the repository, go to **Settings → Pages → Branch: `main`, folder `/ (root)` → Save**. Your site will be at `https://YOUR-USERNAME.github.io/metroball/`.
- **or Netlify:** at app.netlify.com, choose **Add new site → Import an existing project → GitHub**, then pick the repository. Leave the build settings empty and deploy. This also lets you add a custom domain like metroballwpg.ca easily.

Either way, the site rebuilds automatically every time `js/data.js` changes on GitHub.

**3. Create an access token so the admin page can publish**
- Go to GitHub → your profile picture → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
- Name: `Metroball admin`. Expiration: up to 1 year.
- **Repository access → Only select repositories →** your `metroball` repository.
- **Permissions → Repository permissions → Contents → Read and write.**
- Click **Generate token** and copy it (it starts with `github_pat_`).

**4. Connect the admin page**
- Open `admin.html` on your live site, log in, and go to **Dashboard & Publish**.
- Fill in your GitHub username, the repository name, the branch (`main`) and the path (`js/data.js`), then paste the token.
- Click **Connect & test**. When it says Connected, you're done.

From now on: make changes, then press **Publish now**.

> 🔒 The token is saved only in the browser where you entered it. It's never put on the website. If you use another computer, connect it there too. If you think the token has leaked, delete it on GitHub and make a new one. When it expires, make a new one and reconnect.

#### Option B: By hand (no GitHub needed)

1. In **Dashboard & Publish**, click **Download data.js**.
2. Upload that file into the `js/` folder on your web host, replacing the old `data.js`.
3. Refresh the site.

Use **Save backup** now and then to keep a copy of your data. You can bring it back with **Import**.

> **Tip:** do your admin work on one computer and in one browser. Changes saved in one browser don't appear in another until you publish.

> **Security note:** the admin password is a simple lock that keeps casual visitors out. Publishing needs either your GitHub token (stored only on your computer) or access to your web host, so nobody can change your public site just by opening the admin page.

## Registration forms

The **Register** page has three forms, copied from your Cognito forms:

| Form | What it collects |
|---|---|
| **Team Registration** | 3 steps: team info (name, division, province/region, captain, manager, sponsor) → roster (5–15 players: name, jersey #, Homegrown / Reg. Player / Import, province/region of origin, year of birth) → eligibility confirmations and captain/manager approval |
| **Team League Interest** | Team name, province/region, captain/manager name, phone, email, division |
| **Player Interest** | Player name, email or Facebook Messenger, year of birth, division, disclaimer |

The forms check entries before sending. For example, they catch two players with the same jersey number, fewer than five Homegrown players, or more than three Imports on a Collegiate 22U team. Progress is saved in the visitor's browser until they submit. Link straight to a form with `register.html?form=team`, `?form=interest` or `?form=player`.

### Where sign-ups go: your Google Sheet (free, set up once)

Sign-ups are saved in a Google Sheet that you own. The Admin page reads that sheet, so you can see, update and export every sign-up there.

1. Go to **sheets.google.com** and create a blank sheet named `Metroball Registrations`.
2. In the sheet, click **Extensions → Apps Script**. Delete the code that's there and paste in everything from `google-apps-script/registrations.gs`.
3. At the top of the script, change `ADMIN_KEY` from `CHANGE-ME` to a long secret (for example 20+ random letters and numbers). Make this change only in Google's editor; don't put your real key in the copy on your website. You can also set `NOTIFY_EMAIL` to get an email for every new sign-up.
4. Click **Save**, then **Deploy → New deployment**. Click the ⚙️ next to "Select type" and choose **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy**. Google will ask you to allow access to your sheet, so click through and allow it. (If you see "Google hasn't verified this app", click **Advanced → Go to … (unsafe)**. It's your own script.)
5. Copy the **Web app URL** (it ends in `/exec`).
6. In the Admin page, open **📝 Registrations**, paste the URL and your admin key, and click **Connect & test**.
7. Press **Publish** so the website's forms start sending to your sheet.

The sheet gets a tab for each form, plus a **Team Rosters** tab with one row per player.

> If you edit the script later, use **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. This keeps the same URL.

### Fees and opening/closing registration (📝 Registrations)

**Registration fees:** add, edit or delete prices. Each fee has a name, who it's for (teams, players, or everyone), an amount, and optional **start** and **end** dates. A fee shows on the Register page only between its dates, both days included. For example, set "Full team — early bird, $1,200, ends Jan 31" and "Full team — regular, $1,400, starts Feb 1", and the price changes by itself on Feb 1. Upcoming prices are listed as "Starts …". The fee shown when someone signs up is saved with their sign-up.

**Open or close registration:**
- **🔒 Close all registrations** turns every form off at once. **🔓 Reopen registration** turns them back on.
- **Opens on / Closes after** dates open and close registration by themselves, with no need to publish on the day.
- **Message while closed** is what visitors see instead of the forms (for example "Season 6 is full. Spring registration opens March 1."). The home page's "Got Next?" banner follows the same setting.
- The three checkboxes choose which forms show while registration is open.

As always, press **Publish** after changing these so the website gets them.

### Managing sign-ups in the Admin page (📝 Registrations)

- Switch between the three forms. Search, and filter by status.
- **View** a sign-up to see every answer, plus the full roster for team registrations.
- Set a **status** for each sign-up: New, Contacted, Approved, Waitlist, Declined or Added to league. Statuses are saved in the sheet.
- **Add to league** creates the team and its whole roster in Teams & Rosters. For player interest, it adds the player as a free agent.
- **Export:** a CSV of the form you're viewing (with any filters applied), a **Rosters CSV** with one row per player, or **Everything (Excel)** with every form plus rosters in one workbook. You can also open the Google Sheet and use **File → Download**.
- **Form settings:** change the season name shown on the forms, the division list, and the minimum and maximum roster size.

> 🔒 The admin key is stored only in the browser where you entered it, just like the GitHub token. Visitors can send sign-ups, but only someone with the key can read them.

Without a Google Sheet connected, the forms fall back to a Formspree URL (**League Settings → Registration form endpoint**), and otherwise to opening the visitor's email app. Neither of these fallbacks shows sign-ups in the Admin page.


## Putting it online (free)

- **Netlify Drop:** go to app.netlify.com/drop and drag in the whole `metroball` folder. To publish changes later, drag the folder in again with the new `data.js` inside it.
- **GitHub Pages:** upload the files to a GitHub repository, then go to Settings → Pages. To update, upload the new `js/data.js`.
- **Any web host:** upload everything to `public_html`. To update, replace `js/data.js`.

To preview it on your own computer, double-click `index.html`.

> The teams, players, scores and fees included are sample content. Replace them with your real league info in the Admin page.
