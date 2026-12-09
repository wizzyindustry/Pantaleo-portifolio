/**
 * pinterest.js — "From my Pinterest" masonry.
 *
 * Fills every [data-pinterest] block with pins from /api/pins (the Netlify
 * Function in netlify/functions/pins.mjs). Each pin keeps its own ratio: the
 * function sends the real width/height so space is reserved before loading.
 * "View pin" shows on hover on large screens and is always visible on small
 * and touch screens (see the Pinterest block in css/style.css).
 *
 *   data-limit  show only the N newest pins (optional)
 *
 * Pin text is third-party data: it is only ever set with textContent.
 */
(function () {
    "use strict";

    const ENDPOINT = "/api/pins";
    const CACHE_KEY = "pinterest-pins";
    const CACHE_TTL = 30 * 60 * 1000;
    const TIMEOUT = 10000;
    const SIZES = "(min-width: 1280px) 240px, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw";

    const blocks = document.querySelectorAll("[data-pinterest]");
    if (!blocks.length) return;

    let request = null;

    function readCache() {
        try {
            const saved = JSON.parse(sessionStorage.getItem(CACHE_KEY));
            if (saved && Date.now() - saved.time < CACHE_TTL) return saved.data;
        } catch (error) {
            /* storage blocked or corrupt: just fetch */
        }
        return null;
    }

    function writeCache(data) {
        try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), data: data }));
        } catch (error) {
            /* storage full or blocked: not important */
        }
    }

    function fetchPins(fresh) {
        if (!fresh) {
            const cached = readCache();
            if (cached) return Promise.resolve(cached);
            if (request) return request;
        }

        const controller = new AbortController();
        const timer = setTimeout(function () { controller.abort(); }, TIMEOUT);

        request = fetch(ENDPOINT, { signal: controller.signal, cache: fresh ? "reload" : "default" })
            .then(function (response) {
                if (!response.ok) throw new Error("Pins responded " + response.status);
                return response.json();
            })
            .then(function (data) {
                if (!data || !Array.isArray(data.pins)) throw new Error("Unexpected pins response");
                writeCache(data);
                return data;
            })
            .finally(function () {
                clearTimeout(timer);
                request = null;
            });

        return request;
    }

    /* Only Pinterest's own hosts are ever linked or loaded */
    function safeUrl(value, host) {
        try {
            const url = new URL(value);
            return url.protocol === "https:" && url.hostname === host ? url.href : "";
        } catch (error) {
            return "";
        }
    }

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    }

    function buildPin(pin) {
        const url = safeUrl(pin.url, "www.pinterest.com");
        const src = safeUrl(pin.src564, "i.pinimg.com");
        if (!url || !src) return null;

        const figure = el("figure", "pin");

        const img = document.createElement("img");
        img.src = src;
        const set = [
            [pin.src236, "236w"],
            [pin.src564, "564w"],
            [pin.src736, "736w"]
        ].filter(function (entry) { return safeUrl(entry[0], "i.pinimg.com"); });
        img.srcset = set.map(function (entry) { return entry[0] + " " + entry[1]; }).join(", ");
        img.sizes = SIZES;
        if (pin.width > 0 && pin.height > 0) {
            img.width = pin.width;
            img.height = pin.height;
        }
        img.alt = String(pin.alt || pin.title || "Pin by Emanuel Pantaleo");
        img.loading = "lazy";
        img.decoding = "async";

        const link = el("a", "btn btn--primary pin__view");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        const icon = el("i", "uil uil-external-link-alt");
        icon.setAttribute("aria-hidden", "true");
        link.append("View pin ", icon, el("span", "sr-only", " (" + String(pin.title || "pin") + ", on Pinterest, opens in a new tab)"));

        figure.append(img, el("figcaption", "sr-only", String(pin.title || "")), link);
        return figure;
    }

    function buildSkeleton(index) {
        const tile = el("div", "pin pin--skeleton skeleton");
        tile.setAttribute("aria-hidden", "true");
        tile.style.setProperty("--pin-ratio", ["4 / 5", "1 / 1", "4 / 5", "5 / 4"][index % 4]);
        return tile;
    }

    function setStatus(status, type, text, onRetry, profile) {
        status.textContent = "";
        status.className = "pins__status " + (type ? "notice notice--" + type : "sr-only");
        status.appendChild(el("span", type ? "notice__text" : "", text));
        if (onRetry) {
            const retry = el("button", "btn btn--secondary", "Try again");
            retry.type = "button";
            retry.addEventListener("click", onRetry);
            status.appendChild(retry);
        }
        if (profile) {
            const link = el("a", "btn btn--ghost", "View on Pinterest");
            link.href = profile;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            status.appendChild(link);
        }
        status.hidden = false;
    }

    function init(block) {
        const grid = block.querySelector("[data-pins-grid]");
        const status = block.querySelector("[data-pins-status]");
        if (!grid || !status) return;

        const limit = parseInt(block.dataset.limit, 10) || 0;
        const profile = block.dataset.profile || "";

        function load(fresh) {
            grid.textContent = "";
            for (let i = 0; i < Math.min(limit || 8, 8); i++) grid.appendChild(buildSkeleton(i));
            grid.setAttribute("aria-busy", "true");
            status.hidden = true;

            fetchPins(fresh)
                .then(function (data) {
                    const pins = limit > 0 ? data.pins.slice(0, limit) : data.pins;
                    grid.textContent = "";
                    pins.forEach(function (pin) {
                        const node = buildPin(pin);
                        if (node) grid.appendChild(node);
                    });
                    const count = grid.children.length;
                    if (!count) {
                        setStatus(status, "info", "No pins to show yet. Check back soon.", null, profile);
                        return;
                    }
                    setStatus(status, "", "Showing " + count + (count === 1 ? " pin" : " pins") + " from Pinterest.");
                    /* after "Try again" the button is gone: keep keyboard focus nearby */
                    if (fresh) grid.querySelector("a").focus();
                })
                .catch(function () {
                    grid.textContent = "";
                    setStatus(status, "error", "Couldn't load pins from Pinterest right now.", function () {
                        load(true);
                    }, profile);
                    if (fresh) status.querySelector("button").focus();
                })
                .finally(function () {
                    grid.removeAttribute("aria-busy");
                });
        }

        load(false);
    }

    blocks.forEach(init);
})();
