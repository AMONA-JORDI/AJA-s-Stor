// Formulaire de commande : le paiement se fait uniquement en ligne (SasPay, voir js/saspay.js).

// Informations de livraison saisies dans les champs propres à la catégorie du produit.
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

function handleCheckoutSubmit(event) {
    event.preventDefault();
    if (typeof selectedProduct === "undefined" || !selectedProduct) return;
    if (window.SaspayUI) window.SaspayUI.submit();
}

document.addEventListener("DOMContentLoaded", () => {
    const checkoutForm = document.getElementById("checkoutForm");
    if (checkoutForm) {
        checkoutForm.addEventListener("submit", handleCheckoutSubmit);
    }
});
