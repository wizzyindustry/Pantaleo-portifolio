/**
 * scroll.js — scroll-to-top button and scroll progress fallback.
 *
 *  - Scroll-to-top: shown/hidden with the .is-visible class, driven by an
 *    IntersectionObserver on a sentinel near the top of the page (no scroll
 *    listener needed).
 *  - Progress bar: CSS uses animation-timeline: scroll() where supported.
 *    Elsewhere this sets --scroll-progress from a passive, rAF-throttled
 *    scroll listener.
 */
(function () {
    "use strict";

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    /* ---- Scroll-to-top ---- */
    const button = document.querySelector("[data-scroll-top]");

    if (button) {
        const sentinel = document.createElement("div");
        sentinel.className = "scroll-sentinel";
        sentinel.setAttribute("aria-hidden", "true");
        document.body.prepend(sentinel);

        if ("IntersectionObserver" in window) {
            new IntersectionObserver(function (entries) {
                button.classList.toggle("is-visible", !entries[0].isIntersecting);
            }).observe(sentinel);
        } else {
            button.classList.add("is-visible");
        }

        button.addEventListener("click", function () {
            window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
            // Send keyboard focus back to the top of the document too.
            const skip = document.querySelector(".skip-link");
            if (skip) skip.focus({ preventScroll: true });
        });
    }

    /* ---- Progress bar fallback ---- */
    const bar = document.querySelector(".scroll-progress__bar");
    const nativeTimeline = window.CSS && CSS.supports && CSS.supports("animation-timeline: scroll()");

    if (bar && !nativeTimeline) {
        let ticking = false;

        const update = function () {
            const doc = document.documentElement;
            const max = doc.scrollHeight - doc.clientHeight;
            const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
            bar.style.setProperty("--scroll-progress", progress.toFixed(4));
            ticking = false;
        };

        const onScroll = function () {
            if (!ticking) {
                ticking = true;
                window.requestAnimationFrame(update);
            }
        };

        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll, { passive: true });
        update();
    }
})();
