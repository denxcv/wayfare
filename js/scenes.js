// Plain colour placeholder shown for a moment while the real photo loads (the photo then covers it).
const mix = (h, t, a) => { const n = parseInt(h.slice(1), 16); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (t - v) * a).toString(16).padStart(2, '0')).join(''); };
function scene(c, W = 400, H = 300) {
  const id = 'g' + c.c + W;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(c.hue, 0, .6)}"/><stop offset="1" stop-color="${c.hue}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/></svg>`;
}
