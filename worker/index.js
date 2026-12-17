/* ══════════════════════════════════════════
   worker/index.js — MyScreenFolio's edge worker (Cloudflare Workers static assets)

   The site is plain files (wrangler.jsonc › assets); this only runs for the addresses in run_worker_first:
     /                    → index.html (the files are served exactly as named, html_handling "none")
     /title.html?type=movie|tv&id=N
     /person.html?id=N    → the same page, with its real name, description, picture, canonical address and
                            schema.org data written into the HTML — for link previews (WhatsApp, iMessage, X…)
                            and search engines that don't run the page's JavaScript. The page itself is unchanged:
                            its scripts still load everything as before. An id TMDB doesn't know → the page with 404.
     /sitemap-titles.xml  → popular and top-rated movies and shows, for search engines (refreshed daily)

   Data: public TMDB details only, through the site's own tmdb Edge Function (the TMDB key stays in Supabase).
   Nothing about members is read or written here, so every answer is the same for everyone and safe to cache.
   Settings (wrangler.jsonc › vars): SITE (the public address), SUPABASE_URL.
══════════════════════════════════════════ */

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
      image, canonical, ogType: type === 'movie' ? 'video.movie' : 'video.tv_show',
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
    .on('meta[name="twitter:card"]', set(m.image ? 'summary_large_image' : 'summary'));
  if (m.image) r.on('meta[property="og:image"]', mark('ogi', set(m.image)));
  r.on('head', {
    element(el) {
      el.onEndTag(end => {
        const add = [];
        if (!seen.has('desc')) add.push(`<meta name="description" content="${attr(m.desc)}">`);
        if (m.image && !seen.has('ogi')) add.push(`<meta property="og:image" content="${attr(m.image)}">`);
        add.push(`<link rel="canonical" href="${attr(m.canonical)}">`, `<meta property="og:url" content="${attr(m.canonical)}">`);
        add.push(`<script type="application/ld+json">${JSON.stringify(m.ld).replace(/</g, '\\u003c')}</script>`);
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
