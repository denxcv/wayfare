// Real photos of each city, loaded from Wikipedia / Wikimedia Commons in the visitor's browser.
// The generated artwork from scenes.js stays underneath as a placeholder and as an offline fallback.
const LANDMARK = {
  LIS: 'Praça do Comércio', LHR: 'Tower Bridge', CDG: 'Eiffel Tower', BCN: 'Sagrada Família', FCO: 'Colosseum',
  AMS: 'Canals of Amsterdam', BER: 'Brandenburg Gate', PRG: 'Charles Bridge', ATH: 'Acropolis of Athens', IST: 'Hagia Sophia',
  KEF: 'Hallgrímskirkja', VIE: 'Schönbrunn Palace', BUD: 'Hungarian Parliament Building', CPH: 'Nyhavn', ARN: 'Gamla stan',
  DUB: 'Trinity College Dublin', ZRH: 'Grossmünster', DBV: 'Walls of Dubrovnik', KRK: 'Main Square, Kraków', HEL: 'Helsinki Cathedral',
  MLA: 'Valletta', DXB: 'Burj Khalifa', HND: 'Tokyo Tower', BKK: 'Wat Arun', SIN: 'Marina Bay Sands', DEL: 'India Gate',
  ICN: 'Gyeongbokgung', TBS: 'Narikala', DPS: 'Tanah Lot', MLE: 'Malé', JFK: 'Brooklyn Bridge', LAX: 'Hollywood Sign',
  YYZ: 'CN Tower', MEX: 'Palacio de Bellas Artes', GIG: 'Christ the Redeemer (statue)', EZE: 'Obelisk of Buenos Aires',
  LIM: 'Plaza Mayor, Lima', RAK: 'Jemaa el-Fnaa', CPT: 'Table Mountain', CAI: 'Giza pyramid complex', NBO: 'Nairobi National Park',
  SYD: 'Sydney Opera House', AKL: 'Sky Tower (Auckland)'
};
const photoCache = {};
const isPhoto = u => /\.jpe?g$/i.test(u || '');
const BAD = /logo|map|flag|coat|diagram|plan|icon|symbol|seal|panorama|locator/i;
const pickJpeg = pages => {
  const good = Object.values(pages || {}).filter(p => !BAD.test(p.title || '')).map(p => p.imageinfo && p.imageinfo[0])
    .filter(i => i && i.mime === 'image/jpeg' && i.width >= 1400 && i.width / i.height > 1.25 && i.width / i.height < 2.4 && i.thumburl)
    .sort((a, b) => Math.abs(a.width / a.height - 1.6) - Math.abs(b.width / b.height - 1.6));
  return good[0] ? { small: good[0].thumburl, big: good[0].thumburl } : null;
};
async function getJson(url) { try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch (e) { return null; } }
// Returns a real photo for a topic, or null. Logos, maps and diagrams are skipped.
async function fromPage(title) {
  const t = encodeURIComponent(title.replace(/ /g, '_')), info = '&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1280&format=json&origin=*';
  // 1) the page's lead image, when it is a JPEG photo (logos and maps are PNG or SVG)
  const j = await getJson('https://en.wikipedia.org/api/rest_v1/page/summary/' + t);
  const o = j && j.originalimage, s = j && j.thumbnail && j.thumbnail.source;
  if (s && o && isPhoto(o.source)) { const w = Math.min(1280, o.width || 320); return { small: s, big: s.replace(/\/\d+px-/, '/' + w + 'px-') }; }
  // 2) the best landscape JPEG used on that page
  let a = await getJson('https://en.wikipedia.org/w/api.php?action=query&generator=images&gimlimit=max' + info + '&titles=' + t);
  let out = pickJpeg(a && a.query && a.query.pages); if (out) return out;
  // 3) a search of Wikimedia Commons
  a = await getJson('https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=30&gsrsearch=' + encodeURIComponent(title + ' filetype:bitmap') + info);
  return pickJpeg(a && a.query && a.query.pages);
}
function photoUrl(c) {
  return photoCache[c.c] || (photoCache[c.c] = (async () => {
    const key = 'wf-photo2-' + c.c; // new key, so old cached logos are ignored
    try { const hit = JSON.parse(localStorage.getItem(key)); if (hit && hit.small) return hit; } catch (e) {}
    for (const title of [LANDMARK[c.c], c.n]) {
      if (!title) continue;
      const out = await fromPage(title);
      if (out) { try { localStorage.setItem(key, JSON.stringify(out)); } catch (e) {} return out; }
    }
    return null;
  })());
}
// Tries each URL in turn and resolves with the first image that loads, or null.
const loadFirst = srcs => new Promise(done => {
  let i = 0; const img = new Image(); img.decoding = 'async';
  img.onload = () => done(img);
  img.onerror = () => { i++; if (i < srcs.length) img.src = srcs[i]; else done(null); };
  img.src = srcs[0];
});
// Finds every [data-city] element inside root and puts a real photo in it.
// Order: your own file images/CODE.jpg, then Wikipedia / Wikimedia Commons.
function photoify(root) {
  const els = [...root.querySelectorAll('[data-city]')];
  if (root.dataset && root.dataset.city) els.push(root);
  for (const el of els) {
    const c = CITIES.find(x => x.c === el.dataset.city), svg = el.querySelector('svg');
    if (!c || !svg) continue;
    (async () => {
      let img = await loadFirst([`images/${c.c}.jpg`]);
      if (!img) { const p = await photoUrl(c); if (p) img = await loadFirst([...new Set([p.big, p.small])]); }
      if (!img || !svg.isConnected) return;
      img.className = 'ph'; img.alt = `${c.n}, ${c.k}`;
      svg.after(img); svg.style.visibility = 'hidden';
      requestAnimationFrame(() => img.classList.add('on'));
    })();
  }
}
