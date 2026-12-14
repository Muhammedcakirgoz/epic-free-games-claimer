const { app, BrowserWindow, Tray, Menu, Notification, nativeImage, shell, session } = require('electron');
const fs = require('fs');
const path = require('path');
const { fetchGames } = require('./epic');
const CLAIM_STEP = require('./claimStep');
const { parseLocale, makeT } = require('./i18n');

const PARTITION = 'persist:epic'; // keeps the Epic login between launches
let loc = { lang: 'en', country: 'US' };
let t = makeT('en');

if (!app.requestSingleInstanceLock()) app.quit();

// ---------- tiny JSON store ----------
const file = () => path.join(app.getPath('userData'), 'state.json');
let state = { autoClaim: true, notify: true, claimed: {}, notified: {} };
const load = () => {
  try { state = { ...state, ...JSON.parse(fs.readFileSync(file(), 'utf8')) }; } catch {}
};
const save = () => {
  try { fs.writeFileSync(file(), JSON.stringify(state)); } catch {}
};

const log = (...a) => {
  try { fs.appendFileSync(path.join(app.getPath('userData'), 'log.txt'), new Date().toISOString() + ' ' + a.join(' ') + '\n'); } catch {}
};

function toast(title, body) {
  log('toast:', title, '-', body);
  if (state.notify && Notification.isSupported()) new Notification({ title, body }).show();
}

// ---------- login ----------
let loginWin = null;
function openLogin() {
  if (loginWin) return loginWin.focus();
  loginWin = new BrowserWindow({
    width: 520, height: 720, title: 'Epic Games',
    webPreferences: { partition: PARTITION }
  });
  loginWin.setMenuBarVisibility(false);
  loginWin.loadURL('https://www.epicgames.com/id/login?redirectUrl=' + encodeURIComponent('https://store.epicgames.com/'));
  loginWin.webContents.on('did-navigate', (_e, url) => {
    if (url.startsWith('https://store.epicgames.com/')) {
      loginWin.close();
      toast('Epic Free Games Claimer', t('signedIn'));
      check();
    }
  });
  loginWin.on('closed', () => (loginWin = null));
}

// ---------- claiming ----------
const queue = [];
let busy = false;

async function claim(game) {
  const win = new BrowserWindow({
    width: 1000, height: 800, show: false,
    webPreferences: { partition: PARTITION, backgroundThrottling: false }
  });
  win.setMenuBarVisibility(false);
  // English UI so the button texts are the same for everyone.
  win.loadURL(`https://store.epicgames.com/en-US/p/${game.slug}`);

  let result = 'timeout';
  for (let i = 0; i < 180; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    if (win.isDestroyed()) { result = 'closed'; break; }
    const states = [];
    for (const f of win.webContents.mainFrame.framesInSubtree) {
      try { states.push(await f.executeJavaScript(CLAIM_STEP)); } catch {}
    }
    if (i % 5 === 0) log('claim', game.title, 'lang=' + (await win.webContents.executeJavaScript('document.documentElement.lang').catch(() => '?')), 't=' + i, 'url=' + win.webContents.getURL().slice(0, 80), 'states=' + states.join(','));
    if (states.includes('login')) { result = 'login'; break; }
    if (states.includes('notfree')) { result = 'notfree'; break; }
    if (states.includes('captcha')) { if (!win.isVisible()) win.show(); continue; } // user solves it
    if (states.includes('owned')) { result = 'success'; break; }
  }
  if (!win.isDestroyed()) win.destroy();
  return result;
}

async function processQueue() {
  if (busy) return;
  busy = true;
  while (queue.length) {
    const g = queue.shift();
    const r = await claim(g);
    log('claim result:', g.title, r);
    if (r === 'success') {
      state.claimed[g.id] = Date.now();
      save();
      toast(t('added'), g.title);
    } else if (r === 'login') {
      queue.length = 0;
      toast(t('signInTitle'), t('openingSignIn'));
      openLogin();
    } else if (r !== 'notfree') {
      toast(t('failed'), g.title);
    }
  }
  busy = false;
}

// ---------- check loop ----------
let nextTimer = null;
async function check() {
  try {
    const { current, upcoming } = await fetchGames(loc.lang, loc.country);
    const mystery = t('mystery');
    for (const g of current) {
      const k = g.id + ':now';
      if (!state.notified[k]) {
        state.notified[k] = 1;
        toast(t('freeNow'), g.mystery ? mystery : g.title);
      }
      if (state.autoClaim && !g.mystery && !state.claimed[g.id] && !queue.some((q) => q.id === g.id)) queue.push(g);
    }
    for (const g of upcoming) {
      const k = g.id + ':soon:' + g.start;
      if (!state.notified[k]) {
        state.notified[k] = 1;
        toast(t('comingSoon'), g.mystery ? mystery : g.title);
      }
    }
    save();
    // wake up right when the next offer (holiday daily games) starts
    clearTimeout(nextTimer);
    const next = upcoming.map((g) => Date.parse(g.start)).find((x) => x > Date.now());
    if (next) nextTimer = setTimeout(check, Math.min(next - Date.now() + 60000, 2 ** 31 - 1));
    processQueue();
  } catch (e) {
    console.error(e);
  }
}

// ---------- tray ----------
let tray;
function buildMenu() {
  return Menu.buildFromTemplate([
    { label: t('checkNow'), click: check },
    { label: t('autoClaim'), type: 'checkbox', checked: state.autoClaim, click: (i) => { state.autoClaim = i.checked; save(); } },
    { label: t('notifications'), type: 'checkbox', checked: state.notify, click: (i) => { state.notify = i.checked; save(); } },
    { label: t('startWithOs'), type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: t('signIn'), click: openLogin },
    { label: t('openLauncher'), click: () => shell.openExternal('com.epicgames.launcher://store/free-games') },
    { label: t('openLog'), click: () => shell.openPath(path.join(app.getPath('userData'), 'log.txt')) },
    { type: 'separator' },
    { label: t('quit'), click: () => app.quit() }
  ]);
}

app.whenReady().then(async () => {
  app.setAppUserModelId('com.github.epicfreegamesclaimer'); // required for Windows toasts
  load();
  loc = parseLocale(app.getSystemLocale());
  t = makeT(loc.lang);
  log('started, locale=' + loc.lang + '-' + loc.country);
  // Always talk to Epic in English so the claim script works in every language.
  const ses = session.fromPartition(PARTITION);
  ses.setUserAgent(ses.getUserAgent(), 'en-US,en;q=0.9');
  const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'build', 'icon.png')).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('Epic Free Games Claimer');
  tray.setContextMenu(buildMenu());
  tray.on('click', () => tray.popUpContextMenu(buildMenu()));

  // first run: ask for login if there are no Epic session cookies yet
  const cookies = await session.fromPartition(PARTITION).cookies.get({ domain: 'epicgames.com' });
  if (!cookies.some((c) => /EPIC_SSO|EPIC_BEARER/i.test(c.name))) openLogin();

  check();
  setInterval(check, 3 * 60 * 60 * 1000);
});

app.on('window-all-closed', () => {}); // keep running in the tray
