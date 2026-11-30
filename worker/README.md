# Your own Afterglow server

Afterglow works without a server: everything stays in your browser. A server adds sync between your
devices, PlayStation and Steam import, and new-chapter checks for manga. It runs free on your own
Cloudflare account, so your data and keys never touch anyone else's.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Mark-Stessl/afterglow/tree/main/worker)

1. Click the button, sign in to Cloudflare (or make a free account) and press **Deploy**.
   Cloudflare creates the server and its storage.
2. Copy the server's address, it looks like `https://afterglow-server.<your-name>.workers.dev`.
3. In Afterglow open **Data → Connections → Server**, paste the address and press **Use this server**.
4. Press **First device? Set up sync**. Write the key down: it is the only way into your data,
   and you need it on your other devices.
5. Then connect PlayStation and Steam (your own Steam Web API key) in the same place.

`psn-worker.js` is the same worker Nightshelf uses (`Mark-Stessl/nightshelf/worker`). It stores only a
fingerprint of your key, your synced library and your Steam key; PlayStation sign-in tokens stay in
your browser and are only passed through.
