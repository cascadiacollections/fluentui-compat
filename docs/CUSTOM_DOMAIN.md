# Hosting `fluentui-compat` under `cascadiacollections.com`

This repository's marketing and API documentation site is built by a pure-Node
static site generator (`node site/build.mjs` -> `site/dist/`). It requires no
`.NET`, DocFX, or Rush runtime and emits a Cloudflare Pages `_headers` file
alongside the HTML/CSS/JS output.

It reads two optional environment variables:

- `SITE_URL` — canonical origin used for `<link rel="canonical">`, Open Graph
  tags, JSON-LD, `robots.txt`, and `sitemap.xml` (default:
  `https://fluentui-compat.cascadiacollections.com`). Accepts
  `steps.pages.outputs.base_url` directly with or without a trailing slash.
- `BASE_PATH` — optional path prefix for root-anchored paths such as `404.html`
  (defaults to the pathname of `SITE_URL`, normalized with leading/trailing `/`,
  e.g. `/` or `/fluentui-compat/`).

In the meantime, `.github/workflows/docs.yml` deploys the same site to GitHub
Pages at `https://cascadiacollections.github.io/fluentui-compat/` using
`steps.pages.outputs.base_url`.

---

## Important DNS & TLS Constraints

- **DNS host**: `cascadiacollections.com` uses Cloudflare DNS
  (`ines.ns.cloudflare.com`, `jim.ns.cloudflare.com`).
- **HSTS preload**: `cascadiacollections.com` serves
  `Strict-Transport-Security: max-age=15552000; includeSubDomains; preload`.
  Every subdomain under `cascadiacollections.com` **must** serve a valid HTTPS
  certificate immediately; browsers will refuse plain HTTP or invalid TLS.
- **Do not proxy GitHub Pages through Cloudflare (orange cloud)**: On
  2026-12-12, `cascadiacollections.com` suffered HTTP 526 errors because GitHub
  Pages' Let's Encrypt certificate renewal silently failed behind Cloudflare's
  proxy (see `cascadiacollections/www` `scripts/check-certificate.mjs`). Use
  **Cloudflare Pages** (Path 1, native Cloudflare TLS — recommended) or
  **GitHub Pages with DNS-only / grey cloud** (Path 2, direct Let's Encrypt
  renewal).
- **Why a subdomain instead of `cascadiacollections.com/fluentui-compat/`**:
  `cascadiacollections.com` is served from its own Cloudflare Pages project
  (`cascadiacollections`, connected to `cascadiacollections/www`). A subdomain
  keeps deployments decoupled without cross-repo builds or reverse-proxy Workers.

---

## Path 1 (Recommended): Cloudflare Pages

Matches how `cascadiacollections.com` (`cascadiacollections/www`) and
`podrapp.com` (`cascadiacollections/podr`) are hosted. Cloudflare issues and
renews TLS automatically, honors `site/dist/_headers`, gives full HSTS
`includeSubDomains; preload` compliance, and provides preview deployments per
branch/PR.

### Option 1A: GitHub Integration (Dashboard — recommended)

1. In the Cloudflare dashboard (**Workers & Pages -> Create -> Pages -> Connect to Git**),
   select `cascadiacollections/fluentui-compat` with these settings:

   | Setting | Value |
   | --- | --- |
   | Project name | `fluentui-compat` |
   | Production branch | `main` |
   | Build command | `node site/build.mjs` |
   | Build output directory | `site/dist` |

2. Set environment variables (Production):

   | Variable | Value |
   | --- | --- |
   | `NODE_VERSION` | `24` |
   | `SITE_URL` | `https://fluentui-compat.cascadiacollections.com` |
   | `BASE_PATH` | `/` |

   *(For Preview deployments, `NODE_VERSION=24` and `BASE_PATH=/` are sufficient.)*

3. Attach the custom domain:
   - Open the `fluentui-compat` Pages project -> **Custom domains** -> **Set up a custom domain**.
   - Enter `fluentui-compat.cascadiacollections.com` and confirm DNS creation.
   - Cloudflare automatically creates the CNAME record and provisions an edge
     TLS certificate (typically active within 1–2 minutes).

### Option 1B: Direct Upload via Wrangler CLI (Alternative)

If you prefer deploying directly from a local shell or GitHub Actions instead of
connecting the repository in the Cloudflare dashboard:

```sh
# One-time login and project creation
npx wrangler login
npx wrangler pages project create fluentui-compat --production-branch=main

# Build and deploy production
SITE_URL=https://fluentui-compat.cascadiacollections.com BASE_PATH=/ node site/build.mjs
npx wrangler pages deploy site/dist --project-name=fluentui-compat --branch=main
```

Then attach `fluentui-compat.cascadiacollections.com` under the `fluentui-compat`
Pages project's **Custom domains** tab in Cloudflare (or via the Cloudflare API
for zone `cascadiacollections.com`).

### Avoid Duplicate Indexing After Cutover

Once `https://fluentui-compat.cascadiacollections.com/` is serving HTTP 200 over
HTTPS, either disable GitHub Pages on `cascadiacollections/fluentui-compat`
(**Settings -> Pages**) or remove the `deploy` job in `.github/workflows/docs.yml`
(keeping the PR `validate` job) so search engines do not index both
`cascadiacollections.github.io/fluentui-compat/` and the custom domain.

---

## Path 2 (Fallback): GitHub Pages Custom Domain

If you prefer keeping hosting on GitHub Pages via `.github/workflows/docs.yml`
with zero Cloudflare Pages setup:

1. **(Recommended) Verify `cascadiacollections.com` in the GitHub org**:
   In GitHub (**Organization `cascadiacollections` -> Settings -> Pages -> Add a domain**),
   verify `cascadiacollections.com` using the `_github-pages-challenge-cascadiacollections`
   TXT record in Cloudflare DNS to prevent subdomain takeover.
2. **Add a DNS-only CNAME record in Cloudflare**:

   | Type | Name | Target | Proxy status |
   | --- | --- | --- | --- |
   | `CNAME` | `fluentui-compat` | `cascadiacollections.github.io` | **DNS only (grey cloud)** |

   > **Warning**: Keep Proxy status set to **DNS only (grey cloud)**. Enabling
   > the orange-cloud proxy blocks GitHub Pages' HTTP-01 Let's Encrypt renewal
   > and can cause silent TLS expiry / HTTP 526 outages.

3. **Bind the custom domain in GitHub Pages**:
   Once `dig +short CNAME fluentui-compat.cascadiacollections.com` returns
   `cascadiacollections.github.io.`:

   ```sh
   gh api -X PUT repos/cascadiacollections/fluentui-compat/pages \
     -f cname=fluentui-compat.cascadiacollections.com \
     -F https_enforced=true
   ```

   Wait 1–5 minutes for Let's Encrypt certificate issuance, then verify:

   ```sh
   gh api repos/cascadiacollections/fluentui-compat/pages \
     --jq '{cname, html_url, https_enforced, https_certificate}'
   ```

4. **Re-run `.github/workflows/docs.yml`**:

   ```sh
   gh workflow run docs.yml -R cascadiacollections/fluentui-compat
   ```

   GitHub Pages automatically 301-redirects
   `https://cascadiacollections.github.io/fluentui-compat/*` to
   `https://fluentui-compat.cascadiacollections.com/*`.

---

## Post-Cutover Checklist (Both Paths)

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
3. **Update repository docs & package metadata**:
   - Point links in `README.md`, `packages/*/README.md`, and
     `packages/fluentui-compat/package.json` (`homepage`) to
     `https://fluentui-compat.cascadiacollections.com/`.
4. **Update `cascadiacollections/www` (only after DNS & TLS are live)**:
   - Update the `FluentUI Compat` card link in `index.html` from
     `https://cascadiacollections.github.io/fluentui-compat/` to
     `https://fluentui-compat.cascadiacollections.com/`.
   - Add `fluentui-compat.cascadiacollections.com` to `SITE_HOSTS` in
     `scripts/check-certificate.mjs` (or `.github/workflows/certificate.yml`) so
     the daily certificate check monitors the subdomain too.
