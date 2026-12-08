/**
 * loader.js — square-grid page loader (shared by every page).
 *
 * Markup (first element inside <body>):
 *   <div class="loader" data-loader role="status"> … 9 × .loader__square … </div>
 *
 * Behaviour
 *  - Hides on window "load", but never before MIN_VISIBLE ms (avoids a flash)
 *    and never later than MAX_VISIBLE ms (a slow image can't trap the user).
 *  - Fades out with CSS (.is-hidden), then is removed from the DOM.
 *  - Sets aria-busy on <main> while loading.
 *  - core.css also hides the overlay at 4s on its own if this script never runs.
 */
(function () {
    "use strict";

    const MIN_VISIBLE = 500;
    const MAX_VISIBLE = 4000;

    const loader = document.querySelector("[data-loader]");
    if (!loader) return;

    const main = document.querySelector("main");
    if (main) main.setAttribute("aria-busy", "true");

    let hidden = false;

    /** Fade the loader out, then take it out of the DOM / accessibility tree. */
    function hide() {
        if (hidden) return;
        hidden = true;

        // performance.now() counts from navigation start, so this is the
        // time the loader has actually been on screen.
        const wait = Math.max(0, MIN_VISIBLE - performance.now());

        window.setTimeout(function () {
            loader.classList.add("is-hidden");
            loader.setAttribute("aria-hidden", "true");
            if (main) main.removeAttribute("aria-busy");

            const remove = function () {
                if (loader.isConnected) loader.remove();
            };
            loader.addEventListener("transitionend", remove, { once: true });
            window.setTimeout(remove, 800); // in case transitionend never fires
        }, wait);
    }

    if (document.readyState === "complete") {
        hide();
    } else {
        window.addEventListener("load", hide, { once: true });
    }

    // measured from navigation start, not from when this deferred script ran
    // (deferred scripts wait for slow stylesheets)
    window.setTimeout(hide, Math.max(0, MAX_VISIBLE - performance.now()));
})();
