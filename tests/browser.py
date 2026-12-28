"""Run from repository root. All API calls intercepted. No production writes."""

import json
import os
import re
from pathlib import Path
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect


class Handler(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f"http://127.0.0.1:{server.server_port}/"
one = dict(
    product_id=4470,
    product_name="Hair Burst Hair Vitamins For Men 60Cap",
    brand="Hair Burst",
    category="Vitamins",
    bar_code="634158855474",
    description="",
)
two = dict(
    one, product_id=1426, product_name="Test <strong>text</strong>", bar_code="001"
)
pictured = dict(one, product_id=4471, bar_code="023601870308")
calls = []
errors = []


def mock(route):
    from urllib.parse import urlsplit, parse_qs

    req = route.request
    u = urlsplit(req.url)
    q = parse_qs(u.query)
    path = u.path.removeprefix("/api/")
    if u.path == "/assets/products/023601870308.jpg":
        return route.fulfill(path="assets/intuition.jpeg", content_type="image/jpeg")
    if req.url.startswith(origin):
        return route.continue_()
    if u.hostname != "order-app.gemegypt.net":
        return route.abort()
    calls.append((path, q))
    result = {"data": []}
    if path.startswith("images/"):
        if path == "images/634158855474.jpg":
            return route.fulfill(path="assets/intuition.jpeg", content_type="image/jpeg")
        return route.fulfill(status=500, body="missing")
    if path == "shop":
        rows = [one, two]
        if q.get("sort") == ["date_new_old"]:
            rows = [two, pictured]
        if q.get("page") == ["2"]:
            if calls.count((path, q)) == 1:
                return route.fulfill(status=503, body="")
            rows = [one, dict(two, product_id=3)]
        if q.get("q") == ["empty"]:
            rows = []
        if q.get("q") == ["fail"]:
            return route.fulfill(status=500, body="")
        result = {"data": rows, "pagination": {"total_pages": 2 if rows else 0}}
    elif path == "products/suggestions":
        result = {"data": [dict(text="Hair Burst", type="brand")]}
    elif path == "products/unique_brands":
        result = {"brands": [{"name": "Hair Burst"}]}
    elif path == "products/unique_categories":
        result = {"productTypes": [{"name": "Vitamins"}]}
    elif path == "product/4470":
        result = {"data": one}
    elif path.startswith("product/"):
        return route.fulfill(status=404, body="")
    elif path == "products/reports/top-sold/public" and q.get("brand") == [
        "Hair Burst"
    ]:
        return route.fulfill(status=503, body="")
    elif path.startswith("products/"):
        result = {"data": [one, two]}
    elif path == "contact-us/form":
        assert req.method == "POST" and b'name="country"' in req.post_data_buffer
        if calls.count((path, q)) == 1:
            return route.fulfill(status=500, body="")
        result = {"success": True}
    elif path == "content/login":
        result = {"access_token": "fixture"}
    elif path == "content/check":
        if calls.count((path, q)) == 1:
            return route.fulfill(status=401, body="{}")
        result = {"ok": True}
    elif path.startswith("content/editor/"):
        if req.headers.get("authorization") != "Bearer fixture":
            return route.fulfill(status=403, body="{}")
        if path.endswith(("contact", "about")):
            result = {"data": {}}
    return route.fulfill(json=result)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME") or None)
    for width in (375, 768, 1440):
        calls.clear()
        tab = browser.new_page(viewport={"width": width, "height": 920})
        tab.route("**/*", mock)
        tab.on("pageerror", lambda e: errors.append(str(e)))
        tab.set_default_timeout(3500)

        def go(path):
            tab.goto(origin + path)
            tab.wait_for_timeout(100)
            assert not errors, (path, errors)
            assert tab.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
                width,
                path,
            )
            if os.getenv("CAPTURE") and width != 768:
                tab.screenshot(
                    path=os.environ["CAPTURE"]
                    + str(width)
                    + path.split(".")[0]
                    + ".png",
                    full_page=bool(os.getenv("CAPTURE_FULL")),
                )

        L = tab.locator
        for f in sorted(Path(".").glob("*.html")):
            path = f.name + {"product": "?id=4470", "shop": "?type=Vitamins"}.get(
                f.stem, ""
            )
            go(path)
            if f.stem == "content-dashboard":
                L("#loginUsername").fill("fixture")
                L("#loginPassword").fill("fixture")
                L("#loginForm button").click()
                expect(L("#message")).to_be_visible()
                expect(L("#loginView")).to_be_visible()
                expect(L("#dashboardView")).to_be_hidden()
                L("#loginPassword").fill("fixture")
                L("#loginForm button").click()
                expect(L("#dashboardView")).to_be_visible()
                L("#logoutButton").click()
                expect(L("#dashboardView")).to_be_hidden()
                continue
            expect(L("header .logo")).to_be_visible()
            expect(L(".header-contact")).to_be_visible()
            expect(L("#headerSocial a")).to_have_count(3)
            assert L("footer select option").count() > 100
            if f.stem == "index":
                assert tab.title() == "GEM Egypt"
                expect(L('link[rel="icon"]')).to_have_attribute("href", "./assets/gem-favicon.png")
                expect(L("#latest-products-list a")).to_have_count(1)
                expect(L("#reelTrack .reel-card")).to_have_count(30)
                expect(L("#reelCount")).to_have_text("01 / 30")
                assert L("#reelTrack .reel-card.is-active").count() == 1
                frame = L("#reelTrack .reel-card.is-active .reel-frame").bounding_box()
                assert abs(frame["height"] / frame["width"] - 16 / 9) < .02
                L(".about-feature").scroll_into_view_if_needed()
                expect(L(".about-feature")).to_have_class("about-feature reveal-on-scroll is-visible")
                L("#reelTrack .reel-card.is-active .reel-play").click()
                expect(L("#reelTrack iframe")).to_have_count(1)
                expect(L("#reelTrack iframe")).to_have_attribute("src", re.compile(r"^https://www\.instagram\.com/(p|reel)/[^/]+/embed/$"))
                L("#reelNext").click()
                tab.wait_for_timeout(400)
                assert tab.evaluate('document.querySelector("#reelTrack").scrollLeft') > 0
                expect(L("#reelTrack iframe")).to_have_count(0)
                expect(L("#reelCount")).to_have_text("02 / 30")
                tab.evaluate('document.querySelector("#reelTrack").scrollLeft = document.querySelector("#reelTrack").scrollWidth')
                tab.wait_for_timeout(400)
                expect(L("#reelCount")).to_have_text("30 / 30")
                expect(L("#reelNext")).to_be_disabled()
                L("#reelPrev").click()
                tab.wait_for_timeout(400)
                expect(L("#reelCount")).to_have_text("29 / 30")
                if os.getenv("CAPTURE") and width != 768:
                    L("#reels").screenshot(path=os.environ["CAPTURE"] + str(width) + "reels.png")
                expect(L("#latest-products-list img").first).to_have_attribute("src", origin + "assets/products/023601870308.jpg")
                L("#topBrand").select_option("Hair Burst")
                expect(L("#top a")).to_have_count(2)
                expect(L(".top-products h2")).to_have_text(
                    "Browse this brand"
                )
                L("#topBrand").select_option("Zero Frizz")
                expect(L(".top-products h2")).to_have_text(
                    "Top products by brand"
                )
                L(".hero-next").click()
                expect(L(".hero-slide.is-active")).to_have_attribute("href", "shop.html?brand=Karseell")
                expect(L(".hero-slides")).to_have_attribute("style", "transform: translate3d(-100%, 0px, 0px);")
                L(".hero-dots button").last.click()
                expect(L(".hero-slide.is-active")).to_have_attribute("href", "shop.html?brand=Cristal%20Ravita")
                expect(L("#topCampaign")).to_have_attribute("href", "./shop.html?brand=Zero+Frizz")
                L("#topNext").click()
                expect(L("#topBrand")).to_have_value("Hair Burst")
                if width == 375:
                    cards = L("#top .gem-card-link")
                    assert cards.first.bounding_box()["width"] > 300
                    assert L("#top").bounding_box()["height"] < 700
                expect(L(".store-link")).to_have_attribute("href", "https://gihanbeauty.com/")
                if width == 375:
                    expect(L(".store-link")).to_be_visible()
                logo = L("header .logo").bounding_box()
                assert abs(logo["x"] + logo["width"] / 2 - width / 2) < 3
                assert tab.evaluate('getComputedStyle(document.querySelector(".partners")).animationName') == "partners-scroll"
                if width == 1440:
                    before = tab.evaluate('getComputedStyle(document.querySelector(".partners")).transform')
                    tab.wait_for_timeout(250)
                    after = tab.evaluate('getComputedStyle(document.querySelector(".partners")).transform')
                    assert before != after
                    L(".hero-next").hover()
                    tab.wait_for_timeout(5100)
                    expect(L(".hero-slide.is-active")).to_have_attribute("href", "shop.html?brand=Schick")
                    L(".hero-pause").click()
                    expect(L(".hero-pause")).to_have_attribute("aria-pressed", "true")
                    L(".hero-pause").click()
                    expect(L(".hero-pause")).to_have_attribute("aria-pressed", "false")
                assert L(".partners a").count() >= 2 * 20
                expect(L(".about-feature img").first).to_be_visible()
                if width < 1021:
                    L("#menu").click()
                L("#categoryMenu summary").click()
                expect(L("#mega a").first).to_be_visible()
                tab.keyboard.press("Escape")
                L("#brandMenu summary").click()
                L("#brandSearch").fill("Karseell")
                expect(L("#featuredBrands a:visible")).to_have_count(1)
                tab.keyboard.press("Escape")
                L("#browseBrands").click()
                expect(L("#brandSearch")).to_be_visible()
                tab.keyboard.press("Escape")
            if f.stem == "events":
                L("#eventsGrid a").first.click()
                expect(L("#gallery img").first).to_be_visible()
            if f.stem in ("categories", "brands"):
                L("#find").fill("Vitamins" if f.stem == "categories" else "Hair Burst")
                expect(L("#directory a").last).to_be_visible()
            if f.stem == "product":
                expect(L("#productTitle")).to_have_text(one["product_name"])
                expect(L("#mainProductImg")).to_have_attribute(
                    "src", "https://order-app.gemegypt.net/api/images/634158855474.jpg"
                )
                expect(L("#productDescription")).to_contain_text("not available")
                expect(L("#related a")).to_have_count(1)
            if f.stem == "shop":
                assert L("#priceRange").count() == 0
                expect(L(".gem-filter-option:visible").first).to_be_visible()
                assert L(".gem-filter-group").first.locator(".gem-filter-option:visible").count() == 7
                L(".filter-more").first.click()
                assert L(".gem-filter-group").first.locator(".gem-filter-option:visible").count() > 7
                expect(L("#productsContainer a")).to_have_count(2)
                assert not L(".gem-card-name strong").count()
                L("#viewMoreProductsBtn").click()
                expect(L(".gem-append-error")).to_be_visible()
                L("#viewMoreProductsBtn").click()
                expect(L("#productsContainer a")).to_have_count(3)
                L("#view").select_option("1")
                expect(L("#productsContainer")).to_have_attribute("data-view", "1")
                expect(L(".gem-filter-group").first).to_have_attribute("open", "")
                L(".gem-filter-search").first.fill("hair burst")
                L('input[value="Hair Burst"]').check()
                assert "brand=Hair+Burst" in tab.url and "type=Vitamins" in tab.url
                L(".sort-dropdown").select_option("za")
                assert "alpha_desc" in tab.url
                tab.go_back()
                expect(L(".sort-dropdown")).to_have_value("az")
                L(".gem-reset").click()
                assert "?" not in tab.url
                L(".search-input").fill("hair")
                L(".gem-suggestions button").first.click()
                assert "brand=Hair+Burst" in tab.url
            if f.stem == "contact-us":
                expect(L("#social a")).to_have_count(3)
        if width == 1440:
            for suffix in ("", "?id=-1", "?id=999"):
                go("product.html" + suffix)
                expect(L("h1")).to_have_text("Product not found")
            go("shop.html?q=fail")
            expect(L("#productsContainer button")).to_be_visible()
            go("shop.html?q=empty")
            expect(L("#productsContainer")).to_contain_text("No products")
            go("contact-us.html")
            L("#userName").fill("Example")
            L("#userMessage").fill("Test")
            L("#userEmail").fill("test@example.org")
            L("#enquiryType").select_option("Export")
            L("#country").select_option("SA")
            L("#submitBtn").click()
            expect(L("#formResponse")).to_contain_text("not confirm")
            expect(L("#userMessage")).to_have_value("Test")
            L("#submitBtn").click()
            expect(L("#formResponse")).to_contain_text("Thank you")
        assert not errors, errors
        print(width, "passed", flush=True)
        tab.close()
    browser.close()
server.shutdown()
