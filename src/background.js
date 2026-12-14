// Epic Free Games Claimer - service worker
const API = 'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions';
const ALARM_CHECK = 'check-free-games';
const ALARM_NEXT = 'next-offer-start';
const ALARM_TIMEOUT = 'claim-timeout';

const DEFAULT_COUNTRY = { en: 'US', tr: 'TR', es: 'ES', de: 'DE', fr: 'FR', pt: 'BR', ru: 'RU', it: 'IT', pl: 'PL' };
function locale() {
  const [l, r] = chrome.i18n.getUILanguage().split(/[-_]/);
  const lang = (l || 'en').toLowerCase();
  const country = (r && r.length === 2 ? r : DEFAULT_COUNTRY[lang] || 'US').toUpperCase();
  return { lang, country };
}
const t = (k, s) => chrome.i18n.getMessage(k, s) || k;

// ---------- Fetch & parse ----------
function pickSlug(e) {
  const raw =
    e.offerMappings?.[0]?.pageSlug ||
    e.catalogNs?.mappings?.[0]?.pageSlug ||
    e.productSlug ||
    e.urlSlug;
  if (!raw || raw.startsWith('[')) return null;
  return raw.replace(/\/home$/, '');
}

function findFreeOffer(list) {
  return list?.[0]?.promotionalOffers?.find((o) => o.discountSetting?.discountPercentage === 0);
}

async function fetchGames() {
  const { lang, country } = locale();
  const url = `${API}?locale=${lang}-${country}&country=${country}&allowCountries=${country}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const json = await res.json();
  const elements = json?.data?.Catalog?.searchStore?.elements ?? [];
  const now = Date.now();
  const current = [];
  const upcoming = [];

  for (const e of elements) {
    const img = (e.keyImages || []).find((i) => i.type === 'OfferImageWide') || e.keyImages?.[0];
    const slug = pickSlug(e);
    const base = { id: e.id, title: e.title, slug, image: img?.url || '', mystery: !slug };

    const active = findFreeOffer(e.promotions?.promotionalOffers);
    if (active && Date.parse(active.startDate) <= now && Date.parse(active.endDate) > now) {
      current.push({ ...base, start: active.startDate, end: active.endDate });
      continue;
    }
    const next = findFreeOffer(e.promotions?.upcomingPromotionalOffers);
    if (next) upcoming.push({ ...base, start: next.startDate, end: next.endDate });
  }
  upcoming.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  return { current, upcoming };
}

// ---------- Notifications ----------
function notify(id, title, message) {
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title,
    message
  });
}

// ---------- Check loop ----------
let checking = null;
function check() {
  if (!checking) checking = doCheck().finally(() => (checking = null));
  return checking;
}

async function doCheck() {
  const games = await fetchGames();
  const settings = await chrome.storage.sync.get({ autoClaim: true, notify: true });
  const st = await chrome.storage.local.get({ claimed: {}, notified: {}, queue: [], current: null });

  if (settings.notify) {
    for (const g of games.current) {
      const key = g.id + ':now';
      if (!st.notified[key]) {
        st.notified[key] = 1;
        notify(key, t('notifFreeNow'), g.mystery ? t('mysteryGame') : g.title);
      }
    }
    for (const g of games.upcoming) {
      const key = g.id + ':soon:' + g.start;
      if (!st.notified[key]) {
        st.notified[key] = 1;
        notify(key, t('notifUpcoming'), g.mystery ? t('mysteryGame') : g.title);
      }
    }
  }

  if (settings.autoClaim) {
    for (const g of games.current) {
      if (g.mystery || st.claimed[g.id]) continue;
      if (st.current?.id === g.id || st.queue.some((q) => q.id === g.id)) continue;
      st.queue.push(g);
    }
  }
  await chrome.storage.local.set(st);

  // Wake up exactly when the next offer (e.g. holiday daily games) starts.
  const next = games.upcoming.map((g) => Date.parse(g.start)).filter((x) => x > Date.now())[0];
  if (next) chrome.alarms.create(ALARM_NEXT, { when: next + 60_000 });

  await startNext();
  return games;
}

// ---------- Claim queue ----------
async function startNext() {
  const st = await chrome.storage.local.get({ queue: [], current: null });
  if (st.current) return;
  const game = st.queue.shift();
  if (!game) return;
  // Claim in English so the button texts are identical for every user: the rule below only affects this one tab.
  const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [1],
    addRules: [{
      id: 1,
      priority: 1,
      action: { type: 'modifyHeaders', requestHeaders: [{ header: 'Accept-Language', operation: 'set', value: 'en-US,en;q=0.9' }] },
      condition: { tabIds: [tab.id], resourceTypes: ['main_frame', 'sub_frame', 'xmlhttprequest'] }
    }]
  });
  await chrome.tabs.update(tab.id, { url: `https://store.epicgames.com/en-US/p/${game.slug}` });
  await chrome.storage.local.set({
    queue: st.queue,
    current: { id: game.id, title: game.title, tabId: tab.id, ordered: false }
  });
  chrome.alarms.create(ALARM_TIMEOUT, { delayInMinutes: 3 });
}

async function finish(status) {
  const st = await chrome.storage.local.get({ claimed: {}, queue: [], current: null });
  const cur = st.current;
  if (!cur) return;
  chrome.alarms.clear(ALARM_TIMEOUT);
  chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [1] }).catch(() => {});
  try { await chrome.tabs.remove(cur.tabId); } catch {}

  if (status === 'success' || status === 'owned') {
    st.claimed[cur.id] = Date.now();
    notify('claimed:' + cur.id, t('notifClaimed'), cur.title);
  } else if (status === 'login') {
    st.queue = [];
    notify('login', t('notifLoginTitle'), t('notifLoginMsg'));
  } else {
    notify('fail:' + cur.id, t('notifFailed'), cur.title);
  }
  st.current = null;
  await chrome.storage.local.set(st);
  await startNext();
}

chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name === ALARM_CHECK || a.name === ALARM_NEXT) {
    check().catch(console.error);
  } else if (a.name === ALARM_TIMEOUT) {
    const { current } = await chrome.storage.local.get({ current: null });
    await finish(current?.ordered ? 'success' : 'timeout');
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const { current } = await chrome.storage.local.get({ current: null });
  if (current && current.tabId === tabId) await finish(current.ordered ? 'success' : 'closed');
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(ALARM_CHECK, { periodInMinutes: 180, delayInMinutes: 0.2 });
});
chrome.runtime.onStartup.addListener(() => check().catch(console.error));

// ---------- Messaging ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === 'isClaiming') {
      const { current } = await chrome.storage.local.get({ current: null });
      sendResponse(!!current && current.tabId === sender.tab?.id);
    } else if (msg.type === 'report') {
      const { current } = await chrome.storage.local.get({ current: null });
      if (!current || current.tabId !== sender.tab?.id) return sendResponse(false);
      if (msg.status === 'ordered') {
        current.ordered = true;
        await chrome.storage.local.set({ current });
        chrome.alarms.create(ALARM_TIMEOUT, { delayInMinutes: 0.5 });
      } else {
        await finish(msg.status);
      }
      sendResponse(true);
    } else if (msg.type === 'getGames') {
      try {
        const games = await check();
        const { claimed } = await chrome.storage.local.get({ claimed: {} });
        sendResponse({ ok: true, ...games, claimed });
      } catch (e) {
        sendResponse({ ok: false, error: String(e) });
      }
    }
  })();
  return true;
});
