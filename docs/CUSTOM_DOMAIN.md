# Hosting `fluentui-compat` under `cascadiacollections.com`

**Status: Active on Cloudflare Pages** (`https://fluentui-compat.cascadiacollections.com/`).

- **Cloudflare Pages project**: `fluentui-compat` (`fluentui-compat.pages.dev`),
  connected to `cascadiacollections/fluentui-compat`.
- **Custom domain & TLS**: `fluentui-compat.cascadiacollections.com` is bound
  with Cloudflare DNS and an active Google Trust Services edge certificate.
- **Deployments**: Pushes to `main` deploy production automatically; pull
  requests receive Cloudflare Pages preview deployments. `.github/workflows/docs.yml`
  runs build validation on PRs and pushes without publishing a duplicate GitHub
  Pages copy.

---

## Site Build Contract

The marketing and API documentation site is built by a pure-Node static site
generator (`node site/build.mjs` -> `site/dist/`). It requires no `.NET`, DocFX,
or Rush runtime and emits a Cloudflare Pages `_headers` file alongside the
HTML/CSS/JS output.

Optional environment variables:

- `SITE_URL` — canonical origin used for `<link rel="canonical">`, Open Graph
  tags, JSON-LD, `robots.txt`, and `sitemap.xml` (default:
  `https://fluentui-compat.cascadiacollections.com`).
- `BASE_PATH` — optional path prefix for root-anchored paths such as `404.html`
  (defaults to the pathname of `SITE_URL`, normalized with leading/trailing `/`,
  e.g. `/`).

---

## DNS & TLS Architecture

- **DNS host**: `cascadiacollections.com` uses Cloudflare DNS
  (`ines.ns.cloudflare.com`, `jim.ns.cloudflare.com`).
- **HSTS preload**: `cascadiacollections.com` serves
  `Strict-Transport-Security: max-age=15552000; includeSubDomains; preload`.
  Every subdomain under `cascadiacollections.com` must serve a valid HTTPS
  certificate at all times.
- **Why Cloudflare Pages (not proxied GitHub Pages)**: On 2026-12-12,
  `cascadiacollections.com` suffered HTTP 526 errors because GitHub Pages'
  Let's Encrypt certificate renewal silently failed behind Cloudflare's proxy
  (see `cascadiacollections/www` `scripts/check-certificate.mjs`). Hosting
  directly on Cloudflare Pages gives native edge TLS issuance/renewal and
  matches `cascadiacollections.com` (`cascadiacollections/www`) and
  `podrapp.com` (`cascadiacollections/podr`).
- **Why a subdomain instead of `cascadiacollections.com/fluentui-compat/`**:
  `cascadiacollections.com` is served by its own Cloudflare Pages project
  (`cascadiacollections`). A subdomain keeps deployments cleanly decoupled
  without cross-repo builds or reverse-proxy Workers.

---

## Cloudflare Pages Configuration

### Dashboard Settings (GitHub Integration)

| Setting | Value |
| --- | --- |
| Project name | `fluentui-compat` |
| Production branch | `main` |
| Build command | `node site/build.mjs` |
| Build output directory | `site/dist` |
| Custom domain | `fluentui-compat.cascadiacollections.com` |

Environment variables (Production):

| Variable | Value |
| --- | --- |
| `NODE_VERSION` | `24` |
| `SITE_URL` | `https://fluentui-compat.cascadiacollections.com` |
| `BASE_PATH` | `/` |

*(For Preview deployments, `NODE_VERSION=24` and `BASE_PATH=/` are sufficient.)*

### Optional: Manual Deploy via Wrangler CLI

```sh
npx wrangler login
SITE_URL=https://fluentui-compat.cascadiacollections.com BASE_PATH=/ node site/build.mjs
npx wrangler pages deploy site/dist --project-name=fluentui-compat --branch=main
```

---

## Post-Merge Operations

1. **Verify live HTTPS, headers, and subpages**:
   ```sh
   curl -sI https://fluentui-compat.cascadiacollections.com/
   curl -sI https://fluentui-compat.cascadiacollections.com/api/
   ```
2. **Update the GitHub repository homepage**:
   ```sh
   gh api -X PATCH repos/cascadiacollections/fluentui-compat \
     -f homepage=https://fluentui-compat.cascadiacollections.com/
   ```
3. **Retire legacy GitHub Pages**:
   Once production is serving cleanly from Cloudflare Pages, disable GitHub
   Pages under **Repository Settings -> Pages** (`cascadiacollections/fluentui-compat`)
   so search engines only index `https://fluentui-compat.cascadiacollections.com/`.
4. **Certificate monitoring (`cascadiacollections/www`)**:
   `fluentui-compat.cascadiacollections.com` is included in `SITE_HOSTS` in
   `cascadiacollections/www`'s `scripts/check-certificate.mjs` for daily TLS
   and availability monitoring.
