// Preia recenziile Google ale DJ DANI EVENTS (Places API New) și le scrie direct în index.html,
// între <!-- google-reviews:start --> și <!-- google-reviews:end -->. Nota apare între <!--g-rating-->…<!--/g-rating-->.
// Rulează zilnic din .github/workflows/google-reviews.yml. Local:
//   GOOGLE_PLACES_API_KEY=... [GOOGLE_PLACE_ID=...] node scripts/update-google-reviews.mjs
import { readFile, writeFile } from 'node:fs/promises';

const KEY = process.env.GOOGLE_PLACES_API_KEY;
const SEARCH = process.env.GOOGLE_PLACE_QUERY || 'DJ DANI EVENTS Ploiești';
const FILE = new URL('../index.html', import.meta.url);
const START = '<!-- google-reviews:start -->';
const END = '<!-- google-reviews:end -->';

if (!KEY) { console.error('Lipsește GOOGLE_PLACES_API_KEY.'); process.exit(1); }

const api = async (url, init = {}) => {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY, ...init.headers } });
  const body = await res.json();
  if (!res.ok) throw new Error(`Places API ${res.status}: ${JSON.stringify(body.error || body)}`);
  return body;
};

// Fără GOOGLE_PLACE_ID, căutăm profilul după nume (afișăm ID-ul ca să poată fi salvat ca secret).
let placeId = process.env.GOOGLE_PLACE_ID;
if (!placeId) {
  const found = await api('https://places.googleapis.com/v1/places:searchText', { method: 'POST', headers: { 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress' }, body: JSON.stringify({ textQuery: SEARCH, languageCode: 'ro' }) });
  const first = found.places?.[0];
  if (!first) throw new Error(`Niciun rezultat pentru „${SEARCH}”.`);
  placeId = first.id;
  console.log(`Profil găsit: ${first.displayName?.text} (${first.formattedAddress}). GOOGLE_PLACE_ID=${placeId}`);
}

const place = await api(`https://places.googleapis.com/v1/places/${placeId}?languageCode=ro`, { headers: { 'X-Goog-FieldMask': 'displayName,rating,userRatingCount,reviews,googleMapsUri' } });

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const month = new Intl.DateTimeFormat('ro-RO', { month: 'long', year: 'numeric' });
const stars = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));

// Doar recenziile cu text, în limba originală (fără traducerea automată Google).
const reviews = (place.reviews || [])
  .map((r) => ({ ...r, body: (r.originalText || r.text)?.text?.trim() }))
  .filter((r) => r.body)
  .sort((a, b) => b.rating - a.rating || new Date(b.publishTime) - new Date(a.publishTime));

if (!reviews.length) { console.log('Google nu a întors recenzii cu text; index.html rămâne neschimbat.'); process.exit(0); }

const rating = (place.rating ?? 5).toFixed(1);
const count = place.userRatingCount ?? reviews.length;
const mapsUrl = place.googleMapsUri || 'https://share.google/6orSchTxnuyO5lRxU';

const cards = reviews.map((r) => {
  const author = r.authorAttribution || {};
  const name = author.uri ? `<a href="${esc(author.uri)}" target="_blank" rel="noreferrer nofollow">${esc(author.displayName)}</a>` : esc(author.displayName || 'Client Google');
  const date = r.publishTime ? `<time datetime="${esc(r.publishTime.slice(0, 10))}">${month.format(new Date(r.publishTime))}</time>` : '';
  return `<li class="g-review"><p class="g-review-stars" aria-label="${r.rating} din 5 stele">${stars(r.rating)}</p><blockquote>${esc(r.body).replace(/\n+/g, '<br>')}</blockquote><p class="g-review-meta"><strong>${name}</strong>${date ? ` · ${date}` : ''}</p></li>`;
}).join('\n          ');

const block = `${START}
        <div class="g-reviews">
          <p class="g-reviews-summary"><strong>${rating}</strong> <span aria-hidden="true">${stars(place.rating ?? 5)}</span> <a href="${esc(mapsUrl)}" target="_blank" rel="noreferrer">${count} ${count === 1 ? 'recenzie' : 'recenzii'} pe Google</a></p>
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
else { await writeFile(FILE, next); console.log(`index.html actualizat: ${reviews.length} recenzii, nota ${rating} din ${count}.`); }
