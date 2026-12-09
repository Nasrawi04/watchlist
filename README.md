# MyScreenFolio

Your screen portfolio. Track everything you watch, rate it properly, curate it, and share it with friends. MyScreenFolio (MSF) is a tracker for **TV shows, movies, anime and cartoons**: a detailed scoring system, episode and season ratings, a diary, lists and notes, privacy controls for everything you share, and a full social side — followers and friends, encrypted messages, episode chats, Movie Nights, challenges, polls and medals.

It's an installable Progressive Web App with no framework and no build step.

**Stack:** Vanilla HTML / CSS / JS · Supabase (PostgreSQL, Auth, Realtime, Storage) · TMDB + AniList APIs · Cloudinary · GitHub Pages

---

## Highlights

- Multi-user app with Supabase Auth and Row Level Security on every table
- **Customisable Home**: widgets you pick, order and size, saved to your account
- One Library for TV · Movies · Anime · Cartoons with Watching / Watched / Watchlist / Dropped tabs, progress cards, rewatches and To Be Continued
- Detailed ratings: core, bonus and animation criteria with a weighted final score
- Episode and season ratings, season and episode pages, charts and an Episodes hub
- A **Diary** of every watch: Timeline, Day, Week, Month and Year views
- Discover: a featured hero, trending, picks for your taste, Browse, "Top rated on MSF" and your TV schedule
- Lists, notes (with spoiler flags), a comments hub per title, reactions and replies
- **Who can see it:** Anyone / Friends / Private link for lists and notes; Anyone / Friends / Only me for each title; private accounts
- **Social:** followers and friends, activity, compare, Blend, Movie Night, challenges, polls, Episode Chat and **end-to-end encrypted Messages**
- Official challenges, medals, an Achievement Cabinet and a profile **Showcase**
- Live notifications with filters and per-type sharing switches
- **Export Studio** (PDF, images, AI-ready Markdown, CSV, Letterboxd CSV, full backup) and **Import** from Letterboxd, IMDb, MyAnimeList, AniList and more
- One colour system (`css/theme.css`) for light and dark, checked for contrast and colour blindness, the same in Safari, Chrome and Edge
- 15 languages, right-to-left support, offline page, installable on phones and desktops

---

## Features

### Home (`index.html`, `js/home.js`)

- A greeting with your name (a handwritten **Signature** style by default, or **Simple**), what you're on and your watchlist count, plus a TMDB search box.
- **Widgets** — pick which ones show, drag their order and choose a size (S / M / L) in **Customize**; the layout is saved to your account (and kept on the device so it shows instantly):
  - Continue watching · Also in progress · At a glance · Friends activity · Pick for me · Recently rated · From your watchlist · Waiting on new episodes · Score spread · Discover · This week · Medal progress · Year goal · Top Favorites · Recent notes · Recommended for you · Recently viewed · On this day
- Presets: **Default**, **Binge mode**, **Social** and **Minimal**.
- A new account's first visit says "Welcome"; after that it's Good morning / afternoon / evening / night.

### Library & tracking

- **Library** (`library.html`) plus the four type pages (TV Shows, Movies, Anime, Cartoons), all drawn by one renderer (`js/library-view.js`).
- An **At a glance** band (average score, episodes, movie time, rated 9+, score breakdown, by type, recently finished) and a **Rating fingerprint** of your averages per category.
- Status tabs: **Watching** · **Watched** · **Watchlist** · **Dropped**, with Sort, Filter, grid / list views and a saved default sort per tab.
  - **Up Next** and **Taking a Break** inside Watching.
  - **To Be Continued:** a show you're caught up on that's still airing. When a new episode airs it shows in Up next with **Start** — nothing is saved until you press it, so friends aren't told you "started watching".
  - **Dropped:** where you stopped ("Dropped at S2 · E4"), the score is greyed and never counts toward averages or rankings, and **Pick Back Up** returns it to Watching.
- Progress cards with − / S·E / + and pause; the S·E label opens the episode panel.
- Exact watched date and time, rewatch tracking with a badge, and **Pick for me** (a random title from your watchlist, and why).
- Anime and Cartoons can be a Movie or a Show; TV and Movies can switch on an Animation Quality rating.

### Ratings

- Each title is rated across **core** criteria, optional **bonus** criteria and an optional **Animation Quality**, from 0.0 to 10.0 in 0.5 steps (`js/rate-form.js`: a 10-segment bar per criterion — click, drag or use the keyboard).
  - **Core:** Story & Plot · Acting / Voice Acting · Character Development · Writing & Dialogue · World Building · Pacing & Consistency · Cinematography & Visuals · Ending & Payoff · Enjoyment
  - **Bonus:** Music & Soundtrack · Emotional Impact · Main Character vs Villain Dynamics · Rewatchability · Plot Twist Quality · Funny · Bingeable · Horror
  - **Anime / cartoons** get their own set: Voice Acting, Character Designs, Animation Quality, Action Choreography and more.
- **Final score:** 70% the core average + 20% Enjoyment + 10% the bonus average (with no bonus ratings, Enjoyment counts 30%).
- **Keep it calibrated:** while rating, similar titles show their scores and how far they are from yours.
- **Ratings curve** (`js/rating-curve.js`) on every profile: five bars (0–2 … 8–10); click one to open **`ratings.html`**, every title scored in that range with the full Library tools.

### Titles, seasons & episodes

- **A title** opens as a side panel on desktop or a full page (`item.html` for your entries, `title.html` for any TMDB title): backdrop hero (your own poster, backdrop and framing when it's in your library), your score ring or **Will you like it?**, MSF · TMDB · Friends tiles, Where to Watch, Trailer, Recommend.
- Tabs: Overview · Episodes (shows) · Cast & crew · Community, plus Info · Ratings · Review · **Comments** for your own entries — one Comments hub holds every comment around a title.
- **Edit page** (`detail.html`): the title's full page in edit mode — poster and backdrop pickers with **framing** for desktop, phone and Library card, Info · Ratings · Review · Progress, a leave guard and Undo for Delete.
- **Season pages** (`season.html`) and **Episode pages** (`episode.html`) look like the title page: Up next, Rate season, Mark season watched, the season chart, every episode with All · Unwatched · Your top.
- **Person pages** (`person.html`, `js/person-page.js`): one page for actors, directors, writers and crew — Overview (best titles, frequent collaborators), Filmography with Sort & Filter by decade, Photos, About.

### Episodes & Diary

- **Episodes hub** (`episodes.html`, `js/episodes-home.js`): find any show, your rated shows with progress strips, your best episodes, how you score and **Shows to rate**. Each show gets its own page with the chart, Rate next and Compare.
- **Episode chart export** (`js/ep-chart.js`): a shareable chart card — seasons × episodes coloured by score, your stats — Square, Story, Wide or A4, dark or light, your scores, TMDB's or the community's.
- **Diary** (`diary.html`): every watch, in five views — Timeline (each episode its own row), Day, Week, Month (a poster calendar) and Year. A **Set dates** page fixes watches with no date (per season, same day, or not sure).
- **On this day:** what you finished on this date in earlier years.

### Discover (`discover.html`, `browse.html`, `discover-list.html`)

- A **featured hero** (the top of Trending This Week, rotating the top five), Also trending, **For your taste** (from your 9.0+ ratings), Browse by list, Top rated on MSF and **Your TV** (a release schedule for what you watch).
- **Browse**: filter all of TMDB and see results as standard cards or Filmography-style rows.
- Discover lists with a cinematic header, grid / list view and infinite scroll.

### Lists, notes & comments

- **Lists** (`lists.html`, `list-view.html`): Mine / Friends / Community; ranked lists or **Collections** (by your score or your own order), a 5-poster cover, forkable, **collaborative** with invite links, and their own page with a backdrop header. Lists from the official account carry an **Official** tag.
- **Notes** (`notes.html`): notes of up to 500 words with spoiler flags; Mine / Friends / Community; a pinned or latest featured note; 👍 / 👎 reactions and replies.
- **Who can view** (lists and notes): **Anyone**, **Friends** or **Private link**. Community feeds only show Anyone.
- **Favourites & lowlights** per title: favourite character, episode and season, and least favourite ones.

### Profiles & medals

- **One profile layout** for you, a friend and a visitor (`profile.html`, `profile-view.html`; old `user.html?u=` links redirect): a backdrop header with your photo (a circle or a poster), quote, Followers · Following · Friends, taste-match ring and the stats you choose.
- Overview: **Top Favorites**, Top 5 by category (Movies, TV, Anime, Cartoons, Actors, Directors), Library summary, Ratings curve and your entertainment identity. Tabs for Library, Lists, Notes, Episodes and **Showcase**.
- **Showcase** (`js/showcase.js`, `js/showcase-studio.js`): a lit stage of up to 9 medals — Spotlight, Shelves or Medal rail layouts, finishes, lighting and background picture.
- **Achievement Cabinet** (`cabinet.html`): every medal with its story (`js/medal-card.js`), progress to the next level, tabs and locked medals.
- **Medals** are drawn in code (`js/medals.js`):
  - friends' challenges: ribbon medals (gold, silver, bronze);
  - official challenges: a scene in a wreath, the same for every finisher (in your team's colours for team challenges);
  - **achievements**: 12 ladders (titles, episodes, ratings, hours, shows finished, anime, cartoons, genres, lists, notes, challenges) from bronze to green;
  - the **MSF Member** medal, dated the day you joined.

### Social (`friends.html` and the Social pages)

One Social tab bar — **People** · **Together** · **Messages** — on desktop, and a section sheet on phones.

- **People:**
  - **Friends** (`friends.html`, `js/follows.js`): follow people; when you follow each other you're friends. **Private accounts** accept followers one at a time. Search, requests, suggestions and taste match.
  - **Activity** (`activity.html`): what friends watched and rated, with episodes, notes and lists.
  - **Compare** (`compare.html`): one friend at a time — your ratings side by side, a match ring and season averages.
  - **Blend** (`blend.html`): several friends' picks you'll all enjoy; Surprise us; save as a list; start a Movie Night.
- **Together:**
  - **Movie Night** (`movie-night.html`): invite friends, add titles (several movies a night), vote, lock in a lineup, a date and reminder, then **After the movie**: everyone's scores and a group score.
  - **Challenges** (`challenges.html`): goals like "10 horror movies in October" with type, genre and dates; up to 100 friends; a live leaderboard and medals. Featured · Friends · Ended.
  - **Polls** (`polls.html`): text or title options, comments, closed after 7 days.
  - **Episode Chat** (`episode-chat.html`): a friends-only, spoiler-safe thread per episode that unlocks when your progress reaches it.
- **Messages** (`messages.html`): private chats with friends, **encrypted on your device** (`js/msg-keys.js`, libsodium). Each account has a key pair whose private key is stored on the server only in a locked form (Argon2id from your password); an optional **Message lock** passcode (`js/pin-pad.js`). Recommend titles, lists or "watched" moments right in a chat.

### Official challenges & spotlights

- **Official account** (`msf_official`): only admins can make an account official; only it can create official challenges and official lists.
- **Official challenges** are open to everyone, with a description, medal and either a **set list** (titles can be marked "Already watched OK") or anything that fits a type / genre. Hidden until 7 days before they start, then Coming soon, then Live. **Teams** let finishers pick a side.
- **"Let me choose" challenges:** when you mark a title Watched during one, a "Does this count?" popup lets you tick it.
- **Spotlights** (`js/spotlights.js`): a popup that advertises an official challenge on Home until you join or it ends.

### Notifications (`notifications.html`)

- A bell panel and a full page, live through Supabase Realtime.
- Filters (All · For you · Friends' activity, plus Watched · Watchlist · Notes · Ratings · Lists), grouped Today · Yesterday · This week · Earlier; a friend's watchlist adds in a day become one row.
- **Quiet the noise:** group watchlist adds, friends' activity, new episodes & releases.
- **Activity Sharing** (Settings → Notifications): a switch for each thing friends can be told about — started watching, episodes, finished, rated, wrote a note, added to watchlist, dropped, made a list, posted a poll — each with **Hide from…** or **Only send to…**. Enforced in the database.

### Privacy

- **Titles:** **Anyone** (default), **Friends** or **Only me**, set from the Ratings or Info panel or the Edit page. Your own hidden titles show a small lock.
- Hidden titles disappear everywhere for people who can't see them — profile, stats, Top 10s, activity, Movie Night, feeds, episode ratings and notes — with no hint anything is hidden. They still count anonymously toward community scores.
- **Private accounts**, blocked people, who can see your followers and friends, and a signed-in devices list.
- Signed-out visitors only read the public columns of a profile.
- All of it is checked by Row Level Security, including restrictive rules that stop a stray "anyone can read" rule from leaking hidden rows.

### Export & import

- **Export** (`export.html`) and its **Export Studio** (`export-studio.html`, `js/export-studio.js`) — What (everything watched, watchlist, currently watching, picked titles, any list, a single title, your **Taste Profile**, a **Year in Review**, one show's episode ratings) → Format (PDF with the site's fonts and colours, Image, **For an AI** Markdown, CSV, **Letterboxd CSV**, full JSON backup) → Options, with a live preview, recent setups and ready-made exports. Images (`js/export-image.js`) share Create Card's design — Dark, Light or Cinematic, the lead title's backdrop, score rings and footer: your top 10 (story or square), your taste (Entertainment identity, averages, highest rated, genres, spread) and three Year in Review slides.
- **Import** (Settings → Data, `js/settings-import.js`): Letterboxd (ZIP or CSV), IMDb (CSV), MyAnimeList (XML), AniList (username), Word, text, pasted lists or any CSV with titles — matched to TMDB, previewed, and saved only when you confirm. The file never leaves your device.
- **Create Card:** Ratings, Notes and Discover cards for a title, as a phone Wallpaper (1080 × 1920) or an A4 page (PNG or PDF), in Dark, Light or Backdrop. Uses the score ring, the backdrop picked on the Edit page and the note exactly as written; notes always fit on one card (smaller text, shortened at a sentence only if needed); the Discover card has no score and shows the director / creator and cast with photos; spoiler cover; Friends-only / Private notes stay off unless turned on. Copy, Share and Save.

### Settings (`settings.html`)

- One page per section — **You** (My Profile, Account, Data), **Safety** (Privacy, Security), **App** (Notifications, Preferences, Appearance) — with search (`/`).
- Profile photo from an upload or a **poster**, shown as a circle or a poster; username with a live availability check; a share link with a QR code.
- Theme **Light · Dark · System**, language, episodes, region and the screensaver.
- **My uploads** lists every picture you uploaded yourself.

### Admin & safety (`admin.html`)

- Admins only (`app_admins`): dashboard, member pages (stats, flags, ban / unban, delete, rename, Make official), the official challenges archive.
- **Word filter:** offensive words are starred out in posts and blocked in usernames; reserved names are blocked too.
- **Reports** (`js/report.js`), flags and **picture checks** (borderline uploads go to a review queue), language requests and rate limits.

---

## Design system

- **Colours:** one source of truth, **`css/theme.css`** — a palette (Forest Green `#1F4D33`, Warm Ivory `#F3EEDC`, Antique Gold `#C5A15B`) and ~80 named tokens (`--surface-card`, `--text-muted`, `--action-primary-bg`…), each with a dark value (default, Deep Forest page `#04130A`) and a light value (Ivory). Nothing else in the code writes its own colours, except named artwork palettes (medals, shelf finishes, category tiles, exported images). The full table and the rules are in `docs/palette/theme-tokens.md`.
  - **Gold acts, Forest locates:** primary buttons and switches are gold (bronze in light mode); selected, active and brand fills are Forest Green.
  - **Accessible:** every text colour reaches 4.5:1 on its background (reading text 7:1), controls 3:1, and colours are checked for colour blindness; status always has an icon and a word, never colour alone.
  - **Same in every browser:** native controls, date pickers, autofill, selection and focus all take the theme's colours, and Chrome / Edge don't auto-darken the site.
  - Future movie themes only need to override values in `theme.css`.
- **Fonts:** Oswald (titles), Manrope (text), Bebas Neue (numbers), plus Damion for your name on Home — all bundled in `fonts/` (OFL).
- **Layout:** borders rather than shadows, `--radius-sm` buttons, the standard item card (`.msf-card`) everywhere a title is shown, and shared building blocks (side panels / full pages, the confirm, ⋯ menus, toasts, Sort & Filter, empty states, loading skeletons).
- **Styles:** `css/style.css` (the shared system, numbered § sections) plus page files: `discover.css`, `title.css`, `profile.css`, `showcase.css`, `social.css`, `messages.css`, `settings.css`.

### Navigation

- **Desktop (1200px and up):** one bar — logo · Home · Discover · Library ▾ · Social ▾ · You ▾ · search · Add · Messages · Notifications · avatar. Menus open in one panel under it.
- **Phones and tablets:** a top bar (logo or ‹ Back, the page name, search, notifications, avatar) and a bottom bar — Home · Discover · Library · Social · You — where Library, Social and You open a **section sheet**, and the round **+** creates (add a title, note, list or poll).

### Site-wide

- **Languages:** English plus Arabic, Chinese, Croatian, French, German, Hindi, Italian, Japanese, Persian, Portuguese, Russian, Spanish, Turkish and Urdu (`js/lang/*.json`). Right-to-left is supported, and the language follows the account.
- **Loading skeletons** (`mssSkeleton`): each page shows its own layout with shimmering placeholders, sized like last time, so nothing jumps.
- **Emoji picker** on laptops and desktops (Ctrl + ; or the smiley in any text box).
- **Accessibility:** labelled controls, visible focus, keyboard support in panels and pickers, reduced-motion support.
- **Keyboard shortcuts:** `N` add, `/` search, `Esc` close.
- Little extras: Easter eggs tied to some titles, and a screensaver.

### PWA

- Installable on iOS, Android and desktop, with an offline page (`offline.html`).
- The service worker (`sw.js`) fetches the site's own pages, scripts and styles **network-first** (so you always get the live version, with the cached copy offline), and caches posters and fonts first. Supabase is always network-only.
- Bump `CACHE_VERSION` in `sw.js` with every release.

---

## File structure

```
/
├── index.html                Home (widgets)
├── library.html · tv-shows.html · movies.html · anime.html · cartoons.html   Library + type pages
├── item.html · detail.html   A title in your library · its Edit page
├── title.html · season.html · episode.html   Any TMDB title · season · episode
├── person.html               Cast / crew page
├── episodes.html · diary.html · ratings.html   Episodes hub · Diary · titles in one score range
├── discover.html · browse.html · discover-list.html   Discover
├── lists.html · list-view.html · notes.html   Lists · one list · Notes
├── friends.html · activity.html · compare.html · blend.html   Social: People
├── movie-night.html · challenges.html · polls.html · episode-chat.html   Social: Together
├── messages.html             Encrypted messages
├── notifications.html · cabinet.html · export.html · export-studio.html   Notifications · Achievement Cabinet · Export
├── profile.html · profile-view.html · user.html   Your profile · anyone's profile · old link (redirects)
├── settings.html · admin.html · login.html · offline.html · 404.html
├── manifest.json · sw.js · icons/
├── css/
│   ├── theme.css             Colours — the source of truth (palette + tokens, light / dark)
│   ├── style.css             The shared design system
│   └── discover · title · profile · showcase · social · messages · settings · fonts .css
├── js/
│   ├── config.js             Supabase, constants, icons, shared helpers, skeletons, emoji, theme switch
│   ├── db.js · nav.js · shell-search.js · panel.js   Data layer · shell + nav · search · panels / full pages / ⋯ menus
│   ├── i18n.js · lang/       Translations
│   ├── home.js · on-this-day.js · pick.js · splash.js · folio-cards.js   Home, guest splash
│   ├── library-view.js · rewatch.js · sort-filter.js · date-range.js
│   ├── title-view.js · title-page.js · show-pages.js · info-popup.js · rate-form.js · note-popup.js
│   ├── backdrop-picker.js · backdrop-tools.js   Poster / backdrop pickers and framing
│   ├── person-page.js · discover-home.js · discover-categories.js · discover-results.js · browse.js · tv-schedule.js
│   ├── episodes-home.js · episode-ratings.js · ep-chart.js · episode-chat.js · diary.js · diary-views.js
│   ├── list-popup.js · list-actions.js · list-studio.js
│   ├── profile-v2.js · profile-tabs.js · profile-stats.js · rating-curve.js · taste-profile.js · year-review.js
│   ├── showcase.js · showcase-studio.js · medal-card.js · medals.js · spotlights.js · challenges.js
│   ├── social-core.js · social-nav.js · social.js · follows.js · movie-night.js
│   ├── messages.js · msg-keys.js · pin-pad.js   Encrypted Messages
│   ├── notif-settings.js · settings-nav.js · settings-import.js · settings-uploads.js · qr.js · report.js
│   ├── export-studio.js · export.js · export-formats.js · export-image.js · create-card.js
│   ├── easter-egg.js · screensaver.js · emoji-data.js
│   └── vendor/               Supabase, jsPDF, pdf.js, libsodium, fflate, TensorFlow.js + NSFWJS (picture checks)
├── fonts/                    Oswald, Manrope, Bebas Neue, Damion (OFL) — also embedded in PDFs
├── supabase/functions/       Edge Functions — tmdb (TMDB middleman) · cloudinary-sign (signed uploads)
├── sql/                      Numbered migrations 001 → 133 (+ 999 maintenance queries)
└── docs/                     redesign-backlog.md (decisions + run at launch) · palette/theme-tokens.md · help-guide/ (every feature must be in Help & Guides)
```

---

## Tech stack

- **Frontend:** vanilla HTML5, CSS3 and JavaScript (ES2020+). No framework, no build step.
- **Backend:** Supabase — PostgreSQL with RLS, Auth, Realtime and Storage (avatars). Logic lives in `SECURITY DEFINER` RPC functions.
- **Data:** TMDB (titles, people, episodes) and AniList (anime).
- **Images:** Cloudinary (posters, signed uploads), Supabase Storage (avatars).
- **Server code:** two Supabase Edge Functions (Deno) that hold the TMDB and Cloudinary secrets.
- **In the browser:** jsPDF and pdf.js (Export Studio), libsodium (message encryption), fflate (ZIP import), TensorFlow.js + NSFWJS (picture checks before upload).
- **Icons:** an inline SVG set in `config.js`.
- **Hosting:** GitHub Pages, or any static server.

---

## Setup

1. Create a Supabase project.
2. In the SQL Editor, run every file in `sql/` **in number order**, from `001` to `133`. Each file lists what it needs at the top. Skip `999`; it's maintenance queries only. (For the live site, a few migrations are held back until launch — see "Run at launch" in `docs/redesign-backlog.md`.)
3. Add your Supabase URL and anon key in `js/config.js` (the anon key is meant to be public — Row Level Security protects the data).
4. Deploy the two Edge Functions in `supabase/functions/` and add their secrets (see **API keys** below). No TMDB or Cloudinary keys go in the site's files.
5. Serve the folder — for example `python3 -m http.server 8080`, or VS Code's Live Server — and create an account. TMDB only answers the addresses listed in the `tmdb` function's `ALLOWED_ORIGINS`, so add your local address there to see posters while developing.
6. Make yourself an admin:
   ```sql
   insert into app_admins (user_id) select id from profiles where username = 'you';
   ```

New tables must get explicit grants in the same migration that creates them (Supabase stopped adding them automatically for new tables from Oct 30, 2026).

---

## API keys

No secret key is in the site's files — anything in a browser can be read by its visitors.

- **Supabase anon key** (`js/config.js`): public by design; Row Level Security on every table decides what anyone can read or change. The `service_role` key must never be in the site.
- **TMDB** goes through the `tmdb` Edge Function (`supabase/functions/tmdb`): the site calls `<SUPABASE_URL>/functions/v1/tmdb/<TMDB path>` and the function adds the key (secret `TMDB_KEY`). It only answers your own site's addresses (secret `ALLOWED_ORIGINS`), only GET requests to TMDB's read-only areas, and limits how often one visitor can call it. Deployed with JWT verification off (guests browse too).
- **Cloudinary** poster uploads are signed by the `cloudinary-sign` Edge Function (secrets `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`): only signed-in users get a signature, uploads go to `msf/posters/<user id>` and must be jpg / png / webp.

---

## Database (main tables)

- **Profiles & entries:**
  - `profiles`: username, name, bio, avatar, language, favourites, `is_official`, privacy and layout settings (`profile_layout`, `home_layout`, `sort_defaults`, `pinned_note_id`…)
  - `entries`: every tracked title, with ratings, scores, progress, runtime, notes, TMDB link, dates, `visibility` and `note_visibility`
  - `diary_watches`: each watch with its date; `entry_private_notes`: the text of Friends / Private notes
- **Lists, notes, comments & reactions:** `favorite_lists` (with `visibility`), collaborators, reactions, `comments`, `note_replies`, `list_replies`, plus private-link tokens
- **Episodes:** `episode_ratings`, season ratings and fan favourites
- **People & notifications:** follows / friendships with follow requests for private accounts, blocks, `notifications` (Realtime), `activity_prefs` + `activity_pref_exceptions` (Activity Sharing)
- **Social:** polls and recommendations with replies, `episode_chat`, `movie_nights` with members / options / votes / lineup, `challenges`, `challenge_members`, `challenge_titles`
- **Messages:** chats and messages stored only as ciphertext, and each account's public key plus its locked private key
- **Medals:** `user_badges` (challenge, official, achievement and member medals) and `spotlight_views`; the profile Showcase
- **Admin & safety:** `app_admins`, `blocked_words`, `moderation_flags`, reports, `banned_users`, `picture_reviews`, language requests and rate limits

**Security:**
- Row Level Security is on everywhere.
- Most social data is reachable only through RPCs that check friendship or membership.
- Rate limits are applied to anything people post.

---

## Working on MSF

- The redesign happens on the `redesign` branch (`main` is the pre-redesign baseline). Decisions made along the way and the migrations held back until launch are in **`docs/redesign-backlog.md`**.
- Colours only come from `css/theme.css`; check a new colour's contrast and colour-blind readability before using it (steps in `docs/palette/theme-tokens.md`).
- Test every change on desktop and phone, in light and dark, and in **Safari as well as Chrome**.

---

*Built by **Mohammad Rahimi** & **Narimaan Samani***
