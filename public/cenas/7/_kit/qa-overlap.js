/* QA: lista elementos da cena que se sobrepõem à barra/diário do S3DKit.
   Uso no console da cena: await import('../_kit/qa-overlap.js').then(m => m.default()) */
export default function overlapReport() {
  const d = document, W = window;
  d.querySelectorAll('.s3dk-overlay').forEach((o) => { o.hidden = true; });
  const kit = [...d.querySelectorAll('.s3dk-bar>*,.s3dk-journal')].map((e) => e.getBoundingClientRect());
  const others = [...d.querySelectorAll('button,input,select,label,h1,h2,p,figure,[id*=drawer],[id*=panel],[class*=panel]')]
    .filter((e) => !e.closest('.s3dk-bar,.s3dk-journal,.s3dk-overlay,.s3dk-toast') && e.getClientRects().length &&
      W.getComputedStyle(e).visibility !== 'hidden' && W.getComputedStyle(e).opacity !== '0')
    .map((e) => ({ e, r: e.getBoundingClientRect() }))
    .filter((o) => o.r.width > 0 && o.r.width < W.innerWidth * 0.9);
  const hits = new Set();
  for (const k of kit) for (const o of others) {
    const r = o.r;
    if (r.left < k.right - 2 && r.right > k.left + 2 && r.top < k.bottom - 2 && r.bottom > k.top + 2) {
      hits.add(String(o.e.id || o.e.className || o.e.tagName).slice(0, 28));
    }
  }
  return { viewport: [W.innerWidth, W.innerHeight], scrollW: d.documentElement.scrollWidth, overlaps: [...hits] };
}
