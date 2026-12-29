# GEM Egypt | Product catalog

Static, multipage site for browsing the GEM Egypt portfolio. The storefront uses HTML, CSS and browser JavaScript with no build step, package install or runtime framework. Keep the project-relative URLs when publishing under a repository path.

## Local review

Run `python3 -m http.server 8080 --bind 127.0.0.1` at the repository root. Open [the homepage](http://127.0.0.1:8080/), [Vitamins](http://127.0.0.1:8080/shop.html?type=Vitamins) and [product 4470](http://127.0.0.1:8080/product.html?id=4470). The live service controls which origins can fetch data. Use the isolated tests below for repeatable local review.

## Checks

Use Node 22+ and Python 3.11+ in a virtual environment.

```sh
npm test
python -m pip install -r tools/requirements.txt
python -m playwright install chromium
python tests/browser.py
```

Set CHROME to an installed Chromium executable if needed. Browser tests serve a temporary loopback site, intercept API traffic and block other remote requests. The editor's optional drag-and-drop dependency does not load during those tests.

## Read-only audit

Set GEM_CATALOG_KEY in your local environment from the approved storefront configuration. Never put editor credentials in the storefront. A full run reads thousands of URLs. Start with low concurrency, monitor the service and retain the results privately.

```sh
python tools/audit.py ../scan --jobs 3 --details
python tools/report.py ../scan ../private-reports
python tools/misses.py ../scan > ../misses.js
```

The scanner resumes existing checkpoints. Use a new directory for a fresh audit. Inspect network errors before reusing files. Check the reported row count, ID uniqueness, detail coverage and image status breakdown before replacing scripts/misses.js with the reviewed output. Import barcode columns as text. Never commit the scan or generated item-level reports.

## Release and rollback

1. Run both suites and review the [validation notes](docs/validation.md). Inspect filter history, contact error states, editor authorization and responsive pages on staging.
2. Publish the tested commit to the configured Pages source. Confirm the build succeeded and inspect all three catalog URLs under the actual hosting path. The repository does not configure DNS or the custom domain.
3. Check the public hostname independently. Its original HTML contained hosting-provider additions. If a separate server hosts the domain, deploy the same HTML, scripts, styles and assets together through its existing release process. Do not upload local audit files.
4. For a merge commit, use `git revert -m 1 MERGE_SHA` on a rollback branch, review and merge. For a squash, revert the single commit. Redeploy the previous complete site on any separate host, invalidate stale HTML and scripts, and repeat the smoke checks. No database migration is involved.

See [architecture](docs/architecture.md), [review notes](docs/validation.md) and [changes](CHANGELOG.md).

## Temporarily hide products without photos

The storefront currently sets `HIDE_PRODUCTS_WITHOUT_IMAGES = true` in
`scripts/catalog-core.js`. Lists exclude products without a local barcode photo
or supplied image URL. Cards whose image candidates all fail are removed.
Direct product pages also hide unavailable photos. No database products are deleted.

To show these products again:
1. Set `HIDE_PRODUCTS_WITHOUT_IMAGES = false` in `scripts/catalog-core.js`.
2. Change the catalog-core.js version query in all HTML pages to a new value.
3. Commit to GitHub and upload that script and the changed HTML pages to cPanel.
4. Reload the site; products without photos will use the existing placeholder.

API totals/pagination can still include hidden products; some pages may contain
fewer cards. This temporary rule does not change the order app or its API.
