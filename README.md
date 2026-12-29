# Since

[since.chickensplash.dpdns.org](https://since.chickensplash.dpdns.org/): a page that counts the days since 19 July 2026, in five themes. At `/city` is something else: a city of cats that gains a resident a day, to walk and drive about in. It is an app of its own, from another repo, and only its address is here.

| Folder | What is in it |
|---|---|
| `site/` | Everything the page serves, as it is: no build step. `site/theme.js` says how to add a theme. |
| `nginx.conf`, `docker-compose.yml` | The container `since`, which serves `site/` and passes `/city/` on to the container `cat-city`. |

Each theme has an address of its own, such as `/gothic`. The plain address picks one at random.

## Deploying

1. Commit and push.
2. On the server, `git pull --ff-only` in the checkout. `site/` is mounted, so for the page that is all.
3. If `nginx.conf` changed, also `docker compose up -d --force-recreate site`: it is mounted as a single file, which a pull replaces.

Credits for the art, sounds and music are in `site/credits.txt`.
