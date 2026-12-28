# How the catalog works

All 13 HTML paths remain addressable. Each public page loads deferred scripts in dependency order. The dashboard has a separate entry point and no storefront API key. Removing the generated Webflow runtime was possible because each public interaction now has a native implementation. The storefront uses no jQuery, Webflow bootstrap, custom cursor, Swiper or commerce widget.

| File in scripts | Responsibility |
| --- | --- |
| config.js, catalog-config.js | Service base URL and existing browser-visible catalog identifier |
| catalog-core.js | Data guards, URL construction, fetch deadlines, metadata caching, image fallback, cards and statuses |
| media.js | Allowed content images and outbound social links |
| shell.js | Navigation, footer and brand and category directories |
| taxonomy.js | Reviewed inventory labels, original backend aliases and brand snapshot |
| products.js | Search suggestions on public pages, shop filters, sort, history and append pagination |
| home.js | Automatic campaign and Top Products rotation, moving partner strip, and independently cancelable latest and ranked collections |
| product.js | ID verification, details and optional same-brand recommendations |
| content.js, events.js | Managed public content with reviewed static fallbacks and event archive |
| contact-us.js | Validated multipart submission and explicit delivery status |
| content-dashboard.js | Bearer-based login, session checks, editor forms, media management and ordering |

## URL and data rules

The catalog sends repeated brand and type parameters. Within each filter multiple values are alternatives. Filter groups can be combined. Selection and sorting create history entries. Changing a filter restarts on page one. Load more appends unique IDs and advances only on success. Reloading a filter URL intentionally starts on page one. The old price-based best-seller shortcut is removed.

Product IDs must be safe positive integers. Preserve barcode strings, including any leading zeroes and internal spaces. A trusted explicit image path can precede the encoded barcode JPG. The service did not supply image URLs in the audited detail set. Listings skip confirmed wrapped 404s for seven days from the oldest check. Detail pages always retry the canonical photo. Other failed requests end at one local asset. The fallback never counts as a recovered photo.

## Taxonomy maintenance

The snapshot fills holes in the metadata endpoints. New types remain discoverable through the live directory and filters. Refresh the snapshot as inventory changes. Match source labels case-insensitively and retain the exact variants for the API. Example aliases include Perfume and Perfumes, plus Nail Care Poduct and Nail Care Products. Vitamins belongs to Health & Wellness. Household Care covers Detergents and Air Freshener. The two Cleaning Tools rows are bottle brushes. Eye & Face Products has mixed inventory and remains ungrouped. Missing values and sentinel labels stay out of navigation. Product classification errors still require a business review.

Event links include the event ID. A previously selected event is used only to match a known gallery. Remote content is inserted as text, and the original creator cards stay in the blog HTML for the dashboard import feature.
