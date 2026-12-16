# Afterglow

<img src="public/icon.svg" width="96" alt="Afterglow icon: a building at night with five lit rooms">

A personal tracker for games, movies, series, anime and manga, with PlayStation-style trophies.

**Open it: <https://mark-stessl.github.io/afterglow/>**

It runs in the browser and can be installed to the home screen. Without a server everything stays on your device.

## The rooms

| Room | Holds |
|---|---|
| Cinema | Movies, on the big screen |
| Game room | Games by console, with playtime and trophy lists |
| Living room | Series and anime, season by season with a TV guide |
| Bookshelf | Manga, chapter by chapter |
| Trophy room | A display case for platinums, scoreboard and release calendar |

## What it can do

- Search and add with covers and details (TVmaze, AniList, MangaDex, Wikipedia/Wikidata, TMDB with your own free key)
- Tick off trophies, paste an official list, or make one from a genre template (or with AI through your server)
- Import an anime list from AniList or MyAnimeList
- Backup and restore as a file
- With your own server: sync between devices, PlayStation and Steam import, notifications for new episodes and
  chapters, and guest access for up to five friends

## Your own server

The server is a small Cloudflare worker that runs on your own free account, one button to deploy.
See [worker/README.md](worker/README.md).

## Development

Vite, React, TypeScript and Tailwind CSS.

```sh
npm install
npm run dev
npm test
npm run build
```

A push to `main` builds and publishes the site with GitHub Pages.

- What changed: [CHANGELOG.md](CHANGELOG.md)
- How it was done and what was learned: [DONE.md](DONE.md)
- The first concept: [docs/CONCEPT.md](docs/CONCEPT.md)
