# Product photos hosted by the GEM website

The order app and its database are unchanged. The site has an audited list of 1,898 barcode images from the five supplied design archives. `scripts/product-photo-index.js` maps each barcode to its validated JPG or PNG extension. Catalog cards try an explicit API image first, then `assets/products/<barcode>.<extension>` for indexed products, and finally the old API barcode JPG fallback.

## Publish in this order

1. In cPanel File Manager, create `public_html/gemegypt.com/assets/products/` (the document root shown for gemegypt.com). Confirm sufficient disk space for about 815 MB of product photos.
2. Upload each `gem_product_images_01.zip` through `_09.zip` into that **products** directory and extract each there. They contain flat barcode-named images; no brand subfolders. Remove the uploaded ZIP after extraction to avoid using roughly twice the disk space. Do not extract into `gem_app_api` or `order-app.gemegypt.net`.
3. Check a few image URLs, including `/assets/products/023601870308.jpg`, on gemegypt.com. They should return an image, not an HTML error.
4. Publish the site HTML and scripts from this branch. In particular, every catalog page must include `scripts/product-photo-index.js` before `scripts/catalog-core.js`. The images may be uploaded in batches before the code; this does not change product pages until the new site code is published.
5. Confirm matching products on the catalog and product detail pages at desktop and mobile widths. If any asset is missing, its card falls back to the existing API image or placeholder. Compare `image_match_report.csv` and `unmatched_source_photos.csv` for gaps.

The ZIPs cover only the five archives supplied on 28 Dec 2026. 5,344 distinct product barcodes in the export have no matching image in those archives. Future imports require adding new files to `assets/products/` and regenerating the index from a verified product export and photo set.
