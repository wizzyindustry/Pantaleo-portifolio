/**
 * nav.js — header navigation.
 *  - Mobile menu toggle (aria-expanded, Escape to close, closes on link
 *    click / outside click / when the viewport grows past the breakpoint).
 *  - Active link: pages mark it with aria-current="page" in the HTML; this
 *    adds it from the URL if a page forgot to.
 */
(function () {
    "use strict";

    const toggle = document.querySelector(".nav-toggle");
    const nav = toggle ? document.getElementById(toggle.getAttribute("aria-controls")) : null;

    /* ---- Active link fallback ---- */
    const links = document.querySelectorAll(".site-nav__link");
    if (links.length && !document.querySelector('.site-nav__link[aria-current="page"]')) {
        const path = window.location.pathname.replace(/index\.html$/, "");
        links.forEach(function (link) {
            const href = (link.getAttribute("href") || "").replace(/index\.html$/, "");
            if (href === path || (href !== "/" && path.endsWith(href.replace(/\.html$/, "")))) {
                link.setAttribute("aria-current", "page");
            }
        });
    }

    if (!toggle || !nav) return;

    const label = toggle.querySelector(".sr-only");
    const mobile = window.matchMedia("(max-width: 767.98px)");

    /** @param {boolean} open */
    function setOpen(open) {
        toggle.setAttribute("aria-expanded", String(open));
        nav.classList.toggle("is-open", open);
        if (label) label.textContent = open ? "Close menu" : "Open menu";
    }

    const isOpen = function () {
        return toggle.getAttribute("aria-expanded") === "true";
    };

    toggle.addEventListener("click", function () {
        setOpen(!isOpen());
    });

    nav.addEventListener("click", function (event) {
        if (event.target.closest("a")) setOpen(false);
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && isOpen()) {
            setOpen(false);
            toggle.focus();
        }
    });

    document.addEventListener("click", function (event) {
        if (isOpen() && !event.target.closest(".site-header")) setOpen(false);
    });

    const onChange = function () {
        setOpen(false);
    };
    if (mobile.addEventListener) mobile.addEventListener("change", onChange);
    else if (mobile.addListener) mobile.addListener(onChange);
})();
