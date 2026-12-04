const CONFIG = {
    nomBoutique: "AJA's Store",
    devise: "FCFA",
    // Horaires de livraison (heure locale de Brazzaville). Le paiement reste possible 24 h/24 ;
    // en dehors des horaires, la commande est livrée à la réouverture.
    horaires: {
        ouverture: 6,
        fermeture: 22,
        fuseau: "Africa/Brazzaville",
        libelle: "de 6h à 22h (heure de Brazzaville)"
    },
    // Paiement en ligne SasPay (le serveur Vercel garde la clé API, jamais le navigateur)
    saspay: {
        actif: true,                 // false = le paiement est désactivé (message « indisponible »)
        payUrl: "https://aja-store-api.vercel.app/api/saspay-pay",
        statusUrl: "https://aja-store-api.vercel.app/api/saspay-status",
        // Frais de paiement Mobile Money : ADD_ON = payés par le client en plus du prix, DEDUCTED = à votre charge.
        // Doit correspondre à SASPAY_FEE_MODE côté serveur (défaut ADD_ON). Estimation affichée au client :
        // le montant exact est calculé par SasPay et confirmé sur le téléphone avant tout débit.
        frais: { mode: "ADD_ON", pourcent: 5.7, minimum: 12 }
    },
    vendeurWhatsapp: "242069453774",
    reseaux: {
        tiktok: "https://www.tiktok.com/@ajastore65?_r=1&_t=ZS-9BwdALTGbC8",
        chaineWhatsapp: "https://whatsapp.com/channel/0029VbEOmE2I1rcoEi9UPI0u",
        whatsappCollab: "https://wa.me/242069453774?text=" + encodeURIComponent("Bonjour AJA's Store, je vous contacte pour une collaboration.")
    }
};
const CATEGORIES = [
    {
        nom: "Gaming",
        image: "image/jeux.png",
        description: "Recharges jeux, cartes cadeaux, abonnements consoles et crédits en ligne."
    },
    {
        nom: "Streaming TV",
        image: "image/tv.webp",
        description: "Netflix, Prime Video, IPTV, chaînes sport et films en haute définition."
    },
    {
        nom: "Streaming musique",
        image: "image/musique.webp",
        description: "Spotify, Apple Music, Deezer et abonnements audio illimités."
    },
    {
        nom: "Tout",
        image: "image/tout.jpg",
        description: "Afficher l'ensemble de tous les produits disponibles dans la boutique."
    }
];
const CHAMPS_PAR_CATEGORIE = {
    "Gaming": [
        {
            id: "extraField1",
            label: "ID Joueur / Pseudo in-game",
            placeholder: "Ex. : AJA_Gamer#1234",
            type: "text",
            required: true
        }
    ],
    "Streaming TV": [
        {
            id: "extraField1",
            label: "Adresse e-mail ou identifiant de réception",
            placeholder: "Ex. : client@exemple.com",
            type: "email",
            required: true
        }
    ],
    "Streaming musique": [
        {
            id: "extraField1",
            label: "Adresse e-mail associée au compte musical",
            placeholder: "Ex. : musique@exemple.com",
            type: "email",
            required: true
        }
    ],
    "default": [
        {
            id: "extraField1",
            label: "Identifiant ou e-mail de livraison",
            placeholder: "Ex. : nom@exemple.com ou identifiant",
            type: "text",
            required: true
        }
    ]
};

const SOUS_CATEGORIES_CONFIG = {
    "PUBG Mobile": {
        description: "Recharges UC, Royale Pass et packs rapides pour PUBG Mobile.",
        image: "image/pubg.jpg"
    },
    "Call of Duty Mobile": {
        description: "Crédits COD Points et offres disponibles pour Call of Duty Mobile.",
        image: "image/codm.jpg"
    },
    
    "Netflix": {
        description: "Abonnements Netflix",
        image: "image/netflix.jpeg"
    },
    "Prime video": {
        description: "Abonnements Prime video",
        image: "image/prime-video.jpeg"
    },
    "IPTV": {
        description: "Abonnements IPTV",
        image: "image/iptv.jpeg"
    },
    "Spotify": {
        description: "Abonnements Spotify",
        image: "image/spotify.jpeg"
    },
    "Apple Music": {
        description: "Abonnements Apple music",
        image: "image/app-music.jpeg"
    },
    "Free Fire": {
        description: "Achète tes diamonds free fire en moins de 5 minutes ",
        image: "image/free-fire.png"
    },
     "Play station network": {
        description: "Achète tes Cartes cadeaux play station network en moins de 5 minutes ",
        image: "image/Play-station.webp"
    },
     "Roblox": {
        description: "Achète tes Cartes cadeaux roblox en moins de 5 minutes ",
        image: "image/Roblox.png"
    }
};

// Les produits et les prix sont dans js/produits.json : c'est la SOURCE UNIQUE.
// Le serveur de paiement lit ce même fichier pour recalculer le montant : il ne peut donc plus y avoir
// de différence entre le prix affiché et le prix débité.
let PRODUITS = [];
const PRODUITS_PRET = fetch("js/produits.json", { cache: "no-cache" })
    .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(data => { PRODUITS = Array.isArray(data) ? data : []; })
    .catch(err => { console.error("Catalogue indisponible", err); PRODUITS = []; });
