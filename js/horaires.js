// Horaires de livraison : lus dans CONFIG.horaires (heure de Brazzaville, pas celle de l'appareil du client).
(function () {
    "use strict";

    function cfg() {
        const h = (typeof CONFIG !== "undefined" && CONFIG.horaires) ? CONFIG.horaires : null;
        return h || { ouverture: 6, fermeture: 22, fuseau: "Africa/Brazzaville", libelle: "de 6h à 22h" };
    }

    // Heure courante (0-23) dans le fuseau de la boutique
    function heureBoutique(date) {
        try {
            const parts = new Intl.DateTimeFormat("fr-FR", {
                timeZone: cfg().fuseau,
                hour: "numeric",
                hourCycle: "h23"
            }).formatToParts(date || new Date());
            const h = parts.find((p) => p.type === "hour");
            return h ? parseInt(h.value, 10) : new Date().getHours();
        } catch (_) {
            return new Date().getHours(); // fuseau non supporté : heure de l'appareil
        }
    }

    function estOuvert(date) {
        const h = heureBoutique(date);
        const c = cfg();
        return h >= c.ouverture && h < c.fermeture;
    }

    function refresh() {
        const open = estOuvert();
        const c = cfg();

        const pill = document.getElementById("statusPill");
        const text = document.getElementById("statusText");
        if (pill) pill.classList.toggle("closed", !open);
        if (text) {
            text.textContent = open
                ? `Ouvert · jusqu'à ${c.fermeture}h`
                : `Fermé · rouvre à ${c.ouverture}h`;
        }

        const hero = document.getElementById("heroHours");
        if (hero) hero.textContent = `🕐 Livraison ${c.libelle}`;

        const note = document.getElementById("hoursNote");
        if (note) {
            note.className = "hours-note " + (open ? "open" : "closed");
            note.textContent = open
                ? `🟢 Boutique ouverte : livraison ${c.libelle}.`
                : `🌙 Boutique fermée : vous pouvez payer maintenant, votre commande sera livrée dès ${c.ouverture}h (heure de Brazzaville).`;
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        refresh();
        setInterval(refresh, 60000);
    });

    window.Horaires = { estOuvert, refresh };
})();
