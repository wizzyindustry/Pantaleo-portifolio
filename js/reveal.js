/**
 * reveal.js — bidirectional scroll reveal animations.
 *
 * Opt in with attributes:
 *   data-reveal="fade-up | fade-down | fade-left | fade-right | zoom"
 *   data-reveal-delay="150"        (ms, optional)
 *   data-reveal-stagger="90"       (on a parent: children with data-reveal
 *                                   get increasing delays, step in ms)
 *
 * How it works
 *  - Two IntersectionObservers give hysteresis so nothing flickers at the
 *    viewport edge: one reveals an element once it is a little way inside
 *    the viewport; the other resets it only after it has fully left.
 *  - Every time an element leaves, we record which edge it left by. If it
 *    left over the top, it will come back from the top (the user is
 *    scrolling up), so it gets .reveal-from-above and animates in from the
 *    matching side. Animations therefore behave the same in both directions.
 *  - Elements are never unobserved, so they animate every time they enter.
 *  - All motion lives in CSS (opacity/transform on .is-visible).
 *  - prefers-reduced-motion: everything is shown at once, with no motion.
 */
(function () {
    "use strict";

    const elements = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
    if (!elements.length) return;

    /* ---- Delays ---- */
    document.querySelectorAll("[data-reveal-stagger]").forEach(function (parent) {
        const step = parseInt(parent.getAttribute("data-reveal-stagger"), 10) || 90;
        let index = 0;
        Array.prototype.forEach.call(parent.children, function (child) {
            if (!child.hasAttribute("data-reveal")) return;
            if (!child.hasAttribute("data-reveal-delay")) {
                child.style.setProperty("--reveal-delay", Math.min(index * step, 600) + "ms");
            }
            index += 1;
        });
    });

    elements.forEach(function (el) {
        const delay = parseInt(el.getAttribute("data-reveal-delay"), 10);
        if (!isNaN(delay)) el.style.setProperty("--reveal-delay", delay + "ms");
    });

    /* ---- No motion / no observer support: just show everything ---- */
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const showAll = function () {
        elements.forEach(function (el) {
            el.classList.add("is-visible");
        });
    };

    if (reduceMotion.matches || !("IntersectionObserver" in window)) {
        showAll();
        return;
    }

    /* ---- Enter: element is a little way inside the viewport ---- */
    const enterObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) entry.target.classList.add("is-visible");
        });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0 });

    /* ---- Exit: element has completely left the viewport ----
       (also reveals anything at least half visible, e.g. a short element
       sitting in the bottom band when the page can't scroll any further) */
    const exitObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                if (entry.intersectionRatio >= 0.5) entry.target.classList.add("is-visible");
                return;
            }
            const el = entry.target;
            const viewportTop = entry.rootBounds ? entry.rootBounds.top : 0;
            const leftOverTop = entry.boundingClientRect.bottom <= viewportTop;
            el.classList.remove("is-visible");
            el.classList.toggle("reveal-from-above", leftOverTop);
        });
    }, { rootMargin: "0px", threshold: [0, 0.5] });

    elements.forEach(function (el) {
        enterObserver.observe(el);
        exitObserver.observe(el);
    });

    /* If the user turns on reduced motion mid-visit, stop animating. */
    const onPreferenceChange = function (event) {
        if (!event.matches) return;
        enterObserver.disconnect();
        exitObserver.disconnect();
        showAll();
    };
    if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onPreferenceChange);
    else if (reduceMotion.addListener) reduceMotion.addListener(onPreferenceChange);
})();
