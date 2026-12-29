"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../scripts/catalog-core.js");
const BASE = "https://example.test/api";
const raw = {
  product_id: 4470,
  product_name: "  Hair Burst Hair Vitamins for Men 60Cap ",
  bar_code: "001234567890",
  brand: " Hair Burst ",
  product_type: "Vitamins",
  description: null,
};
test("normalizes valid product and preserves leading zeros", () => {
  const p = C.normalizeProduct(raw);
  assert.equal(p.barcode, "001234567890");
  assert.equal(p.name, "Hair Burst Hair Vitamins for Men 60Cap");
  assert.equal(p.category, "Vitamins");
  assert.equal(p.description, "");
});
test("rejects missing IDs, invalid names and invalid objects", () => {
  for (const value of [
    null,
    {},
    { product_id: 1, product_name: " " },
    { product_id: "../1", product_name: "A" },
    { product_id: 0, product_name: "A" },
  ])
    assert.equal(C.normalizeProduct(value), null);
});
test("rejects unsafe or imprecise barcodes", () => {
  for (const value of [null, undefined, "../../asset", "a/b", "a?x", 1e25, -5, 1.2])
    assert.equal(C.barcode(value), "");
});
test("default uses the audited JPG convention without speculative retries", () => {
  const urls = C.imageCandidates(C.normalizeProduct(raw), BASE);
  assert.deepEqual(
    urls,
    ["jpg"].map((x) => `${BASE}/images/001234567890.${x}`),
  );
});
test("matched Drive photo uses the website asset before the order API fallback", () => {
  require("../scripts/product-photo-index.js");
  const urls = C.imageCandidates({ barcode: "023601870308" }, BASE);
  assert.equal(C.localPhotoUrl({ barcode: "023601870308" }), urls[0]);
  assert.equal(C.localPhotoUrl({ barcode: "001234567890" }), "");
  assert.deepEqual(urls, [
    "https://gemegypt.com/assets/products/023601870308.jpg",
    `${BASE}/images/023601870308.jpg`,
  ]);
  assert.equal(C.imageCandidates({ barcode: "missing" }, BASE)[0], `${BASE}/images/missing.jpg`);
});
test("missing barcode does not request undefined.jpg", () => {
  assert.deepEqual(C.imageCandidates(C.normalizeProduct({ ...raw, bar_code: null }), BASE), []);
});
test("valid explicit image is preferred and dangerous URL schemes rejected", () => {
  assert.equal(
    C.imageCandidates(
      C.normalizeProduct({ ...raw, image_url: "https://example.test/real.webp" }),
      BASE,
    )[0],
    "https://example.test/real.webp",
  );
  assert.equal(
    C.imageCandidates(C.normalizeProduct({ ...raw, image_url: "javascript:alert(1)" }), BASE)[0],
    `${BASE}/images/001234567890.jpg`,
  );
});
test("invalid response rejected and duplicate IDs deduplicated", () => {
  assert.throws(() => C.products({}), /Invalid catalog/);
  assert.equal(C.products([{...raw,image_url:"https://example.test/photo.jpg"}, {...raw,image_url:"https://example.test/photo.jpg"}, null]).length, 1);
});
test("options remove blanks, normalize whitespace, deduplicate and sort", () => {
  assert.deepEqual(
    C.options([
      { name: " Vitamins " },
      { name: "vitamins" },
      null,
      { name: "Hair   Care" },
      { name: "" },
    ]),
    ["Hair Care", "Vitamins"],
  );
});
test("category links retain backend values and encode special characters", () => {
  const u = new URL(C.shopLink("type", ["Hair & Body Oil", "Vitamins"]), "https://example.test/");
  assert.deepEqual(u.searchParams.getAll("type"), ["Hair & Body Oil", "Vitamins"]);
});
test("features never treated as HTML or assumed iterable", () => {
  assert.deepEqual(C.normalizeProduct({ ...raw, features: "feature" }).features, []);
  assert.deepEqual(C.normalizeProduct({ ...raw, features: ["  Use as directed ", null] }).features, [
    "Use as directed",
  ]);
});
global.inventory = require("../scripts/taxonomy.js");
global.API_BASE_URL = BASE;
test("null sentinels and unsafe IDs do not render", () => {
  for (const v of ["nan", " NONE ", "Undefined", "NULL"])
    assert.equal(C.normalizeProduct({ ...raw, product_name: v }), null);
  assert.equal(C.validId("9999999999999999999"), false);
  assert.equal(C.normalizeProduct({ ...raw, brand: "nan" }).brand, "");
});
test("local classifications retain real inventory values", () => {
  assert.equal(C.groupOf("Vitamins"), "Health & Wellness");
  assert.equal(C.groupOf("Detergents"), "Household Care");
  assert.equal(C.groupOf("Eye & Face Products"), undefined);
  assert.equal(C.label("Baby Daiper Cream"), "Baby Diaper Cream");
  const all = Object.values(inventory.groups).flat().map(C.key);
  assert.equal(all.length, new Set(all).size);
  for (const group of Object.keys(inventory.groups))
    assert.deepEqual(
      new URL(C.groupLink(group), BASE).searchParams.getAll("type"),
      inventory.groups[group],
    );
  assert.deepEqual(C.grouped(["Perfumes", "Perfume"]), [["Perfumes", ["Perfume", "Perfumes"]]]);
});
test("one space in barcode is encoded, never stripped or zero padded", () => {
  assert.equal(
    C.imageCandidates({ barcode: "039013 566845" }, BASE)[0],
    BASE + "/images/039013%20566845.jpg",
  );
});
test("only explicit trusted alternates are loaded", () => {
  for (const ext of ["JPEG", "png", "webp", "avif"])
    assert.equal(C.imageCandidates({ image: "https://example.test/photo." + ext }, BASE).length, 1);
  for (const url of [
    "javascript:x",
    "https://bad.test/photo.png",
    "https://name@example.test/photo.jpg",
    "data:text/html,test",
  ])
    assert.deepEqual(C.imageCandidates({ image: url }, BASE), []);
});
test("missing photos are hidden without a placeholder", () => {
  let removed=false, notified=false;
  const img = { classList: { add() {}, remove() {} }, closest:()=>({remove(){removed=true;}}), dispatchEvent(){notified=true;} };
  C.setImage(img, C.normalizeProduct(raw));
  img.onerror();
  assert.equal(img.hidden,true);
  assert.equal(removed,true);
  assert.equal(notified,true);
  assert.equal(C.products([raw]).length,0);
});
test("metadata calls coalesce, discard failed promises and accept empty arrays", async (t) => {
  global.API_KEY = "fixture";
  let count = 0;
  t.mock.method(global, "fetch", async () => {
    count++;
    return count === 1 ? new Response("", { status: 503 }) : Response.json({ brands: [] });
  });
  await assert.rejects(C.metadata("brand"), { status: 503 });
  assert.deepEqual(await Promise.all([C.metadata("brand"), C.metadata("brand")]), [[], []]);
  assert.equal(count, 2);
  assert.deepEqual(C.products([]), []);
});
test("an aborted request cannot replace the active search", async (t) => {
  const ctrl = new AbortController();
  t.mock.method(
    global,
    "fetch",
    async (_, options) =>
      new Promise((resolve, reject) =>
        options.signal.addEventListener("abort", () => reject(options.signal.reason)),
      ),
  );
  const promise = C.request("/shop", { signal: ctrl.signal });
  ctrl.abort();
  await assert.rejects(promise, { name: "AbortError" });
});
