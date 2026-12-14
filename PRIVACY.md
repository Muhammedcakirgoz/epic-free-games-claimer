# Privacy Policy

Epic Free Games Claimer does **not** collect, store, or transmit any personal data to the developer or any third party.

- **No accounts, no servers, no analytics, no tracking.** There is no backend.
- **Your Epic login stays on your device.** The browser extension uses the Epic session already signed in your browser. The desktop app keeps its own Epic session in a local browser profile on your computer. Your password is never read or stored by this project.
- **Network requests** go only to Epic Games (`store-site-backend-static.ak.epicgames.com` for the public free-games list, and `store.epicgames.com` / `www.epicgames.com` to claim the games).
- **Local data** (settings, which games were already claimed) is stored only on your device (`chrome.storage` for the extension, a small `state.json` file for the desktop app).
- **Permissions** requested by the extension: `storage` (settings), `alarms` (periodic checks), `notifications` (alerts), `tabs` (open and close the claim tab), `declarativeNetRequest` (set an English `Accept-Language` header on the claim tab only, so the page looks the same for every user).

This project is open source (MIT). Read the code to verify these claims.
