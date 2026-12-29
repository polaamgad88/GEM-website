/* Product detail controller; uses the same image and data validation as the cards. */
(function () {
  "use strict";
  const C = GemCatalog;
  document.addEventListener("DOMContentLoaded", () => {
    const title = document.getElementById("productTitle");
    if (!title) return;
    const image = document.getElementById("mainProductImg");
    image?.addEventListener('gem-image-unavailable', () => {
      const main = document.querySelector('main');
      if (main) C.status(main, 'This product is temporarily hidden while its photo is unavailable.');
    });
    const subtitle = document.getElementById("productSubtitle");
    const description = document.getElementById("productDescription");
    const features = document.getElementById("featuresContainer");
    const id = new URLSearchParams(location.search).get("id");
    const info = title.parentElement;
    const actions = C.node("div", "gem-detail-actions");
    const back = C.node("a", "gem-retry", "Browse products");
    back.href = "./shop.html";
    actions.append(back);
    info.append(actions);
    const message = C.node("p", "gem-detail-status");
    message.setAttribute("role", "status");
    title.after(message);
    async function load() {
      title.textContent = "Loading product…";
      message.textContent = "";
      info.setAttribute("aria-busy", "true");
      const previous = actions.querySelector("button");
      previous?.remove();
      try {
        if (!C.validId(id)) {
          const error = new Error("Invalid product ID");
          error.status = 404;
          throw error;
        }
        const result = await C.request(`/product/${encodeURIComponent(id)}`);
        const product = C.normalizeProduct(result.data);
        if (!product || product.id !== id || !C.visibleProduct(product)) {
          const error = new Error("Product unavailable");
          error.status = 404;
          throw error;
        }
        title.textContent = product.name;
        document.title = `${product.name} | GEM Egypt`;
        if (image) {
          image.hidden = false;
          C.setImage(image, product, true);
        }
        if (subtitle) {
          subtitle.replaceChildren();
          for (const [field, value] of [
            ["brand", product.brand],
            ["type", product.type],
          ])
            if (value) {
              const a = C.node("a", "gem-detail-tag", C.label(value));
              a.href = C.shopLink(field, value);
              subtitle.append(a);
            }
        }
        const group = C.groupOf(product.type);
        if (group) $("#trail").append(" / ", link(group, C.groupLink(group)));
        if (product.category && product.category !== product.type)
          $("#trail").append(" / ", C.label(product.category));
        if (product.barcode) $("#code").textContent = "Barcode · " + product.barcode;
        if (product.brand) related(product);
        if (description) {
          description.textContent =
            product.description ||
            "Detailed product information is not available yet. Contact GEM for more information.";
        }
        if (features) {
          features.replaceChildren();
          product.features.forEach((f) => features.append(C.node("div", "feature-box", f)));
        }
        const contact = C.node("a", "gem-detail-contact", "Contact GEM");
        contact.href = "./contact-us.html";
        actions.append(contact);
      } catch (error) {
        title.textContent =
          error.status === 404 ? "Product not found" : "Product temporarily unavailable";
        message.textContent =
          error.status === 404
            ? "This product may no longer be available."
            : "Please try again or browse the catalog.";
        if (description) description.textContent = "";
        if (error.status !== 404) {
          const retry = C.node("button", "gem-retry", "Try again");
          retry.type = "button";
          retry.addEventListener("click", load);
          actions.prepend(retry);
        }
      } finally {
        info.setAttribute("aria-busy", "false");
      }
    }
    async function related(product) {
      try {
        const result = await C.request("/shop", {
          params: new URLSearchParams({ brand: product.brand, per_page: 12 }),
        });
        const list = C.products(result.data)
          .filter((p) => p.id !== id && C.key(p.brand) === C.key(product.brand))
          .slice(0, 4);
        if (list.length) {
          C.render($("#related .grid"), list);
          $("#related").hidden = false;
        }
      } catch {
        /* Optional recommendations must not invalidate the detail page. */
      }
    }
    load();
  });
})();
