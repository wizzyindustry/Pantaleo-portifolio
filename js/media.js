/**
 * media.js — image fallback.
 * If a gallery, project, tool or Pinterest image fails to load, its frame gets the
 * .img-fallback class, which hides the broken image and shows a neutral
 * placeholder instead of the browser's broken-image icon.
 */
(function () {
    "use strict";

    const FRAMES = ".gallery-item, .project-card__media, .tool-card, .pin";

    /** @param {HTMLImageElement} img */
    function markBroken(img) {
        const frame = img.closest(FRAMES);
        if (frame) frame.classList.add("img-fallback");
    }

    // error events don't bubble, so listen in the capture phase
    document.addEventListener(
        "error",
        function (event) {
            const target = event.target;
            if (target && target.tagName === "IMG") markBroken(target);
        },
        true
    );

    // images that already failed before this deferred script ran
    document.querySelectorAll(FRAMES.split(",").map(function (s) {
        return s.trim() + " img";
    }).join(",")).forEach(function (img) {
        if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) markBroken(img);
    });
})();
