const t = (k, s) => chrome.i18n.getMessage(k, s) || k;
const fmt = (iso) =>
  new Date(iso).toLocaleString(chrome.i18n.getUILanguage(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
document.querySelectorAll('[data-i18n-title]').forEach((el) => (el.title = t(el.dataset.i18nTitle)));

for (const key of ['autoClaim', 'notify']) {
  const box = document.getElementById(key);
  chrome.storage.sync.get({ [key]: true }).then((v) => (box.checked = v[key]));
  box.addEventListener('change', () => chrome.storage.sync.set({ [key]: box.checked }));
}

function render(list, el, games, claimed, upcoming) {
  el.replaceChildren();
  if (!games.length) {
    const li = document.createElement('li');
    li.textContent = t('noGames');
    li.style.padding = '8px';
    el.append(li);
    return;
  }
  for (const g of games) {
    const li = document.createElement('li');
    const img = document.createElement('img');
    img.src = g.image;
    img.alt = '';
    const info = document.createElement('div');
    info.className = 'info';
    const title = document.createElement('div');
    title.className = 'title';
    if (g.slug) {
      const a = document.createElement('a');
      a.href = `https://store.epicgames.com/p/${g.slug}`;
      a.target = '_blank';
      a.textContent = g.title;
      title.append(a);
    } else {
      title.textContent = t('mysteryGame');
    }
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = upcoming ? t('startsAt', [fmt(g.start)]) : t('until', [fmt(g.end)]);
    if (!upcoming && claimed[g.id]) {
      const b = document.createElement('span');
      b.className = 'badge';
      b.textContent = ' ✓ ' + t('claimed');
      meta.append(b);
    }
    info.append(title, meta);
    li.append(img, info);
    el.append(li);
  }
}

async function load() {
  const status = document.getElementById('status');
  status.textContent = '';
  const res = await chrome.runtime.sendMessage({ type: 'getGames' });
  if (!res?.ok) {
    status.textContent = t('loadError');
    return;
  }
  render(null, document.getElementById('current'), res.current, res.claimed, false);
  render(null, document.getElementById('upcoming'), res.upcoming, res.claimed, true);
}

document.getElementById('refresh').addEventListener('click', load);
load();
