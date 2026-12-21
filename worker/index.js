/* ══════════════════════════════════════════
   worker/index.js — MyScreenFolio's edge worker (Cloudflare Workers static assets)

   The site is plain files (wrangler.jsonc › assets); this only runs for the addresses in run_worker_first:
     /                    → index.html (the files are served exactly as named, html_handling "none")
     /title.html?type=movie|tv&id=N
     /person.html?id=N    → the same page, with its real name, description, picture, canonical address and
                            schema.org data written into the HTML — for link previews (WhatsApp, iMessage, X…)
                            and search engines that don't run the page's JavaScript. The page itself is unchanged:
                            its scripts still load everything as before. An id TMDB doesn't know → the page with 404.
     /profile-view.html?id=…|u=…
     /list-view.html?list=…
                          → a member's profile or list, with a link preview of what a signed-out visitor can already see
                            there (asked as a signed-out visitor, so every privacy rule applies): name, @username, photo
                            or backdrop, and a short line. A private account: name, @username, photo only. A list nobody
                            signed out can see (Friends, Only me, link-only) or a profile that isn't there → the plain
                            page, untouched. These pages stay out of search engines (their noindex is kept, no schema.org).
     /discover-list.html?list=KEY
                          → a Discover list (Top 250 Movies, Trending This Week…) with its own name and description (discover-lists.js);
                            no KEY (the copy the service worker keeps for every list), one it doesn't know, or the personal "Recommended for You" → the plain page
     /sitemap-titles.xml  → popular and top-rated movies and shows, for search engines (refreshed daily)

   Data: public TMDB details through the site's own tmdb Edge Function (the TMDB key stays in Supabase), and for
   profiles / lists the public anon key's view of the database — the same for everyone, so safe to cache (briefly).
   Nothing is written. Settings (wrangler.jsonc › vars): SITE (the public address), SUPABASE_URL, SUPABASE_ANON_KEY.
══════════════════════════════════════════ */

import DISCOVER_LISTS from './discover-lists.js';

const DAY = 86400;
const IMG = 'https://image.tmdb.org/t/p/';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
    try {
      if (url.pathname === '/') return env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
      if (url.pathname === '/title.html') return await subjectPage(request, env, ctx, 'title');
      if (url.pathname === '/person.html') return await subjectPage(request, env, ctx, 'person');
      if (url.pathname === '/profile-view.html') return await profilePage(request, env, ctx);
      if (url.pathname === '/list-view.html') return await listPage(request, env, ctx);
      if (url.pathname === '/discover-list.html') return await discoverListPage(request, env);
      if (url.pathname === '/sitemap-titles.xml') return await titlesSitemap(request, env, ctx);
    } catch (err) {
      console.error('worker', url.pathname, err && err.stack || err);   // anything unexpected: the plain page, never an error
    }
    return env.ASSETS.fetch(request);
  },
};

/* ── TMDB through the site's own Edge Function, cached at the edge ── */
async function tmdb(env, ctx, path) {
  const key = new Request(`https://msf-cache.invalid/tmdb${path}`);
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit.status === 404 ? null : hit.json();
  const res = await fetch(`${env.SUPABASE_URL}/functions/v1/tmdb${path}`, { headers: { Origin: env.SITE } });
  if (res.status === 404) {
    ctx.waitUntil(cache.put(key, new Response('{}', { status: 404, headers: { 'Cache-Control': `max-age=${DAY}` } })));
    return null;
  }
  if (!res.ok) throw new Error(`tmdb ${path} → ${res.status}`);
  const data = await res.json();
  ctx.waitUntil(cache.put(key, new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${DAY}` } })));
  return data;
}

/* ── The database as a signed-out visitor sees it (anon key: row-level security decides), cached at the edge for 5 minutes ── */
const FEW_MIN = 300;
async function anon(env, ctx, path, { count } = {}) {
  const key = new Request(`https://msf-cache.invalid/db${path}${count ? '#count' : ''}`);
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1${path}`, {
    method: count ? 'HEAD' : 'GET',
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`, ...(count ? { Prefer: 'count=exact' } : {}) },
  });
  if (!res.ok) throw new Error(`db ${path} → ${res.status}`);
  const data = count ? Number((res.headers.get('Content-Range') || '').split('/')[1]) || 0 : await res.json();
  ctx.waitUntil(cache.put(key, new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${FEW_MIN}` } })));
  return data;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TMDB_PATH = /^\/[\w.-]{1,120}$/;
const who = p => (p.display_name || p.username || 'A member') + (p.username ? ` (@${p.username})` : '');
const photo = p => /^https:\/\//.test(p.avatar_url || '') ? p.avatar_url : '';
// a profile's own backdrop: a title's picture, or their uploaded one (only from their own folder — as js/config.js mssOwnBanner)
function bannerOf(env, p) {
  const b = p.profile_layout && p.profile_layout.banner;
  if (!b) return '';
  if (typeof b.path === 'string' && TMDB_PATH.test(b.path)) return `${IMG}w1280${b.path}`;
  const base = `${env.SUPABASE_URL}/storage/v1/object/public/avatars/`;
  return typeof b.up === 'string' && b.up.startsWith(base + p.id) && /^[0-9a-f-]{36}\/banner-\d{10,16}\.jpg$/.test(b.up.slice(base.length)) ? b.up : '';
}

/* ── A member's profile ── */
async function profilePage(request, env, ctx) {
  const url = new URL(request.url);
  const page = await env.ASSETS.fetch(new Request(new URL(url.pathname, url), request));
  const id = url.searchParams.get('id') || '', u = url.searchParams.get('u') || '';
  const by = UUID.test(id) ? `id=eq.${id}` : /^[\w.]{1,40}$/.test(u) ? `username=eq.${encodeURIComponent(u)}` : '';
  if (!by) return page;
  const [p] = await anon(env, ctx, `/profiles?select=id,username,display_name,bio,avatar_url,is_private,created_at,location,profile_layout&${by}&limit=1`);
  if (!p) return page;                                         // renamed or gone: the page explains
  const site = env.SITE.replace(/\/$/, '');
  const canonical = `${site}/profile-view.html?id=${p.id}${p.username ? `&u=${encodeURIComponent(p.username)}` : ''}`;
  const title = `${who(p)} on MyScreenFolio`;
  if (p.is_private) {
    return rewrite(page, { title, desc: 'A private account on MyScreenFolio. Follow them to see what they watch and rate.', image: photo(p), canonical, ogType: 'profile', small: true }, page.status);
  }
  const titles = await anon(env, ctx, `/entries?select=id&user_id=eq.${p.id}`, { count: true }).catch(() => 0);
  const since = p.created_at ? new Date(p.created_at).getUTCFullYear() : 0;
  const line = [p.location && short(p.location, 40), titles ? `${titles.toLocaleString('en-US')} title${titles === 1 ? '' : 's'}` : '', since ? `Member since ${since}` : ''].filter(Boolean).join(' · ');
  const bio = short(p.bio, 160);
  const banner = bannerOf(env, p);
  return rewrite(page, {
    title, desc: [line, bio].filter(Boolean).join(' — ') || 'Movies, shows and anime they track, rate and share on MyScreenFolio.',
    image: banner || photo(p), canonical, ogType: 'profile', small: !banner,
  }, page.status);
}

/* ── A member's list (only one anyone can see signed out) ── */
async function listPage(request, env, ctx) {
  const url = new URL(request.url);
  const page = await env.ASSETS.fetch(new Request(new URL(url.pathname, url), request));
  const id = url.searchParams.get('list') || '';
  if (!UUID.test(id)) return page;
  const [l] = await anon(env, ctx, `/favorite_lists?select=id,title,description,items,backdrop_item,profiles(username,display_name)&id=eq.${id}&limit=1`);
  if (!l) return page;                                         // Friends / Only me / link-only: nothing to show signed out
  const items = Array.isArray(l.items) ? l.items : [];
  const n = items.length;
  const owner = l.profiles ? who(l.profiles) : '';
  const site = env.SITE.replace(/\/$/, '');
  const image = await listImage(env, ctx, l, items).catch(() => '');
  const line = [`${n} title${n === 1 ? '' : 's'}`, owner && `a list by ${owner}`].filter(Boolean).join(' · ');
  return rewrite(page, {
    title: `${l.title || 'A list'} — MyScreenFolio`,
    desc: [line, short(l.description, 160)].filter(Boolean).join(' — '),
    image, canonical: `${site}/list-view.html?list=${l.id}`, ogType: 'website',
  }, page.status);
}
// the list's backdrop, as the page picks it: the owner's chosen picture, else its first title's backdrop (its poster if none)
async function listImage(env, ctx, l, items) {
  const [pickId, pickPath] = String(l.backdrop_item || '').split('|');
  if (pickPath && TMDB_PATH.test(pickPath)) return `${IMG}w1280${pickPath}`;
  const first = (pickId && items.includes(pickId)) ? pickId : items[0];
  if (!first) return '';
  let type, tid, poster = '';
  const m = /^tmdb:(movie|tv):(\d{1,9})$/.exec(first);
  if (m) [, type, tid] = m;
  else if (UUID.test(first)) {
    const [e] = await anon(env, ctx, `/entries?select=tmdb_id,tmdb_type,poster_url&id=eq.${first}&limit=1`);
    if (!e) return '';
    type = e.tmdb_type; tid = e.tmdb_id; poster = /^https:\/\//.test(e.poster_url || '') ? e.poster_url : '';
  }
  if ((type === 'movie' || type === 'tv') && /^\d{1,9}$/.test(String(tid))) {
    const d = await tmdb(env, ctx, `/${type}/${tid}?language=en-US`).catch(() => null);
    if (d && d.backdrop_path) return `${IMG}w1280${d.backdrop_path}`;
    if (d && d.poster_path) return `${IMG}w780${d.poster_path}`;
  }
  return poster;
}

/* ── A Discover list: its name and description (nothing is looked up) ── */
async function discoverListPage(request, env) {
  const url = new URL(request.url), key = url.searchParams.get('list') || '';
  const page = await env.ASSETS.fetch(new Request(new URL(url.pathname, url), request));
  if (!Object.hasOwn(DISCOVER_LISTS, key)) return page;
  const [title, desc] = DISCOVER_LISTS[key];
  return rewrite(page, { title: `${title} — MyScreenFolio`, desc, ogType: 'website', canonical: `${env.SITE.replace(/\/$/, '')}/discover-list.html?list=${key}` }, page.status);
}

/* ── A title's or a person's page ── */
async function subjectPage(request, env, ctx, kind) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '';
  const type = url.searchParams.get('type');
  const page = await env.ASSETS.fetch(new Request(new URL(url.pathname, url), request));
  if (!/^\d{1,9}$/.test(id) || (kind === 'title' && type !== 'movie' && type !== 'tv')) return page;   // the page's own scripts say what's wrong

  const d = await tmdb(env, ctx, kind === 'title' ? `/${type}/${id}?language=en-US` : `/person/${id}?language=en-US`);
  if (!d) return rewrite(page, { notFound: true }, 404);

  const site = env.SITE.replace(/\/$/, '');
  const canonical = kind === 'title' ? `${site}/title.html?type=${type}&id=${id}` : `${site}/person.html?id=${id}`;
  let meta;
  if (kind === 'title') {
    const name = d.title || d.name || '';
    const date = d.release_date || d.first_air_date || '';
    const year = date.slice(0, 4);
    const image = d.backdrop_path ? `${IMG}w1280${d.backdrop_path}` : d.poster_path ? `${IMG}w780${d.poster_path}` : '';
    const what = type === 'movie' ? 'Movie' : 'TV show';
    meta = {
      title: `${name}${year ? ` (${year})` : ''} — MyScreenFolio`,
      desc: short(d.overview) || `${name}: ${what.toLowerCase()} details, cast and what MyScreenFolio members think of it.`,
      image, canonical, preload: d.backdrop_path ? `${IMG}w1280${d.backdrop_path}` : '', ogType: type === 'movie' ? 'video.movie' : 'video.tv_show',
      ld: clean({
        '@context': 'https://schema.org', '@type': type === 'movie' ? 'Movie' : 'TVSeries',
        name, url: canonical, description: short(d.overview, 500) || undefined,
        image: d.poster_path ? `${IMG}w780${d.poster_path}` : undefined,
        datePublished: type === 'movie' ? date || undefined : undefined,
        startDate: type === 'tv' ? date || undefined : undefined,
        genre: (d.genres || []).map(g => g.name).filter(Boolean),
        numberOfSeasons: type === 'tv' ? d.number_of_seasons || undefined : undefined,
        sameAs: d.imdb_id ? [`https://www.imdb.com/title/${d.imdb_id}/`] : undefined,
      }),
    };
  } else {
    const name = d.name || '';
    meta = {
      title: `${name} — MyScreenFolio`,
      desc: short(d.biography) || `${name}: films, TV shows and what MyScreenFolio members think of them.`,
      image: d.profile_path ? `${IMG}h632${d.profile_path}` : '', canonical, ogType: 'profile',
      ld: clean({
        '@context': 'https://schema.org', '@type': 'Person', name, url: canonical,
        description: short(d.biography, 500) || undefined,
        image: d.profile_path ? `${IMG}h632${d.profile_path}` : undefined,
        birthDate: d.birthday || undefined, jobTitle: d.known_for_department || undefined,
        sameAs: d.imdb_id ? [`https://www.imdb.com/name/${d.imdb_id}/`] : undefined,
      }),
    };
  }
  return rewrite(page, meta, page.status);
}

/* Writes the details into the page's <head> (the tags already there are replaced, missing ones added) */
function rewrite(page, m, status) {
  const headers = new Headers(page.headers);
  headers.delete('Content-Length');
  if (m.notFound) {
    headers.set('X-Robots-Tag', 'noindex');
    return new HTMLRewriter()
      .on('head', { element(el) { el.append('<meta name="robots" content="noindex">', { html: true }); } })
      .transform(new Response(page.body, { status, headers }));
  }
  const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const set = (val) => ({ element(el) { el.setAttribute('content', val); } });
  const seen = new Set();
  const mark = (k, h) => ({ element(el) { seen.add(k); h.element(el); } });
  const r = new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(m.title); } })
    .on('meta[name="description"]', mark('desc', set(m.desc)))
    .on('meta[property="og:title"]', mark('ogt', set(m.title)))
    .on('meta[property="og:description"]', mark('ogd', set(m.desc)))
    .on('meta[property="og:type"]', set(m.ogType))
    .on('meta[name="twitter:card"]', set(m.image && m.small ? 'summary' : 'summary_large_image'));   // no picture of its own: the site's share picture (in the page's HTML), a wide one
  if (m.image) {
    r.on('meta[property="og:image"]', mark('ogi', set(m.image)));
    for (const k of ['width', 'height', 'alt']) r.on(`meta[property="og:image:${k}"]`, { element(el) { el.remove(); } });   // those describe the share picture
  }
  r.on('head', {
    element(el) {
      el.onEndTag(end => {
        const add = [];
        if (!seen.has('desc')) add.push(`<meta name="description" content="${attr(m.desc)}">`);
        if (m.image && !seen.has('ogi')) add.push(`<meta property="og:image" content="${attr(m.image)}">`);
        add.push(`<link rel="canonical" href="${attr(m.canonical)}">`, `<meta property="og:url" content="${attr(m.canonical)}">`);
        // a phone's main picture, asked for at once instead of after the scripts and TMDB have answered: the very address the page
        // uses there (MSSBackdrop.size, js/config.js: w1280 from 1.61× screens up to 767px wide)
        if (m.preload) add.push(`<link rel="preload" as="image" href="${attr(m.preload)}" media="(max-width: 767px) and (min-resolution: 1.61dppx)">`);
        if (m.ld) add.push(`<script type="application/ld+json">${JSON.stringify(m.ld).replace(/</g, '\\u003c')}</script>`);
        end.before(add.join('\n'), { html: true });
      });
    },
  });
  return r.transform(new Response(page.body, { status, headers }));
}

/* ── sitemap-titles.xml: what people search for most — popular and top-rated movies and shows ── */
async function titlesSitemap(request, env, ctx) {
  const cache = caches.default, key = new Request(new URL('/sitemap-titles.xml', request.url));
  const hit = await cache.match(key);
  if (hit) return hit;
  const lists = [];
  for (const type of ['movie', 'tv']) for (const list of ['popular', 'top_rated']) for (let p = 1; p <= 5; p++) lists.push([type, `/${type}/${list}?language=en-US&page=${p}`]);
  const got = await Promise.all(lists.map(([type, path]) => tmdb(env, ctx, path).then(d => (d?.results || []).map(r => [type, r.id])).catch(() => [])));
  const site = env.SITE.replace(/\/$/, ''), seen = new Set(), urls = [];
  for (const [type, id] of got.flat()) {
    if (!Number.isInteger(id) || seen.has(type + id)) continue;
    seen.add(type + id);
    urls.push(`  <url><loc>${site}/title.html?type=${type}&amp;id=${id}</loc></url>`);
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  const res = new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': `public, max-age=${DAY}` } });
  if (urls.length) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

const short = (s, n = 200) => {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, s.lastIndexOf(' ', n - 1) > n / 2 ? s.lastIndexOf(' ', n - 1) : n - 1) + '…' : s;
};
// drops empty values so the schema.org data has no blanks
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)));
