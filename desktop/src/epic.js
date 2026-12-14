// Epic public free-games endpoint parsing (same logic as the browser extension).
const API = 'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions';

function pickSlug(e) {
  const raw =
    e.offerMappings?.[0]?.pageSlug || e.catalogNs?.mappings?.[0]?.pageSlug || e.productSlug || e.urlSlug;
  if (!raw || raw.startsWith('[')) return null;
  return raw.replace(/\/home$/, '');
}
const freeOffer = (list) =>
  list?.[0]?.promotionalOffers?.find((o) => o.discountSetting?.discountPercentage === 0);

async function fetchGames(lang, country) {
  const url = `${API}?locale=${lang}-${country}&country=${country}&allowCountries=${country}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const els = (await res.json())?.data?.Catalog?.searchStore?.elements ?? [];
  const now = Date.now();
  const current = [];
  const upcoming = [];
  for (const e of els) {
    const slug = pickSlug(e);
    const base = { id: e.id, title: e.title, slug, mystery: !slug };
    const a = freeOffer(e.promotions?.promotionalOffers);
    if (a && Date.parse(a.startDate) <= now && Date.parse(a.endDate) > now) {
      current.push({ ...base, start: a.startDate, end: a.endDate });
      continue;
    }
    const n = freeOffer(e.promotions?.upcomingPromotionalOffers);
    if (n) upcoming.push({ ...base, start: n.startDate, end: n.endDate });
  }
  upcoming.sort((x, y) => Date.parse(x.start) - Date.parse(y.start));
  return { current, upcoming };
}

module.exports = { fetchGames };
