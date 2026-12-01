// Envoie la commande à votre serveur, qui vous prévient sur WhatsApp automatiquement.
// Remplace l'ancien système qui ouvrait wa.me chez le client.

function getDynamicDeliveryDetails() {
    const inputs = document.querySelectorAll("#dynamicCategoryFields input, #dynamicCategoryFields select, #dynamicCategoryFields textarea");
    if (!inputs.length) return [];

    const details = [];
    inputs.forEach(input => {
        const label = input.getAttribute("data-label") || input.name || input.id || "Information";
        const val = input.value.trim();
        if (val) {
            details.push(`- ${label} : ${val}`);
        }
    });
    return details;
}

function setSubmitState(loading) {
    const btn = document.querySelector("#checkoutForm button[type='submit']");
    if (!btn) return;
    if (loading) {
        btn.dataset.label = btn.textContent;
        btn.textContent = "⏳ Envoi en cours...";
        btn.disabled = true;
    } else {
        btn.textContent = btn.dataset.label || btn.textContent;
        btn.disabled = false;
    }
}

async function handleCheckoutSubmit(event) {
    event.preventDefault();
    if (typeof selectedProduct === "undefined" || !selectedProduct) return;

    const apiUrl = (typeof CONFIG !== "undefined" && CONFIG.apiUrl) ? CONFIG.apiUrl : "";
    if (!apiUrl) {
        alert("Le service de commande n'est pas configuré. Contactez la boutique.");
        return;
    }

    const nameEl = document.getElementById("clientName");
    const phoneEl = document.getElementById("clientPhone");
    const txIdEl = document.getElementById("txId");

    const payload = {
        product: {
            nom: selectedProduct.nom,
            categorie: selectedProduct.categorie,
            sousCategorie: selectedProduct.sousCategorie || "",
            prix: selectedProduct.prix
        },
        customer: {
            name: nameEl ? nameEl.value.trim() : "",
            phone: phoneEl ? phoneEl.value.trim() : "",
            details: getDynamicDeliveryDetails(),
            txId: txIdEl ? txIdEl.value.trim() : ""
        },
        website: "" // champ anti-robot, doit rester vide
    };

    setSubmitState(true);
    try {
        const resp = await fetch(apiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const result = await resp.json().catch(() => ({}));

        if (!resp.ok || !result.ok) {
            throw new Error(result.error || "Erreur serveur");
        }

        alert("✅ Commande envoyée ! Nous vous contactons très vite.");
        const form = document.getElementById("checkoutForm");
        if (form) form.reset();
        if (typeof closeOrderModal === "function") closeOrderModal();
    } catch (err) {
        console.error(err);
        alert("❌ L'envoi a échoué. Vérifiez votre connexion et réessayez.");
    } finally {
        setSubmitState(false);
    }
}

function copyMerchantNumber() {
    const numero = (typeof CONFIG !== "undefined" && CONFIG.numeroAffichage)
        ? CONFIG.numeroAffichage
        : "+242 06 945 37 74";

    const btn = document.getElementById("copyNumberBtn");

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(numero).then(() => {
            if (btn) {
                const original = btn.textContent;
                btn.textContent = "Copié !";
                setTimeout(() => { btn.textContent = original; }, 2000);
            }
        });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const checkoutForm = document.getElementById("checkoutForm");
    if (checkoutForm) {
        checkoutForm.addEventListener("submit", handleCheckoutSubmit);
    }

    const copyBtn = document.getElementById("copyNumberBtn");
    if (copyBtn) {
        copyBtn.addEventListener("click", copyMerchantNumber);
    }
});
