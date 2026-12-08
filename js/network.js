/**
 * network.js — offline screen and "back online" toast (shared by every page).
 *
 *  - Listens to online/offline events and checks navigator.onLine on start.
 *  - When offline, shows a full-screen modal state with a "Try again" button
 *    that really checks connectivity: a no-store HEAD request to one of the
 *    site's own small files, aborted after a timeout.
 *  - When the connection returns, the screen closes and a short toast says so.
 *  - Text follows the page language (English, or Swahili for lang="sw").
 */
(function () {
    "use strict";

    const PING_URL = "/assets/icons/panta%20logo-07.png";
    const PING_TIMEOUT = 5000;

    const STRINGS = {
        en: {
            title: "You’re offline",
            text: "It looks like your internet connection dropped. Check your Wi-Fi or mobile data, then try again.",
            retry: "Try again",
            checking: "Checking your connection…",
            still: "Still offline. Please check your connection and try again.",
            back: "Back online"
        },
        sw: {
            title: "Hauko mtandaoni",
            text: "Inaonekana muunganisho wako wa intaneti umekatika. Angalia Wi-Fi au data zako, kisha ujaribu tena.",
            retry: "Jaribu tena",
            checking: "Inakagua muunganisho…",
            still: "Bado hakuna mtandao. Tafadhali angalia muunganisho wako na ujaribu tena.",
            back: "Umerudi mtandaoni"
        }
    };

    const lang = (document.documentElement.lang || "en").slice(0, 2).toLowerCase();
    const t = STRINGS[lang] || STRINGS.en;

    let overlay = null;
    let retryButton = null;
    let statusEl = null;
    let lastFocus = null;
    let toastEl = null;
    let toastTimer = 0;

    const ICON =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M2 2l20 20"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 12.86a10 10 0 0 1 5.17-2.69"/>' +
        '<path d="M19 12.86a10 10 0 0 0-2.29-1.5"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/>' +
        '<path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M12 20h.01"/></svg>';

    /** Create the offline screen once, on first use. */
    function build() {
        overlay = document.createElement("div");
        overlay.className = "network";
        overlay.hidden = true;
        overlay.setAttribute("role", "alertdialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-labelledby", "network-title");
        overlay.setAttribute("aria-describedby", "network-text");
        overlay.innerHTML =
            '<div class="network__card">' +
            '<div class="network__icon">' + ICON + "</div>" +
            '<h2 class="network__title" id="network-title"></h2>' +
            '<p class="network__text" id="network-text"></p>' +
            '<button type="button" class="network__retry"></button>' +
            '<p class="network__status" role="status" aria-live="polite"></p>' +
            "</div>";

        overlay.querySelector(".network__title").textContent = t.title;
        overlay.querySelector(".network__text").textContent = t.text;
        retryButton = overlay.querySelector(".network__retry");
        retryButton.textContent = t.retry;
        statusEl = overlay.querySelector(".network__status");

        retryButton.addEventListener("click", retry);
        overlay.addEventListener("keydown", function (event) {
            // keep focus inside the dialog: it has a single control
            if (event.key === "Tab") {
                event.preventDefault();
                retryButton.focus();
            }
        });

        document.body.appendChild(overlay);
    }

    /** Make everything except the overlay inert (or not). */
    function setBackgroundInert(inert) {
        Array.prototype.forEach.call(document.body.children, function (child) {
            if (child === overlay || child === toastEl || child.tagName === "SCRIPT") return;
            if (inert) child.setAttribute("inert", "");
            else child.removeAttribute("inert");
        });
    }

    function show() {
        if (!overlay) build();
        if (!overlay.hidden) return;
        lastFocus = document.activeElement;
        statusEl.textContent = "";
        overlay.hidden = false;
        setBackgroundInert(true);
        window.requestAnimationFrame(function () {
            overlay.classList.add("is-visible");
            retryButton.focus();
        });
    }

    function hide() {
        if (!overlay || overlay.hidden) return;
        overlay.classList.remove("is-visible");
        setBackgroundInert(false);
        window.setTimeout(function () {
            overlay.hidden = true;
        }, 300);
        if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
        toast(t.back);
    }

    /** @returns {Promise<boolean>} true if the site can actually be reached. */
    function checkConnection() {
        if (window.location.protocol === "file:" || !window.fetch) {
            return Promise.resolve(navigator.onLine);
        }
        const controller = "AbortController" in window ? new AbortController() : null;
        const timer = window.setTimeout(function () {
            if (controller) controller.abort();
        }, PING_TIMEOUT);

        return fetch(PING_URL + "?ping=" + Date.now(), {
            method: "HEAD",
            cache: "no-store",
            signal: controller ? controller.signal : undefined
        })
            .then(function (response) {
                return response.ok;
            })
            .catch(function () {
                return false;
            })
            .finally(function () {
                window.clearTimeout(timer);
            });
    }

    function retry() {
        retryButton.setAttribute("aria-busy", "true");
        retryButton.disabled = true;
        statusEl.textContent = t.checking;

        checkConnection().then(function (online) {
            retryButton.removeAttribute("aria-busy");
            retryButton.disabled = false;
            if (online) {
                hide();
            } else {
                statusEl.textContent = t.still;
                retryButton.focus();
            }
        });
    }

    /** Small status toast, reused for every message. */
    function toast(message) {
        if (!toastEl) {
            toastEl = document.createElement("div");
            toastEl.className = "site-toast";
            toastEl.setAttribute("role", "status");
            toastEl.setAttribute("aria-live", "polite");
            document.body.appendChild(toastEl);
        }
        toastEl.textContent = message;
        window.requestAnimationFrame(function () {
            toastEl.classList.add("is-visible");
        });
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function () {
            toastEl.classList.remove("is-visible");
        }, 3000);
    }

    window.addEventListener("offline", show);
    window.addEventListener("online", function () {
        checkConnection().then(function (online) {
            if (online) hide();
        });
    });

    if (navigator.onLine === false) show();
})();
