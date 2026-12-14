// Script evaluated inside every frame of the hidden claim window, once per second.
// Returns: login | captcha | owned | notfree | clicked | ordered | wait
module.exports = `(() => {
  const OWNED = /in library|owned|kütüphanede|sahipsin/i;
  const PLACE = /place order|sipariş|add to library|kütüphaneye ekle/i;
  const AGREE = /^(i agree|accept|kabul)/i;
  const CONT = /^(continue|devam)/i;
  const btns = [...document.querySelectorAll('button')].filter((b) => !b.disabled);
  const find = (re) => btns.find((b) => re.test(b.textContent.trim()));
  if (location.pathname.startsWith('/id/login')) return 'login';
  // Only a VISIBLE hCaptcha challenge counts (Epic always embeds an invisible one).
  const challenge = [...document.querySelectorAll('iframe[title*="challenge" i]')].find((f) => {
    const r = f.getBoundingClientRect();
    return r.height > 150 && r.width > 150 && getComputedStyle(f).visibility !== 'hidden';
  });
  if (challenge) return 'captcha';
  const place = find(PLACE);
  if (place) { place.click(); return 'ordered'; }
  const agree = find(AGREE);
  if (agree) { agree.click(); return 'wait'; }
  const CTA = /^(get|al|ücretsiz al|in library|owned|kütüphanede|buy now|satın al)$/i;
  const cta = document.querySelector('[data-testid="purchase-cta-button"]') ||
    [...document.querySelectorAll('button')].find((b) => CTA.test(b.textContent.trim()));
  if (cta) {
    const txt = cta.textContent.trim();
    if (OWNED.test(txt)) return 'owned';
    if (/buy now|satın al|add to cart|sepete/i.test(txt)) return 'notfree';
    if (!window.__efgClicked) { window.__efgClicked = 1; cta.click(); return 'clicked'; }
    return 'wait';
  }
  const c = find(CONT);
  if (c) { c.click(); return 'wait'; }
  return 'wait';
})()`;
