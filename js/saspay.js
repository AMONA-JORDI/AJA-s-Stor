// Paiement en ligne SasPay : côté navigateur.
// AUCUNE clé API ici. Le navigateur parle uniquement à votre serveur
// (api/saspay-pay pour lancer le paiement, api/saspay-status pour le suivre).
(function () {
    "use strict";

    const POLL_EVERY_MS = 4000;
    const POLL_MAX_MS = 180000; // 3 minutes

    let product = null;
    let pollToken = 0;          // incrémenté pour arrêter un suivi en cours
    let busy = false;
    let done = false;
    let lastSig = null;         // empreinte de la dernière commande envoyée
    let idemKey = null;         // une clé par intention de paiement
    let currentPaymentId = "";  // référence affichée au client

    const $ = (id) => document.getElementById(id);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    function cfg() {
        return (typeof CONFIG !== "undefined" && CONFIG.saspay) ? CONFIG.saspay : { actif: false };
    }

    function newKey() {
        if (window.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
        return "k-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
    }

    function getQty() {
        const q = parseInt(($("orderQty") || {}).value, 10);
        return Math.min(20, Math.max(1, Number.isFinite(q) ? q : 1));
    }

    // ---------- Prix, frais estimés et total ----------
    function computeAmounts() {
        if (!product) return { price: 0, fees: 0, total: 0, feesOnCustomer: false };
        const price = Number(product.prix) * getQty();
        const f = cfg().frais || {};
        const feesOnCustomer = f.mode === "ADD_ON";
        const fees = feesOnCustomer
            ? Math.max(Number(f.minimum) || 0, Math.ceil(price * (Number(f.pourcent) || 0) / 100))
            : 0;
        return { price, fees, total: price + fees, feesOnCustomer };
    }

    function totalText() {
        const a = computeAmounts();
        return (a.feesOnCustomer ? "≈ " : "") + formatPrice(a.total);
    }

    function updateTotal() {
        const a = computeAmounts();
        const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
        set("saspayPrice", formatPrice(a.price));
        set("saspayFees", "≈ " + formatPrice(a.fees));
        set("saspayTotal", totalText());
        const feesRow = $("feesRow");
        if (feesRow) feesRow.style.display = a.feesOnCustomer ? "" : "none";
        const feesNote = $("feesNote");
        if (feesNote) feesNote.style.display = a.feesOnCustomer ? "" : "none";
        const pct = (cfg().frais || {}).pourcent;
        const lbl = $("feesLabel");
        if (lbl && pct) lbl.textContent = `Frais de paiement Mobile Money (≈ ${String(pct).replace(".", ",")} %)`;
    }

    // ---------- Affichage du statut (textContent uniquement : aucune injection HTML) ----------
    function whatsappHref(ref) {
        const num = (typeof CONFIG !== "undefined" && CONFIG.vendeurWhatsapp) ? CONFIG.vendeurWhatsapp : "";
        if (!num) return "";
        const msg = ref
            ? `Bonjour AJA's Store, je vous contacte au sujet de ma commande. Référence : ${ref}`
            : "Bonjour AJA's Store, j'ai une question sur ma commande.";
        return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
    }

    function addReference(box, ref) {
        if (!ref) return;
        const p = document.createElement("p");
        p.className = "pay-ref";
        p.appendChild(document.createTextNode("Référence de votre commande : "));
        const code = document.createElement("code");
        code.textContent = ref;
        p.appendChild(code);
        box.appendChild(p);

        const hint = document.createElement("p");
        hint.className = "pay-ref-hint";
        hint.textContent = "Gardez cette référence : elle permet de retrouver votre commande si vous nous contactez.";
        box.appendChild(hint);
    }

    function addLink(box, href, label, className) {
        if (!href) return;
        const a = document.createElement("a");
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.className = className || "pay-link";
        a.textContent = label;
        box.appendChild(a);
    }

    function setStatus(kind, text, opts) {
        const o = opts || {};
        const box = $("payStatus");
        if (!box) return;
        box.className = "pay-status " + kind;
        box.hidden = false;
        box.textContent = "";
        const p = document.createElement("p");
        p.textContent = text;
        box.appendChild(p);
        if (o.ref) addReference(box, o.ref);
        if (o.link) addLink(box, o.link, "Ouvrir la page de paiement", "pay-link");
        if (o.whatsapp) addLink(box, whatsappHref(o.ref), "💬 Contacter AJA's Store sur WhatsApp", "pay-link pay-link-wa");
    }

    function clearStatus() {
        const box = $("payStatus");
        if (!box) return;
        box.hidden = true;
        box.textContent = "";
        box.className = "pay-status";
    }

    function renderButton() {
        const btn = document.querySelector("#checkoutForm button[type='submit']");
        if (!btn) return;
        if (!cfg().actif) {
            btn.textContent = "Paiement indisponible";
            btn.disabled = true;
        } else if (done) {
            btn.textContent = "✅ Paiement confirmé";
            btn.disabled = true;
        } else if (busy) {
            btn.textContent = "⏳ En attente de confirmation...";
            btn.disabled = true;
        } else {
            btn.textContent = "💳 Payer " + totalText();
            btn.disabled = false;
        }
    }

    // ---------- Fins de parcours ----------
    function closedNotice() {
        const open = !window.Horaires || window.Horaires.estOuvert();
        if (open) return "";
        const h = (typeof CONFIG !== "undefined" && CONFIG.horaires) ? CONFIG.horaires.ouverture : 6;
        return ` La boutique est actuellement fermée : votre commande sera livrée dès ${h}h (heure de Brazzaville).`;
    }

    function onSuccess() {
        const ref = currentPaymentId;
        busy = false;
        done = true;
        lastSig = null;
        idemKey = null;
        const form = $("checkoutForm");
        if (form) form.reset();
        updateTotal();
        setStatus(
            "success",
            "✅ Paiement confirmé ! Votre commande est en cours de traitement." + closedNotice(),
            { ref, whatsapp: true }
        );
        renderButton();
    }

    function onFailed() {
        busy = false;
        lastSig = null; // le prochain essai créera un NOUVEAU paiement (nouvelle clé)
        idemKey = null;
        setStatus("error", "❌ Le paiement a été refusé, expiré ou annulé. Vérifiez votre solde et votre numéro, puis réessayez.");
        renderButton();
    }

    function onTimeout() {
        busy = false; // on garde la même clé : relancer ne crée pas de doublon
        setStatus(
            "warn",
            "Nous n'avons pas encore reçu la confirmation. Si vous avez validé sur votre téléphone, votre commande sera traitée automatiquement dès réception. Sinon, cliquez à nouveau sur « Payer ».",
            { ref: currentPaymentId, whatsapp: true }
        );
        renderButton();
    }

    async function poll(paymentId, token) {
        const started = Date.now();
        while (token === pollToken && Date.now() - started < POLL_MAX_MS) {
            await sleep(POLL_EVERY_MS);
            if (token !== pollToken) return;
            try {
                const url = cfg().statusUrl + "?id=" + encodeURIComponent(paymentId);
                const resp = await fetch(url);
                const result = await resp.json().catch(() => ({}));
                if (resp.status === 429) { await sleep(10000); continue; } // trop d'appels : on espace
                if (resp.status === 404) return onFailed();
                if (resp.ok && result.ok) {
                    if (result.status === "SUCCESS") return onSuccess();
                    if (result.status && result.status !== "PENDING") return onFailed();
                }
            } catch (_) {
                // coupure réseau passagère : on réessaie au prochain tour
            }
        }
        if (token === pollToken) onTimeout();
    }

    // ---------- Envoi ----------
    async function submit() {
        if (busy || done || !product) return;
        const c = cfg();
        if (!c.actif || !c.payUrl || !c.statusUrl) {
            setStatus("error", "Le paiement en ligne est momentanément indisponible. Réessayez plus tard.");
            return;
        }

        const payload = {
            productId: product.id,
            quantity: getQty(),
            customer: {
                name: ($("clientName") || {}).value ? $("clientName").value.trim() : "",
                phone: ($("clientPhone") || {}).value ? $("clientPhone").value.trim() : "",
                email: ($("clientEmail") || {}).value ? $("clientEmail").value.trim() : ""
            },
            details: typeof getDynamicDeliveryDetails === "function" ? getDynamicDeliveryDetails() : [],
            website: "" // champ anti-robot, doit rester vide
        };

        // Même commande => même clé (un retry réseau ne double jamais le débit).
        const sig = JSON.stringify(payload);
        if (sig !== lastSig || !idemKey) {
            lastSig = sig;
            idemKey = newKey();
        }
        payload.idempotencyKey = idemKey;

        busy = true;
        currentPaymentId = "";
        renderButton();
        setStatus("pending", "Envoi de la demande de paiement...");
        const token = ++pollToken;

        try {
            const resp = await fetch(c.payUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const result = await resp.json().catch(() => ({}));
            if (token !== pollToken) return; // fenêtre fermée entre-temps

            if (!resp.ok || !result.ok) {
                lastSig = null; // réponse reçue en erreur : le prochain essai repart avec une nouvelle clé
                idemKey = null;
                throw new Error(result.error || "Erreur serveur");
            }

            currentPaymentId = result.paymentId || "";

            if (result.checkoutUrl) {
                // checkout_url non vide : sans cette page, aucun paiement n'a lieu.
                setStatus(
                    "pending",
                    "Finalisez le paiement sur la page sécurisée de paiement. Cette fenêtre se mettra à jour dès la confirmation.",
                    { link: result.checkoutUrl, ref: currentPaymentId }
                );
                const win = window.open(result.checkoutUrl, "_blank", "noopener,noreferrer");
                if (!win) {
                    // Nouvel onglet bloqué : on redirige cette page (le webhook traitera la commande).
                    window.location.assign(result.checkoutUrl);
                    return;
                }
            } else {
                setStatus(
                    "pending",
                    "Demande envoyée. Confirmez le paiement sur votre téléphone MTN MoMo avec votre code PIN.",
                    { ref: currentPaymentId }
                );
            }
            await poll(result.paymentId, token);
        } catch (err) {
            if (token !== pollToken) return;
            busy = false;
            renderButton();
            const msg = (err instanceof TypeError)
                ? "Connexion impossible. Vérifiez votre connexion et réessayez."
                : (err.message || "Erreur inattendue. Réessayez.");
            setStatus("error", "❌ " + msg);
        }
    }

    // ---------- Points d'entrée utilisés par catalog.js / checkout.js ----------
    function onModalOpen(p) {
        product = p;
        pollToken++;
        busy = false;
        done = false;
        currentPaymentId = "";

        const qty = $("orderQty");
        if (qty) qty.value = 1;
        const terms = $("acceptTerms");
        if (terms) terms.checked = false;

        clearStatus();
        updateTotal();
        if (window.Horaires) window.Horaires.refresh();
        if (!cfg().actif) setStatus("error", "Le paiement en ligne est momentanément indisponible. Réessayez plus tard.");
        renderButton();
    }

    function onModalClose() {
        pollToken++; // arrête le suivi ; le webhook prend le relais si le paiement aboutit
    }

    document.addEventListener("DOMContentLoaded", () => {
        const qty = $("orderQty");
        if (qty) {
            qty.addEventListener("input", () => { updateTotal(); renderButton(); });
        }
    });

    window.SaspayUI = {
        onModalOpen,
        onModalClose,
        submit
    };
})();
