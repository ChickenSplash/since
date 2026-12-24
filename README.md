# Since

[since.chickensplash.dpdns.org](https://since.chickensplash.dpdns.org/): a page that counts the days since 19 July 2026, in six themes. In one of them the count is a city of cats that gains a resident a day.

| Folder | What is in it |
|---|---|
| `site/` | Everything the page serves, as it is: no build step, except for `site/city/app.js`. `site/theme.js` says how to add a theme. |
| `city/` | The source of the city theme, its tests and its test page, and the server that runs its residents for everybody. See [its README](city/README.md). |
| `nginx.conf`, `docker-compose.yml` | The two containers: `since` serves `site/`, and `since-city` runs the city's residents, reached only through the first at `/city/live`. |

Each theme has an address of its own, such as `/city`. The plain address picks one at random.

## Deploying

1. If anything in `city/` changed, run `npm test` and `npm run build:live` there.
2. Commit and push.
3. On the server, `git pull --ff-only` in the checkout. `site/` is mounted, so for the page that is all.
4. If `city/src` or `city/server` changed, also `docker compose up -d --build city`. Pages carry on by themselves meanwhile and rejoin.
5. If `nginx.conf` changed, also `docker compose up -d --force-recreate site`: it is mounted as a single file, which a pull replaces.

If the page and the server stop understanding each other, raise `VERSION` in `city/src/net/wire.ts`: pages loaded before then keep a city of their own until they are reloaded.

Credits for the art, sounds and music are in `site/credits.txt`.
