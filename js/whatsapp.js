/**
 * whatsapp.js — redirect page: sends the visitor to Emanuel's WhatsApp
 * link after a short pause (same 2.5s delay as before).
 */
(function () {
    "use strict";

    const target = document.querySelector("[data-redirect]");
    if (!target) return;

    window.setTimeout(function () {
        window.location.href = target.getAttribute("href");
    }, 2500);
})();
