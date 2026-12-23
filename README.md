# Since

[since.chickensplash.dpdns.org](https://since.chickensplash.dpdns.org/): a page that counts the days since 19 July 2026, in six themes. In one of them the count is a city of cats that gains a resident a day.

| Folder | What is in it |
|---|---|
| `site/` | Everything the page serves, as it is: no build step, except for `site/city/app.js`. `site/theme.js` says how to add a theme. |
| `city/` | The source of the city theme, its tests and its test page. See [its README](city/README.md). |
| `nginx.conf`, `docker-compose.yml` | The container that serves `site/`. |

Each theme has an address of its own, such as `/city`. The plain address picks one at random.

## Deploying

1. If anything in `city/` changed, run `npm test` and `npm run build:live` there.
2. Commit and push.
3. On the server, `git pull --ff-only` in the checkout. `site/` is mounted, so that is all.
4. If `nginx.conf` changed, also `docker compose up -d --force-recreate`: it is mounted as a single file, which a pull replaces.

Credits for the art, sounds and music are in `site/credits.txt`.
