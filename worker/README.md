# Your own Afterglow server

Afterglow works without a server: everything stays in your browser. A server adds sync between your
devices, PlayStation and Steam import, new-episode and new-chapter notifications, and the manga checks.
It runs free on your own Cloudflare account, so your data and keys never touch anyone else's.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Mark-Stessl/afterglow/tree/main/worker)

1. Click the button, sign in to Cloudflare (or make a free account) and press **Deploy**.
   Cloudflare creates the server and its storage.
2. Copy the server's address, it looks like `https://afterglow-server.<your-name>.workers.dev`.
3. In Afterglow open **Settings → Server**, paste the address and press **Use this server**.
4. Press **First device? Set up sync**. Write the key down: it is the only way into your data,
   and you need it on your other devices.
5. Then connect PlayStation and Steam (your own Steam Web API key) in the same place.

## Friends on your server

You can share your server with up to 5 friends (**Settings → Guests**). Each guest gets their own key and their own
space: their library, sync, Steam link and notifications are stored apart from yours, and nobody sees anyone else's.
The owner adds and removes guests; removing a guest deletes their data.

The server's daily AI allowance (Cloudflare's free 10,000 neurons) is split equally between everyone, so with
one guest you each get 5,000. When your share is used up you get a notification and it renews the next day (midnight UTC).
Notification checks for new episodes and chapters run once per person every 30 minutes × the number of people.

## What is stored

Only a fingerprint (SHA-256) of each key, each person's synced library, push devices and Steam key.
PlayStation sign-in tokens stay in your browser and are only passed through.
