/**
 * contact.js — pricing "Choose …" buttons and the contact form.
 *
 *  - Buttons with data-service="logo|poster|web|game" pre-select the matching
 *    option; ?service=<value> in the URL does the same on load.
 *  - Inline, accessible validation (aria-invalid + aria-describedby) using
 *    native constraint validation; runs on blur and on submit.
 *  - On a valid submit: opens WhatsApp with the lead (must happen inside the
 *    click, or popup blockers stop it), then posts the same data to
 *    FormSubmit with a loading state, a timeout, and inline success / error
 *    messages. On error the user's input is kept and a "Try again" button
 *    re-sends to FormSubmit only.
 */
(function () {
    "use strict";

    const WHATSAPP_NUMBER = "255793085794";
    const FORMSUBMIT_URL = "https://formsubmit.co/ajax/teshaemmanuel712@gmail.com";
    const TIMEOUT_MS = 15000;

    // #contact-form is the section (anchor target of the "Choose …" links)
    const form = document.getElementById("contact-form-el");
    const serviceSelect = document.getElementById("service");

    /* ---- Service pre-selection ---- */

    /** @param {string} value an option value of the service select */
    function selectService(value) {
        if (!serviceSelect) return;
        const exists = Array.prototype.some.call(serviceSelect.options, function (o) {
            return o.value === value;
        });
        if (!exists) return;
        serviceSelect.value = value;
        validateField(serviceSelect);
    }

    document.addEventListener("click", function (event) {
        const trigger = event.target.closest("[data-service]");
        if (trigger) selectService(trigger.getAttribute("data-service"));
    });

    const param = new URLSearchParams(window.location.search).get("service");
    if (param) selectService(param);

    if (!form) return;

    /* ---- Validation ---- */

    const MESSAGES = {
        name: { valueMissing: "Please enter your name." },
        email: {
            valueMissing: "Please enter your email address.",
            typeMismatch: "Please enter a valid email address, e.g. name@example.com."
        },
        service: { valueMissing: "Please choose the service you need." },
        message: { valueMissing: "Please tell me a little about your project." }
    };

    const fields = Array.prototype.slice.call(form.querySelectorAll(".field__input"));

    /**
     * Validate one control and show / clear its inline message.
     * @param {HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement} input
     * @returns {boolean}
     */
    function validateField(input) {
        // a value of only spaces doesn't count as filled in
        if (input.tagName !== "SELECT" && input.value !== "" && input.value.trim() === "") {
            input.value = "";
        }
        const valid = input.checkValidity();
        const errorEl = document.getElementById(input.id + "-error");
        const field = input.closest(".field");

        if (valid) {
            input.removeAttribute("aria-invalid");
            if (errorEl) errorEl.textContent = "";
        } else {
            const map = MESSAGES[input.name] || {};
            const v = input.validity;
            const message = (v.valueMissing && map.valueMissing) ||
                (v.typeMismatch && map.typeMismatch) ||
                input.validationMessage;
            input.setAttribute("aria-invalid", "true");
            if (errorEl) errorEl.textContent = message;
        }
        if (field) field.classList.toggle("is-valid", valid && input.value !== "" && input.required);
        return valid;
    }

    fields.forEach(function (input) {
        input.addEventListener("blur", function () {
            if (input.value !== "" || input.dataset.touched) validateField(input);
            input.dataset.touched = "true";
        });
        // once a field shows an error, clear it as soon as it's fixed
        input.addEventListener("input", function () {
            if (input.getAttribute("aria-invalid") === "true") validateField(input);
        });
        input.addEventListener("change", function () {
            if (input.tagName === "SELECT") validateField(input);
        });
    });

    /* ---- Status message ---- */

    const statusEl = document.getElementById("form-status");
    const submitButton = form.querySelector('[type="submit"]');

    /**
     * @param {"success"|"error"|"info"} type
     * @param {string} text
     * @param {{label: string, onClick?: Function, href?: string}=} action
     */
    function showStatus(type, text, action) {
        if (!statusEl) return;
        statusEl.className = "notice notice--" + type;
        statusEl.textContent = "";

        const span = document.createElement("span");
        span.className = "notice__text";
        span.textContent = text;
        statusEl.appendChild(span);

        if (action) {
            let control;
            if (action.href) {
                control = document.createElement("a");
                control.href = action.href;
                control.target = "_blank";
                control.rel = "noopener noreferrer";
            } else {
                control = document.createElement("button");
                control.type = "button";
                control.addEventListener("click", action.onClick);
            }
            control.className = "btn btn--secondary";
            control.textContent = action.label;
            statusEl.appendChild(control);
        }
        statusEl.hidden = false;
    }

    function setLoading(loading) {
        submitButton.classList.toggle("is-loading", loading);
        submitButton.setAttribute("aria-disabled", String(loading));
        form.setAttribute("aria-busy", String(loading));
    }

    /* ---- Submission ---- */

    /** Read the lead by field name, using option labels for the selects. */
    function readLead() {
        const data = new FormData(form);
        const label = function (select) {
            const option = select.options[select.selectedIndex];
            return option ? option.text : "";
        };
        return {
            Name: String(data.get("name") || "").trim(),
            Email: String(data.get("email") || "").trim(),
            Service: label(form.elements.service),
            Budget: label(form.elements.budget),
            Message: String(data.get("message") || "").trim()
        };
    }

    /** @returns {string} wa.me link with the lead, properly URL-encoded */
    function whatsappUrl(lead) {
        const text =
            "*New Lead From Website*\n\n" +
            "*Name:* " + lead.Name + "\n" +
            "*Email:* " + lead.Email + "\n" +
            "*Service:* " + lead.Service + "\n" +
            "*Budget:* " + lead.Budget + "\n" +
            "*Message:* " + lead.Message;
        return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text);
    }

    /** POST the lead to FormSubmit with a timeout. */
    function sendEmail(lead, waLink) {
        setLoading(true);
        showStatus("info", "Sending your message…");

        const controller = "AbortController" in window ? new AbortController() : null;
        const timer = window.setTimeout(function () {
            if (controller) controller.abort();
        }, TIMEOUT_MS);

        fetch(FORMSUBMIT_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(lead),
            signal: controller ? controller.signal : undefined
        })
            .then(function (response) {
                if (!response.ok) throw new Error("http");
                return response.json().catch(function () {
                    return {};
                });
            })
            .then(function (result) {
                if (result && String(result.success) === "false") throw new Error("rejected");
                showStatus(
                    "success",
                    "Thank you! Your message has been sent. Emanuel will get back to you shortly.",
                    waLink ? { label: "Open WhatsApp", href: waLink } : undefined
                );
                form.reset();
                fields.forEach(function (input) {
                    input.removeAttribute("aria-invalid");
                    delete input.dataset.touched;
                    const field = input.closest(".field");
                    if (field) field.classList.remove("is-valid");
                });
            })
            .catch(function (error) {
                let reason = "Something went wrong while sending your message.";
                if (error && error.name === "AbortError") reason = "Sending took too long and was stopped.";
                else if (navigator.onLine === false) reason = "You appear to be offline.";
                showStatus("error", reason + " Your details are still in the form.", {
                    label: "Try again",
                    onClick: function () {
                        sendEmail(lead, waLink);
                    }
                });
            })
            .finally(function () {
                window.clearTimeout(timer);
                setLoading(false);
            });
    }

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        if (form.getAttribute("aria-busy") === "true") return;

        const invalid = fields.filter(function (input) {
            return !validateField(input);
        });
        if (invalid.length) {
            invalid[0].focus();
            showStatus("error", "Please fix the highlighted field" + (invalid.length > 1 ? "s" : "") + " and try again.");
            return;
        }

        const lead = readLead();
        const link = whatsappUrl(lead);

        // Open WhatsApp synchronously so popup blockers allow it.
        const popup = window.open(link, "_blank");
        if (popup) popup.opener = null;

        // If the popup was blocked, offer the link in the success message.
        sendEmail(lead, popup ? "" : link);
    });
})();
