/**
 * gallery.js — gallery page filters (Web / Graphics / Posters / Logos).
 *
 * Without JavaScript the filter links are plain anchors that jump to each
 * section. With JavaScript they become toggle buttons that show only the
 * chosen section ("All" shows everything). The choice is kept in the URL
 * hash, so /pages/gallary.html#poster still opens on the posters.
 */
(function () {
    "use strict";

    const bar = document.querySelector("[data-gallery-filters]");
    if (!bar) return;

    const buttons = Array.prototype.slice.call(bar.querySelectorAll("[data-filter]"));
    const sections = Array.prototype.slice.call(document.querySelectorAll("[data-category]"));
    const status = document.getElementById("gallery-status");

    buttons.forEach(function (button) {
        button.setAttribute("role", "button");
    });

    /** @param {string} filter category id, or "all" */
    function apply(filter) {
        const known = sections.some(function (s) {
            return s.getAttribute("data-category") === filter;
        });
        const active = known ? filter : "all";

        sections.forEach(function (section) {
            section.hidden = active !== "all" && section.getAttribute("data-category") !== active;
        });

        let label = "";
        buttons.forEach(function (button) {
            const on = button.getAttribute("data-filter") === active;
            button.setAttribute("aria-pressed", String(on));
            if (on) label = button.textContent.trim();
        });

        if (status) status.textContent = "Showing: " + label;
    }

    bar.addEventListener("click", function (event) {
        const button = event.target.closest("[data-filter]");
        if (!button) return;
        event.preventDefault();
        const filter = button.getAttribute("data-filter");
        apply(filter);
        const url = window.location.pathname + window.location.search + (filter === "all" ? "" : "#" + filter);
        history.replaceState(null, "", url);
    });

    // keyboard: role="button" links should also respond to Space
    bar.addEventListener("keydown", function (event) {
        if (event.key === " " && event.target.matches("[data-filter]")) {
            event.preventDefault();
            event.target.click();
        }
    });

    apply(window.location.hash.slice(1) || "all");

    window.addEventListener("hashchange", function () {
        apply(window.location.hash.slice(1) || "all");
    });
})();
