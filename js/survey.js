/**
 * survey.js — 5-step Swahili feedback survey that sends the answers to
 * WhatsApp. All visible text stays in Swahili.
 *
 *  - Steps are <section class="step" data-step="n">; buttons carry
 *    data-action="next | back | submit" (one delegated listener).
 *  - Option buttons (data-group / data-val) use aria-pressed.
 *  - Star rating buttons use aria-pressed and classes for colour.
 *  - Validation messages are shown inline (no alert()).
 */
(function () {
    "use strict";

    const root = document.querySelector("[data-survey]");
    if (!root) return;

    const TOTAL = 5;
    const WHATSAPP_NUMBER = "255793085794";
    const RATING_LABELS = {
        1: "Mbaya 😕",
        2: "Wastani 🙂",
        3: "Nzuri 😊",
        4: "Nzuri Sana 🤩",
        5: "Bora Kabisa! 🔥🔥🔥"
    };
    const RATING_HINT = "Gusa nyota kutathmini";

    const data = { stars: 0, liked: "", bamba: "", boresha: "", recommend: "" };
    let current = 1;
    let busy = false;

    const progress = root.querySelector(".survey__progress");
    const stepTitle = document.getElementById("stepTitle");
    const stepLoader = document.getElementById("step-loader");
    const nameInput = document.getElementById("name");
    const stars = Array.prototype.slice.call(root.querySelectorAll(".star"));
    const ratingText = document.getElementById("ratingText");

    const step = function (n) {
        return root.querySelector('.step[data-step="' + n + '"]');
    };

    /* ---- Inline errors ---- */

    function setError(id, message) {
        const el = document.getElementById(id);
        if (el) el.textContent = message || "";
    }

    /* ---- Navigation ---- */

    function updateProgress() {
        progress.style.setProperty("--progress", String(current / TOTAL));
        progress.setAttribute("aria-valuenow", String(current));
        stepTitle.textContent = "Hatua " + current + " ya " + TOTAL;
    }

    function goTo(n) {
        step(current).classList.remove("is-active");
        current = n;
        step(current).classList.add("is-active");
        updateProgress();
        stepTitle.focus({ preventScroll: true });
    }

    /** Validate the current step before moving on. */
    function validStep(n) {
        if (n === 1) {
            if (!nameInput.value.trim()) {
                nameInput.setAttribute("aria-invalid", "true");
                setError("name-error", "Weka jina kwanza");
                nameInput.focus();
                return false;
            }
            nameInput.removeAttribute("aria-invalid");
            setError("name-error", "");
        }
        if (n === 3 && data.stars === 0) {
            setError("stars-error", "Tafadhali chagua nyota kwanza");
            stars[0].focus();
            return false;
        }
        return true;
    }

    function next() {
        if (busy || current >= TOTAL || !validStep(current)) return;
        busy = true;
        // short "loading next step" pause, kept from the original survey
        stepLoader.hidden = false;
        window.setTimeout(function () {
            stepLoader.hidden = true;
            busy = false;
            goTo(current + 1);
        }, 900);
    }

    function back() {
        if (busy || current <= 1) return;
        goTo(current - 1);
    }

    function submit() {
        if (data.stars === 0) {
            goTo(3);
            validStep(3);
            return;
        }
        const val = function (id) {
            return document.getElementById(id).value.trim();
        };
        const message =
            "*FEEDBACK YA PORTFOLIO - EMANUEL*\n\n" +
            "*Jina:* " + val("name") + "\n" +
            "*Alitoka:* " + val("source") + "\n" +
            "*Alipenda:* " + data.liked + "\n" +
            "*Nyota:* " + data.stars + "/5 ⭐ - " + RATING_LABELS[data.stars] + "\n" +
            "*Kilichombamba:* " + data.bamba + "\n" +
            "*Niboreshe:* " + data.boresha + "\n" +
            "*Ananipendekeza:* " + data.recommend + "\n\n" +
            "*Maoni binafsi:* " + val("personalFeedback") + "\n\n" +
            "*Ujumbe wa mwisho:* " + val("finalMsg");

        const popup = window.open(
            "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message),
            "_blank"
        );
        if (popup) popup.opener = null;
    }

    root.addEventListener("click", function (event) {
        const actionEl = event.target.closest("[data-action]");
        if (actionEl) {
            const action = actionEl.getAttribute("data-action");
            if (action === "next") next();
            else if (action === "back") back();
            else if (action === "submit") submit();
            return;
        }

        /* option buttons */
        const option = event.target.closest(".opt");
        if (option) {
            const group = option.closest("[data-group]");
            group.querySelectorAll(".opt").forEach(function (o) {
                o.setAttribute("aria-pressed", String(o === option));
            });
            data[group.getAttribute("data-group")] = option.getAttribute("data-val");
            return;
        }

        /* stars */
        const star = event.target.closest(".star");
        if (star) {
            data.stars = parseInt(star.getAttribute("data-v"), 10);
            paintStars(data.stars, false);
            ratingText.textContent = RATING_LABELS[data.stars];
            setError("stars-error", "");
        }
    });

    nameInput.addEventListener("input", function () {
        if (nameInput.value.trim()) {
            nameInput.removeAttribute("aria-invalid");
            setError("name-error", "");
        }
    });

    // Enter in the name field moves on instead of doing nothing
    nameInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            event.preventDefault();
            next();
        }
    });

    /* ---- Stars ---- */

    /**
     * @param {number} value number of stars to fill
     * @param {boolean} preview hover preview (lighter colour) or chosen value
     */
    function paintStars(value, preview) {
        stars.forEach(function (s, i) {
            const on = i < value;
            const icon = s.querySelector("i");
            icon.className = on ? "fa-solid fa-star" : "fa-regular fa-star";
            s.classList.toggle("is-on", on && !preview);
            s.classList.toggle("is-preview", on && preview);
            if (!preview) s.setAttribute("aria-pressed", String(i + 1 === value));
        });
    }

    stars.forEach(function (s) {
        const show = function () {
            const v = parseInt(s.getAttribute("data-v"), 10);
            paintStars(v, true);
            ratingText.textContent = RATING_LABELS[v];
        };
        s.addEventListener("mouseenter", show);
        s.addEventListener("focus", show);
    });

    const resetPreview = function () {
        paintStars(data.stars, false);
        ratingText.textContent = data.stars ? RATING_LABELS[data.stars] : RATING_HINT;
    };
    const starGroup = document.getElementById("stars");
    starGroup.addEventListener("mouseleave", resetPreview);
    starGroup.addEventListener("focusout", function (event) {
        if (!starGroup.contains(event.relatedTarget)) resetPreview();
    });

    updateProgress();
})();
