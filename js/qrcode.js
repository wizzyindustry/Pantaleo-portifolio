/**
 * qrcode.js — Smart QR Generator page.
 * Uses the qrcodejs library (global QRCode), loaded before this file.
 * Errors are shown inline next to the input, never with alert().
 */
(function () {
    "use strict";

    const form = document.getElementById("qr-form");
    if (!form) return;

    const input = document.getElementById("link");
    const errorEl = document.getElementById("link-error");
    const output = document.getElementById("qrcode");
    const result = document.getElementById("qr-result");
    const downloadButton = document.getElementById("download");
    const status = document.getElementById("qr-status");

    function showError(message) {
        errorEl.textContent = message;
        input.setAttribute("aria-invalid", "true");
        input.focus();
    }

    function clearError() {
        errorEl.textContent = "";
        input.removeAttribute("aria-invalid");
    }

    input.addEventListener("input", function () {
        if (input.getAttribute("aria-invalid") === "true" && input.value.trim()) clearError();
    });

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        const value = input.value.trim();

        if (!value) {
            showError("Please enter a link first.");
            return;
        }
        if (typeof window.QRCode !== "function") {
            showError("The QR code tool couldn’t load. Check your connection and refresh the page.");
            return;
        }

        clearError();
        output.textContent = "";
        new window.QRCode(output, value);
        result.hidden = false;
        status.textContent = "QR code generated. You can download it now.";
    });

    downloadButton.addEventListener("click", function () {
        // qrcodejs draws a <canvas> and also fills an <img> asynchronously;
        // the canvas is always ready, so prefer it.
        const canvas = output.querySelector("canvas");
        const img = output.querySelector("img");
        const src = canvas ? canvas.toDataURL("image/png") : img && img.src;
        if (!src) {
            status.textContent = "Generate a QR code first.";
            return;
        }
        const link = document.createElement("a");
        link.href = src;
        link.download = "qrcode.png";
        document.body.appendChild(link);
        link.click();
        link.remove();
    });
})();
