// Runs on Epic store pages, the checkout iframe and the login page.
// It only acts when the background worker says this tab is a claim tab.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const report = (status) => chrome.runtime.sendMessage({ type: 'report', status });
  const claiming = await chrome.runtime.sendMessage({ type: 'isClaiming' });
  if (!claiming) return;

  const OWNED = /in library|owned|kütüphanede|sahipsin|kütüphane/i;
  const PLACE_ORDER = /place order|sipariş|add to library|kütüphaneye ekle/i;
  const AGREE = /^(i agree|accept|kabul)/i;
  const CONTINUE = /^(continue|devam)/i;

  const buttons = (root = document) => [...root.querySelectorAll('button')];
  const findBtn = (re) => buttons().find((b) => !b.disabled && re.test(b.textContent.trim()));

  // Login page -> user must sign in first.
  if (location.pathname.startsWith('/id/login')) {
    report('login');
    return;
  }

  const isProductPage = window === window.top && /\/p\//.test(location.pathname);

  // Checkout buttons (iframe or /purchase page): agree + place order.
  async function checkoutLoop() {
    for (let i = 0; i < 90; i++) {
      const order = findBtn(PLACE_ORDER);
      if (order) {
        order.click();
        report('ordered');
        await sleep(2000);
        const agree = findBtn(AGREE);
        if (agree) agree.click();
        return;
      }
      const agree = findBtn(AGREE);
      if (agree) agree.click();
      await sleep(1000);
    }
  }

  if (!isProductPage) {
    await checkoutLoop();
    return;
  }

  // Product page.
  const CTA = /^(get|al|ücretsiz al|in library|owned|kütüphanede|buy now|satın al)$/i;
  const cta = async () =>
    document.querySelector('[data-testid="purchase-cta-button"]') ||
    buttons().find((b) => CTA.test(b.textContent.trim()));
  let btn = null;
  for (let i = 0; i < 40 && !btn; i++) {
    const c = findBtn(CONTINUE);
    if (c && document.querySelector('[role="dialog"], [class*="age"]')) c.click(); // mature-content gate
    btn = await cta();
    if (!btn) await sleep(750);
  }
  if (!btn) return report('error');

  if (OWNED.test(btn.textContent)) return report('owned');
  if (/buy now|satın al|add to cart|sepete/i.test(btn.textContent) && !/get|al$/i.test(btn.textContent.trim())) {
    return report('error'); // not free anymore
  }
  btn.click();

  // Wait until the button flips to "In Library".
  for (let i = 0; i < 120; i++) {
    await sleep(1000);
    if (location.pathname.startsWith('/id/login')) return;
    const b = await cta();
    if (b && OWNED.test(b.textContent)) return report('success');
  }
  report('error');
})();
