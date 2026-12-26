// Preia TOATE recenziile Google ale DJ DANI EVENTS prin SerpApi și le scrie direct în index.html,
// între <!-- google-reviews:start --> și <!-- google-reviews:end -->. Nota apare între <!--g-rating-->…<!--/g-rating-->.
// Rulează săptămânal din .github/workflows/google-reviews.yml. Local:
//   SERPAPI_KEY=... [SERPAPI_DATA_ID=...] node scripts/update-google-reviews.mjs
import { readFile, writeFile } from 'node:fs/promises';

const KEY = process.env.SERPAPI_KEY;
const SEARCH = process.env.GOOGLE_PLACE_QUERY || 'DJ DANI EVENTS Ploiești';
const MAX_PAGES = Number(process.env.SERPAPI_MAX_PAGES || 15); // fiecare pagină = o căutare SerpApi
const FILE = new URL('../index.html', import.meta.url);
const START = '<!-- google-reviews:start -->';
const END = '<!-- google-reviews:end -->';

if (!KEY) { console.error('Lipsește SERPAPI_KEY.'); process.exit(1); }

const serp = async (params) => {
  const url = `https://serpapi.com/search.json?${new URLSearchParams({ ...params, api_key: KEY })}`;
  const res = await fetch(url);
  const body = await res.json();
  if (!res.ok || body.error) throw new Error(`SerpApi ${res.status}: ${body.error || JSON.stringify(body)}`);
  return body;
};

// Fără SERPAPI_DATA_ID, căutăm profilul pe Google Maps (afișăm ID-ul ca să poată fi salvat ca secret).
let dataId = process.env.SERPAPI_DATA_ID;
if (!dataId) {
  const found = await serp({ engine: 'google_maps', type: 'search', q: SEARCH, hl: 'ro', gl: 'ro' });
  const place = found.place_results || found.local_results?.[0];
  if (!place?.data_id) throw new Error(`Niciun profil găsit pentru „${SEARCH}”.`);
  dataId = place.data_id;
  console.log(`Profil găsit: ${place.title} (${place.address || ''}). SERPAPI_DATA_ID=${dataId}`);
}

// Toate paginile de recenzii, cele mai noi primele.
let info = {};
const all = [];
let token;
for (let page = 0; page < MAX_PAGES; page++) {
  const body = await serp({ engine: 'google_maps_reviews', data_id: dataId, hl: 'ro', sort_by: 'newestFirst', ...(token ? { next_page_token: token, num: 20 } : {}) });
  if (page === 0) info = body.place_info || {};
  all.push(...(body.reviews || []));
  token = body.serpapi_pagination?.next_page_token;
  if (!token) break;
}
// Siguranță: nu publicăm niciodată recenziile altui profil.
const EXPECTED = (process.env.GOOGLE_PLACE_NAME || 'DJ Dani Events').toLowerCase();
if (!info.title?.toLowerCase().includes(EXPECTED)) throw new Error(`Profilul găsit („${info.title}”) nu este „${EXPECTED}”. Nu modific site-ul.`);
console.log(`Profil: ${info.title}, ${info.rating} din ${info.reviews} recenzii.`);
if (token) console.log(`Atenție: m-am oprit după ${MAX_PAGES} pagini; mai sunt recenzii.`);

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const month = new Intl.DateTimeFormat('ro-RO', { month: 'long', year: 'numeric' });
const stars = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));

// Doar recenziile cu text, în limba originală (fără traducerea automată Google), fără dubluri.
const seen = new Set();
const reviews = all
  .map((r) => ({ ...r, body: (r.extracted_snippet?.original || r.snippet || '').trim() }))
  .filter((r) => r.body && !seen.has(r.review_id || r.body) && seen.add(r.review_id || r.body));

if (!reviews.length) { console.log('Nu am găsit recenzii cu text; index.html rămâne neschimbat.'); process.exit(0); }

const ratingValue = Number(info.rating) || reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
const rating = ratingValue.toFixed(1);
const count = Number(info.reviews) || all.length;
const mapsUrl = 'https://share.google/6orSchTxnuyO5lRxU';

const cards = reviews.map((r) => {
  const user = r.user || {};
  const name = user.link ? `<a href="${esc(user.link)}" target="_blank" rel="noreferrer nofollow">${esc(user.name)}</a>` : esc(user.name || 'Client Google');
  const iso = r.iso_date ? new Date(r.iso_date) : null;
  const date = iso && !isNaN(iso) ? `<time datetime="${iso.toISOString().slice(0, 10)}">${month.format(iso)}</time>` : esc(r.date || '');
  return `<li class="g-review"><p class="g-review-stars" aria-label="${r.rating} din 5 stele">${stars(r.rating)}</p><blockquote>${esc(r.body).replace(/\n+/g, '<br>')}</blockquote><p class="g-review-meta"><strong>${name}</strong>${date ? ` · ${date}` : ''}</p></li>`;
}).join('\n          ');

const block = `${START}
        <div class="g-reviews">
          <p class="g-reviews-summary"><strong>${rating}</strong> <span aria-hidden="true">${stars(ratingValue)}</span> <a href="${mapsUrl}" target="_blank" rel="noreferrer">${count} ${count === 1 ? 'recenzie' : 'recenzii'} pe Google</a></p>
          <ul class="g-review-list">
          ${cards}
          </ul>
          <p class="g-reviews-source">Recenzii preluate automat de pe Google</p>
        </div>
        ${END}`;

const html = await readFile(FILE, 'utf8');
const a = html.indexOf(START), b = html.indexOf(END);
if (a < 0 || b < a) throw new Error('Markerii google-reviews lipsesc din index.html.');
const next = (html.slice(0, a) + block + html.slice(b + END.length)).replace(/<!--g-rating-->[^<]*<!--\/g-rating-->/g, `<!--g-rating-->${rating}<!--/g-rating-->`);

if (next === html) console.log('Recenziile sunt deja la zi.');
else { await writeFile(FILE, next); console.log(`index.html actualizat: ${reviews.length} recenzii cu text (din ${count}), nota ${rating}.`); }
