# Epic Free Games Claimer

Never miss a free game on the Epic Games Store again. Two free, open-source ways to claim them automatically, including the **holiday daily giveaways**:

- **Desktop app** (Windows, macOS, Linux): a tray app, no browser needed. Perfect if you use the Epic Games Launcher.
- **Browser extension** (Chrome, Edge, Brave): lightweight, uses the Epic session already signed in your browser.

Claimed games are added to your **Epic account**, so they show up in the Epic Games Launcher library right away.

> Türkçe için aşağı kaydır / Scroll down for Turkish.

## Features
- Auto-claims every new free game, including daily holiday games (it wakes up exactly when each new offer starts)
- Desktop notifications: free now, coming soon, added to library
- Mystery games are detected and claimed automatically once revealed
- Works worldwide: uses your region, and always claims through the English store UI so it works in every language
- UI languages: English, Türkçe, Español, Deutsch, Français, Português (BR), Русский, Italiano, Polski
- No password stored, no server, no tracking. See [PRIVACY.md](PRIVACY.md)

## Desktop app
1. Download the installer for your system from the [**Releases**](../../releases) page (`.exe`, `.dmg` or `.AppImage`).
2. Start it and sign in to Epic once in the window that opens.
3. That's it. It lives in your system tray and claims games in the background. Right-click (or click) the tray icon for options.

Notes:
- The installers are **unsigned**. Windows SmartScreen may warn "unknown publisher" (More info, then Run anyway). On macOS, right-click the app and choose Open.
- If Epic asks for a captcha, the app opens its window so you can solve it once.
- Run from source: `cd desktop && npm install && npm start`

## Browser extension
- Download `epic-free-games-claimer-extension.zip` from [Releases](../../releases) and unzip it, or clone this repo.
- Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder that contains `manifest.json`.
- Sign in to <https://store.epicgames.com> in the same browser.

Use either the desktop app **or** the extension, not both at once.

## How it works
It reads Epic's public `freeGamesPromotions` endpoint. For each free game it opens the store page (in a hidden window or background tab), clicks **Get**, confirms the free order, and closes the page. Epic may change its website at any time; if auto-claiming breaks, notifications keep working and you can open an issue. The selectors live in `desktop/src/claimStep.js` and `src/content.js`.

## Contributing
Issues and pull requests are welcome. To add a language, add a block to `desktop/src/i18n.js` and a folder in `_locales/` (copy `en`). Native-speaker corrections to existing translations are very welcome.

## Disclaimer
Not affiliated with or endorsed by Epic Games. Automating the store may be against Epic's Terms of Service; use at your own risk. Provided "as is" under the MIT license.

---

## Türkçe

Epic Games Store'un ücretsiz oyunlarını (yılbaşı günlük oyunları dahil) otomatik olarak hesabına ekleyen iki ücretsiz, açık kaynaklı yol:

- **Masaüstü uygulaması** (Windows, macOS, Linux): tarayıcı gerekmez, Epic Games Launcher kullananlar için ideal.
- **Tarayıcı eklentisi** (Chrome, Edge, Brave).

Alınan oyunlar Epic hesabına eklenir, yani Epic Games Launcher kütüphanende hemen görünür.

**Kurulum (masaüstü):** [Releases](../../releases) sayfasından sisteminin kurulum dosyasını indir, çalıştır ve açılan pencerede bir kez Epic'e giriş yap. Sonrası otomatik. Kurulum dosyaları imzasız olduğu için Windows "bilinmeyen yayıncı" uyarısı verebilir (Ek bilgi, sonra Yine de çalıştır).

**Kurulum (eklenti):** Releases'ten zip'i indirip aç, `chrome://extensions` sayfasında Geliştirici modunu aç, **Paketlenmemiş öğe yükle** ile klasörü seç, aynı tarayıcıda store.epicgames.com'a giriş yap.

Masaüstü uygulaması ile eklentiyi aynı anda kullanma, biri yeterli.

## License
MIT
