"""Build private reports from a read-only scan. Run from the repository root."""

from collections import Counter, defaultdict
import json, csv, re, sys, subprocess
from pathlib import Path
from urllib.parse import quote
from datetime import datetime, timezone

root, out = map(Path, sys.argv[1:])
out.mkdir(parents=True, exist_ok=True)


def load(f):
    return json.loads(f.read_text()) if f.exists() else {}


def norm(v):
    return " ".join(str(v or "").split()).casefold()


def bad(v):
    return norm(v) in ("", "nan", "null", "none", "undefined")


def write(name, items):
    (out / (name + ".json")).write_text(json.dumps(items, ensure_ascii=False, indent=2))
    with (out / (name + ".csv")).open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(
            handle, fieldnames=items[0].keys(), quoting=csv.QUOTE_ALL
        )
        writer.writeheader()
        for item in items:
            writer.writerow(
                {
                    k: (
                        "'" + v
                        if isinstance(v, str)
                        and v.lstrip().startswith(("=", "+", "-", "@"))
                        else v
                    )
                    for k, v in item.items()
                }
            )


meta = load(root / "pages/1.json")["pagination"]
rows = [
    row
    for page in range(1, meta["total_pages"] + 1)
    for row in load(root / f"pages/{page}.json")["data"]
]
assert len(rows) == meta["total"]
tax = json.loads(
    subprocess.check_output(
        ["node", "-p", "JSON.stringify(require('./scripts/taxonomy.js'))"]
    )
)
groups = {norm(t): g for g, types in tax["groups"].items() for t in types}
review = {
    "eye & face products",
    "revlon equave",
    "dye family",
    "dalin offers",
    "hair & body oil",
    "hair & skin serum",
    "barbar gel",
    "cleaning tools",
    "nipple",
    "skin color remover",
    "health care",
    "hair care product",
    "hair product",
    "makeup product",
    "nail product",
    "powder",
}
for field in ["brand", "category"]:
    counter = Counter(r.get(field) for r in rows)
    aliases = defaultdict(list)
    for value in counter:
        aliases[norm(value)].append(value)
    mappings = []
    for value, n in sorted(counter.items(), key=lambda x: norm(x[0])):
        k = norm(value)
        display = (
            tax["labels"].get(k, value)
            if field == "category"
            else next((b for b in tax["brands"] if norm(b) == k), value)
        )
        mappings.append(
            dict(
                raw=value,
                label="" if bad(value) else display,
                primary=groups.get(k, "") if field == "category" else "",
                rows=n,
                variants=len(aliases[k]),
                review=bad(value)
                or (field == "category" and (k in review or k not in groups))
                or k in ("software", "other", "stand&display"),
            )
        )
    write(field + "-mapping", mappings)
ids = Counter(str(r.get("product_id")) for r in rows)
names = Counter(norm(r.get("product_name")) for r in rows)
codes = Counter(r.get("bar_code") for r in rows)
products = []
photos = []
totals = Counter()
for r in rows:
    i = str(r.get("product_id"))
    code = str(r.get("bar_code") or "")
    valid = bool(re.fullmatch("[1-9][0-9]*", i))
    detail = load(root / "details" / (i + ".json")).get("data") if valid else None
    issues = []
    if not valid:
        issues.append("invalid_id")
    if ids[i] > 1:
        issues.append("duplicate_id")
    if code and codes[code] > 1:
        issues.append("duplicate_barcode")
    for k in ("product_name", "brand", "category", "bar_code"):
        v = r.get(k)
        if bad(v):
            issues.append("missing_" + k)
        elif v != " ".join(str(v).split()):
            issues.append("spacing_" + k)
    if not bad(r.get("product_name")) and names[norm(r["product_name"])] > 1:
        issues.append("repeated_name_review")
    if code and not code.isdigit():
        issues.append("barcode_format_review")
    if r.get("price") == 0:
        issues.append("zero_price_review")
    if not detail:
        issues.append("detail_unverified")
    else:
        if any(
            r.get(k) != detail.get(k)
            for k in ("product_id", "product_name", "brand", "category", "bar_code")
        ):
            issues.append("detail_mismatch")
        if bad(detail.get("description")):
            issues.append("empty_description")
        if "features" not in detail:
            issues.append("features_not_returned")
        if "product_type" not in detail:
            issues.append("no_separate_type")
    category = norm(r.get("category"))
    if category not in groups or category in review:
        issues.append("category_review")
    record = dict(
        product_id=i,
        product_name=r.get("product_name"),
        barcode=code,
        brand=r.get("brand"),
        category=r.get("category"),
    )
    safe = re.fullmatch("[a-zA-Z0-9][a-zA-Z0-9._ -]{0,99}", code)
    check = load(root / "checks" / (code + ".json")) if safe else {}
    state = (
        "no_barcode"
        if not code
        else (
            "invalid_barcode"
            if not safe
            else (
                "wrapped_404"
                if check.get("wrapped404")
                else (
                    "image_header"
                    if check.get("signature")
                    and check.get("mime") == "image/" + check["signature"]
                    and check.get("status") in (200, 206)
                    else "investigate"
                )
            )
        )
    )
    photos.append(
        dict(
            **record,
            url=(
                "https://order-app.gemegypt.net/api/images/" + quote(code) + ".jpg"
                if safe
                else ""
            ),
            result=state,
            http=check.get("status"),
            mime=check.get("mime"),
            signature=check.get("signature"),
            bytes=check.get("size"),
            network_error=check.get("network_error"),
        )
    )
    products.append(
        dict(
            **record,
            primary=groups.get(category, ""),
            detail_verified=bool(detail),
            has_description=bool(detail and not bad(detail.get("description"))),
            image=state,
            issues="|".join(issues),
        )
    )
    totals.update(issues)
write("products", products)
write("images", photos)
summary = dict(
    generated=datetime.now(timezone.utc).isoformat(),
    reported=meta["total"],
    pages=meta["total_pages"],
    rows=len(rows),
    distinct_ids=len(ids),
    issues=totals,
    photos=Counter(p["result"] for p in photos),
)
(out / "summary.json").write_text(json.dumps(summary, indent=2))
print(json.dumps(summary))
