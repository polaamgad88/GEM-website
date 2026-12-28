# 28 December 2026

- Added a shared release version to local CSS and script URLs on every HTML page so browsers fetch matching assets after a deployment. This addresses mixed old/new catalog styling observed on the live domain; product photos absent from the API still use the GEM placeholder.
- Replaced text arrows with consistent chevrons, refreshed the Shopify button, set the homepage tab title to GEM Egypt and added an icon cropped from the existing GEM logo across the site. The banner now slides continuously until explicitly paused; arrow and dot interactions restart its timer.
- Restored the rotating, responsive original campaign banners, the Revolution of Beauty artwork, six brand campaigns, the Top Products feature, and the moving retail partner strip. Added manual controls, pause behavior, and reduced-motion support.
- Centered the GEM logo, restored the STORE link to the existing Shopify storefront, and rebuilt desktop and mobile navigation around the catalog, brands and categories. The original creative assets remain in place.

# 27 December 2026

- Replaced the public Webflow templates, duplicated scripts and styles with shared responsive components and native controls. Kept every page URL, the GEM navy palette, original campaigns, retailer links and brand imagery.
- Moved category and brand navigation to inventory-backed directories. Replaced sample article filler with routes to creators and events. Removed the template newsletter form because no subscription destination was verified. Campaign rotation was restored in the following update.
- Added a shared card, bounded photo fallback, safe detail rendering, related items, cancelable searches, metadata caching and retryable pagination. Ranked products fall back to an explicitly labeled same-brand selection when unavailable.
- Preserved the contact payload and content editor while adding delivery feedback, URL checks, session validation and a pinned dashboard dependency.
- Added read-only audits, regression tests and release documentation. No production database changes.
