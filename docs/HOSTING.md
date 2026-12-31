# Putting the site online

Every page is made when the site is built — the nine events' too, each at its own address (`/events/prodigy`) — so any of them can be opened directly, refreshed and shared without going through the home page or the journey. What the web host has to do for that depends on its kind.

| Host | How | Event addresses |
|---|---|---|
| Vercel, Netlify and the like | point it at the repository: it finds Next.js by itself | work as they are |
| A server of your own with Node 20+ | `npm ci && npm run build && npm start` (port 3000), behind the web server | work as they are, if everything is passed on to it |
| A web host that only serves files (Apache, cPanel, GitHub Pages) | `npm run build:files`, then upload what is inside `out/`, the hidden `.htaccess` with it | work as they are: each is a folder with its page in it |

**Before building**

- `NEXT_PUBLIC_SITE_URL` — the address the site will have, if it isn't `https://auceg.acm.org` (share cards, the sitemap and canonical links are written with it): `NEXT_PUBLIC_SITE_URL=https://example.org npm run build`.
- **The soundtrack** isn't in the repository (docs/ASSETS.md §2). Without the file the journey has no music; everything else on the site is heard all the same (docs/SOUND.md).
- `npm run reports` says which events still have no report link, and whether the ones given open for anyone.

**As plain files**

- The site has to sit at the root of its address (`https://example.org/`, not `https://example.org/acm/`).
- `out/.htaccess` (from `scripts/htaccess`) sends what `next start` otherwise would: how long browsers keep each kind of file, the types of the newer picture formats, the 404 page. Other web servers need the same in their own words; without it everything works, only photographs are asked about more often than they need to be.
- `out/media/explore`, `out/media/team` and `out/media/crew/originals` are the photographs as supplied. The site never sends them (it uses `out/photos`), so they needn't be uploaded: about 45 MB less.

**Checking it**, wherever it is: `node scripts/qa/event-pages.mjs https://the-address` opens every event's page by itself, refreshes it, and reads its share card.
