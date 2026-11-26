'use strict';
const $ = (s, r = document) => r.querySelector(s);
const RATES = { EUR: 1, USD: 1.08, GBP: .85 }, SYM = { EUR: '€', USD: '$', GBP: '£' };
let CUR = 'EUR'; try { CUR = localStorage.getItem('wayfare-cur') || 'EUR'; } catch (e) {}
const EUR = n => SYM[CUR] + Math.round(n * RATES[CUR]).toLocaleString('en-GB');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => d.toISOString().slice(0, 10);
const fmtDate = s => new Date(s + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const hm = m => { m %= 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const dur = m => Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm';

/* ---------- storage ---------- */
const KEY = 'wayfare-trips';
const loadTrips = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
const saveTrips = t => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) {} };

/* ---------- flight generator (deterministic per route + date) ---------- */
function km(a, b) {
  const r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
function rng(seed) {
  let h = 2166136261;
  for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function makeFlights(from, to, date) {
  const d = km(from, to), r = rng(from.c + to.c + date), list = [];
  for (let i = 0; i < 7; i++) {
    const stops = (d > 3500 && r() > .35) || r() > .88 ? 1 : 0;
    const dep = 330 + Math.floor(r() * 17 * 60 / 5) * 5;
    const time = Math.round(d / 800 * 60 + 35 + r() * 25) + stops * 95;
    const price = Math.round((29 + d * .055) * (.8 + r() * .6) * (stops ? .85 : 1));
    list.push({ id: i, airline: AIRLINES[Math.floor(r() * AIRLINES.length)], no: 'WF' + (100 + Math.floor(r() * 900)), dep, time, stops, price });
  }
  return list;
}

/* ---------- state ---------- */
let state = null, quiet = false;
const SORT = { price: (a, b) => a.price - b.price, time: (a, b) => a.time - b.time, dep: (a, b) => a.dep - b.dep };
const label = c => `${c.n} (${c.c})`;
const find = v => {
  v = v.trim().toLowerCase(); if (!v) return null;
  const m = v.match(/\(([a-z]{3})\)/); const code = m ? m[1] : v;
  return CITIES.find(c => c.c.toLowerCase() === code || c.n.toLowerCase() === v) || null;
};

/* ---------- search form ---------- */
$('#cities').innerHTML = CITIES.map(c => `<option value="${label(c)}">${c.k}</option>`).join('');
const today = new Date(), plus = n => iso(new Date(today.getTime() + n * 864e5));
$('#date').min = $('#ret').min = iso(today);
$('#date').value = plus(14); $('#ret').value = plus(21);

const isReturn = () => $('input[name=trip]:checked').value === 'return';
document.querySelectorAll('input[name=trip]').forEach(r => r.addEventListener('change', () => { $('#ret').disabled = !isReturn(); }));
$('#swap').onclick = () => { const f = $('#from').value; $('#from').value = $('#to').value; $('#to').value = f; };

$('#search').addEventListener('submit', e => {
  e.preventDefault();
  const from = find($('#from').value), to = find($('#to').value), date = $('#date').value, ret = $('#ret').value;
  const pax = Math.max(1, Math.min(6, parseInt($('#pax').value, 10) || 1)), round = isReturn();
  const err = m => { $('#form-error').textContent = m; };
  if (!from) return err('Choose an origin from the list.');
  if (!to) return err('Choose a destination from the list.');
  if (from === to) return err('Origin and destination must be different.');
  if (!date || date < iso(today)) return err('Pick a departure date from today onwards.');
  if (round && (!ret || ret < date)) return err('Return date must be on or after departure.');
  err('');
  state = { from, to, date, ret, pax, round, sort: 'price', list: makeFlights(from, to, date) };
  const ps = state.list.map(f => f.price * (round ? 2 : 1)), sl = $('#f-max');
  sl.min = Math.min(...ps); sl.max = Math.max(...ps); sl.value = sl.max; $('#f-direct').checked = false;
  renderResults();
  if (!quiet) $('#results').scrollIntoView({ behavior: 'smooth' });
  quiet = false;
});

/* ---------- results ---------- */
function renderResults() {
  const s = state, k = s.round ? 2 : 1, lim = +$('#f-max').value, direct = $('#f-direct').checked;
  const list = s.list.filter(f => f.price * k <= lim && (!direct || !f.stops)).sort(SORT[s.sort]), cheapest = Math.min(...s.list.map(f => f.price)), fastest = Math.min(...s.list.map(f => f.time));
  $('#results').hidden = false;
  $('#res-banner').dataset.city = s.to.c; $('#res-banner').innerHTML = scene(s.to, 1100, 220) + `<div><h3>${s.to.n}</h3><p>${s.to.k}. ${s.to.tag}</p></div>`;
  photoify($('#res-banner'));
  $('#res-title').textContent = `${s.from.n} to ${s.to.n}`;
  $('#res-sub').textContent = `${fmtDate(s.date)}${s.round ? ' and back ' + fmtDate(s.ret) : ''}, ${s.pax} traveller${s.pax > 1 ? 's' : ''}. Prices are per person${s.round ? ' for the round trip' : ''}.`;
  document.querySelectorAll('.sort button').forEach(b => b.classList.toggle('on', b.dataset.sort === s.sort));
  $('#f-out').textContent = EUR(lim);
  $('#strip').innerHTML = stripDays(s).map(d => `<button data-d="${d.d}" class="${d.d === s.date ? 'on' : ''}"><span>${fmtDate(d.d)}</span><b>${EUR(d.p)}</b></button>`).join('');
  $('#list').innerHTML = !list.length ? '<p class="empty">No flights match these filters. Try raising the max price.</p>' : list.map(f => {
    const p = f.price * (s.round ? 2 : 1), arr = f.dep + f.time;
    return `<article class="ticket res"><div class="res-main">
      <div><div class="time">${hm(f.dep)}</div><div class="code">${s.from.c}</div></div>
      <div class="route">${dur(f.time)}<div class="line"></div>${f.stops ? '1 stop' : 'Direct'}</div>
      <div><div class="time">${hm(arr)}${arr >= 1440 ? '<sup> +1</sup>' : ''}</div><div class="code">${s.to.c}</div></div>
    </div><div class="res-stub">
      <span>${f.airline} ${f.no}</span>
      <div class="price">${EUR(p)}</div>
      <div>${f.price === cheapest ? '<span class="tag best">Cheapest</span> ' : ''}${f.time === fastest ? '<span class="tag best">Fastest</span>' : ''}</div>
      <button class="btn" data-pick="${f.id}">Select</button>
    </div></article>`;
  }).join('');
}
document.querySelector('.sort').addEventListener('click', e => { const b = e.target.closest('button'); if (b && state) { state.sort = b.dataset.sort; renderResults(); } });
$('#list').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) openBooking(state.list.find(f => f.id === +b.dataset.pick)); });

/* ---------- flexible dates, filters, currency, theme ---------- */
function stripDays(s) {
  const out = [];
  for (let i = -3; i <= 3; i++) {
    const d = iso(new Date(new Date(s.date + 'T12:00').getTime() + i * 864e5));
    if (d < iso(today)) continue;
    out.push({ d, p: Math.min(...makeFlights(s.from, s.to, d).map(f => f.price)) * (s.round ? 2 : 1) });
  }
  return out;
}
$('#strip').addEventListener('click', e => {
  const b = e.target.closest('[data-d]'); if (!b) return;
  const gap = state.round ? new Date(state.ret) - new Date(state.date) : 0;
  $('#date').value = b.dataset.d;
  if (state.round) $('#ret').value = iso(new Date(new Date(b.dataset.d + 'T12:00').getTime() + gap));
  quiet = true; $('#search').requestSubmit();
});
['f-direct', 'f-max'].forEach(id => $('#' + id).addEventListener('input', () => state && renderResults()));
$('#cur').value = CUR;
$('#cur').onchange = () => { CUR = $('#cur').value; try { localStorage.setItem('wayfare-cur', CUR); } catch (e) {} if (state) renderResults(); renderTrips(); };
const root = document.documentElement; let theme; try { theme = localStorage.getItem('wayfare-theme'); } catch (e) {}
root.dataset.theme = theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
$('#theme').onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('wayfare-theme', root.dataset.theme); } catch (e) {} };

/* ---------- booking dialog ---------- */
function openBooking(f) {
  const s = state, base = f.price * (s.round ? 2 : 1), form = $('#book-form');
  const rs = rng(f.no + s.date + 'seats'), L = 'ABCDEF'; let seats = [], sm = '';
  for (let n = 1; n <= 10; n++) for (let i = 0; i < 6; i++) {
    if (i === 3) sm += '<span></span>';
    const id = n + L[i]; sm += `<button type="button" class="seat" data-s="${id}" ${rs() < .35 ? 'disabled' : ''}>${id}</button>`;
  }
  const total = () => (base + (form.elements.fare.value === 'flex' ? 25 * (s.round ? 2 : 1) : 0)) * s.pax;
  form.innerHTML = `<div class="banner sm" data-city="${s.to.c}">${scene(s.to, 500, 120)}</div><h3>${s.from.n} to ${s.to.n}</h3>
    <p class="muted">${fmtDate(s.date)} at ${hm(f.dep)}, ${f.airline} ${f.no}${s.round ? ', return ' + fmtDate(s.ret) : ''}</p>
    ${Array.from({ length: s.pax }, (_, i) => `<fieldset class="pax"><legend>Traveller ${i + 1}</legend><input name="n${i}" placeholder="Full name as on passport" required minlength="3" autocomplete="name"></fieldset>`).join('')}
    <div class="mail"><input name="email" type="email" placeholder="Email for your boarding pass" required></div>
    <p class="muted">Choose ${s.pax} seat${s.pax > 1 ? 's' : ''} <span id="seat-err" class="error"></span></p><div class="seatmap">${sm}</div>
    <div class="fares">
      <label class="fare"><input type="radio" name="fare" value="saver" checked> <b>Saver</b><small>Cabin bag, no changes</small></label>
      <label class="fare"><input type="radio" name="fare" value="flex"> <b>Flex</b><small>Checked bag, free changes (+${EUR(25 * (s.round ? 2 : 1))})</small></label>
    </div>
    <div class="total"><span>Total</span><b id="tot">${EUR(base * s.pax)}</b></div>
    <div class="actions"><button class="btn ghost" value="cancel" formnovalidate>Back</button><button class="btn sun" id="pay" value="ok">Pay and book</button></div>`;
  photoify(form);
  form.onchange = () => { $('#tot').textContent = EUR(total()); };
  form.onclick = e => {
    const b = e.target.closest('.seat'); if (!b) return;
    const id = b.dataset.s; seats = seats.includes(id) ? seats.filter(x => x !== id) : [...seats, id].slice(-s.pax);
    form.querySelectorAll('.seat').forEach(x => x.classList.toggle('on', seats.includes(x.dataset.s)));
    $('#seat-err').textContent = '';
  };
  form.onsubmit = e => {
    if (e.submitter && e.submitter.value === 'cancel') return;
    if (seats.length < s.pax) { e.preventDefault(); $('#seat-err').textContent = 'Pick ' + s.pax + ' seat' + (s.pax > 1 ? 's' : '') + '.'; return; }
    const trip = {
      ref: Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join(''),
      from: s.from.c, to: s.to.c, fromN: s.from.n, toN: s.to.n, date: s.date, ret: s.round ? s.ret : '', dep: f.dep, time: f.time,
      flight: f.airline + ' ' + f.no, seats: [...seats].sort(), fare: form.elements.fare.value, total: total(), names: Array.from({ length: s.pax }, (_, i) => form.elements['n' + i].value.trim()), email: form.elements.email.value.trim()
    };
    const all = loadTrips(); all.unshift(trip); saveTrips(all);
    renderTrips(); setTimeout(() => showPass(trip.ref), 0);
  };
  $('#book').showModal();
}

/* ---------- boarding pass ---------- */
function barcode(ref) {
  let x = 0, bars = '';
  for (let i = 0; i < 46; i++) { const w = 1 + (ref.charCodeAt(i % 6) * (i + 3)) % 4; if (i % 2 === 0) bars += `<rect x="${x}" width="${w}" height="56" fill="#0e1a40"/>`; x += w; }
  return `<svg viewBox="0 0 ${x} 56" preserveAspectRatio="none" role="img" aria-label="Barcode for booking ${ref}">${bars}</svg>`;
}
function showPass(ref) {
  const t = loadTrips().find(x => x.ref === ref); if (!t) return;
  $('#pass-body').innerHTML = `<div class="bp"><div class="bp-top"><span>Boarding pass</span><span>${esc(t.flight)}</span></div>
    <div class="banner sm" data-city="${t.to}">${scene(CITIES.find(x => x.c === t.to) || CITIES[0], 500, 110)}</div>
    <div class="bp-body">
      <div><small>From</small><div class="bp-big">${t.from}</div>${esc(t.fromN)}</div>
      <div><small>To</small><div class="bp-big">${t.to}</div>${esc(t.toN)}</div>
      <div><small>Departs</small><strong>${fmtDate(t.date)}, ${hm(t.dep)}</strong></div>
      <div><small>Arrives</small><strong>${hm(t.dep + t.time)}</strong></div>
      <div><small>Passengers</small><strong>${t.names.map(esc).join(', ')}</strong></div>
      <div><small>Seats</small><strong>${esc((t.seats || []).join(', ') || 'At check-in')}</strong></div>
      <div><small>Booking code</small><strong>${t.ref}</strong></div>
      ${t.ret ? `<div><small>Return</small><strong>${fmtDate(t.ret)}</strong></div>` : ''}
      <div><small>Fare</small><strong>${t.fare === 'flex' ? 'Flex' : 'Saver'}, ${EUR(t.total)}</strong></div>
    </div>${barcode(t.ref)}</div>
    <div class="actions"><button class="btn ghost" onclick="window.print()">Print</button><button class="btn" onclick="document.getElementById('pass').close()">Done</button></div>`;
  photoify($('#pass-body'));
  $('#pass').showModal();
}

/* ---------- my trips ---------- */
function renderTrips() {
  const trips = loadTrips();
  $('#trip-count').textContent = trips.length;
  $('#trip-list').innerHTML = trips.length ? trips.map(t => `<div class="ticket trip">
    <div><strong>${esc(t.fromN)} to ${esc(t.toN)}</strong><div class="muted">${fmtDate(t.date)}${t.ret ? ' and back ' + fmtDate(t.ret) : ''}, code ${t.ref}, ${EUR(t.total)}</div></div>
    <div class="acts"><button class="btn" data-view="${t.ref}">View pass</button><button class="btn ghost" data-cancel="${t.ref}">Cancel trip</button></div></div>`).join('')
    : '<p class="empty">No trips yet. Search above and your boarding passes will appear here.</p>';
}
$('#trip-list').addEventListener('click', e => {
  const v = e.target.closest('[data-view]'), c = e.target.closest('[data-cancel]');
  if (v) showPass(v.dataset.view);
  if (c && confirm('Cancel this trip?')) { saveTrips(loadTrips().filter(t => t.ref !== c.dataset.cancel)); renderTrips(); }
});

/* ---------- destinations ---------- */
const CONTS = { EU: 'Europe', AS: 'Asia', AM: 'Americas', AF: 'Africa', OC: 'Oceania' };
function renderDest(f = 'all') {
  $('#chips').innerHTML = ['all', ...Object.keys(CONTS)].map(k => `<button data-k="${k}" class="${k === f ? 'on' : ''}">${k === 'all' ? 'All' : CONTS[k]}</button>`).join('');
  $('#dest-grid').innerHTML = CITIES.filter(c => f === 'all' || c.cont === f).map(c => `<button class="dest" data-to="${label(c)}" data-city="${c.c}">${scene(c)}<span class="cap"><b>${c.n}</b>${c.k}<small>${c.tag}</small></span></button>`).join('');
  photoify($('#dest-grid'));
}
$('#chips').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) renderDest(b.dataset.k); });
renderDest();
const art = $('#hero-art'); let ai = Math.floor(Math.random() * CITIES.length);
function showArt() { const c = CITIES[ai % CITIES.length]; art.dataset.city = c.c; art.innerHTML = scene(c, 400, 400) + `<div class="cap"><b>${c.n}</b>${c.k}</div>`; photoify(art); ai += 1 + Math.floor(Math.random() * 6); }
showArt();
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(showArt, 4500);
$('#dest-grid').addEventListener('click', e => {
  const b = e.target.closest('[data-to]'); if (!b) return;
  $('#to').value = b.dataset.to; $('#top').scrollIntoView({ behavior: 'smooth' }); $('#from').focus();
});

renderTrips();
