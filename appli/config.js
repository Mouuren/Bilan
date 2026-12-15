/* ============================================================
   config.js : configuration du Bilan de vie mensuel.
   Il est dans appli/, donc une mise à jour du socle ne le touche jamais.
   Après un changement de nom, de couleur ou de logo : ouvrir outils/preparer.html
   pour refaire le manifest et les icônes.
   ============================================================ */
const CONFIG = {

  // ---------- L'appli ----------
  appli: {
    id: 'bilan',                // préfixe des tables (bilan_mois…), du stockage et du cache. Ne plus le changer.
    nom: 'Bilan de vie',
    nomCourt: 'Bilan',
    description: 'Un bilan à la fin de chaque mois, scellé jusqu\'au récap de fin d\'année.',
    version: '1.0.0',           // à monter à chaque livraison : renouvelle le cache et affiche le Quoi de neuf
  },

  // ---------- Identité : piste émeraude, titres Unbounded, logo « anneau des 12 mois » ----------
  identite: {
    dominante: '#00a676',
    texteSurDominante: '#ffffff',
    secondaire: '#2ef0a6',
    teinte: 3,
    policeTitre: { nom: 'Unbounded', fichier: 'appli/polices/unbounded-700.woff2', graisse: 700 },
    policeTexte: null,          // Inter
    arrondi: 'doux',
    theme: 'auto',
    onglets: 'icones',
    fondIcone: '#00c483',
  },

  // ---------- Supabase (projet commun à toutes les applis, mêmes valeurs qu'Allure) ----------
  supabase: {
    url: 'https://ioqsilclgezhabnxehkv.supabase.co',
    cle: 'sb_publishable_FhOxLNq9Xd1PnvTRbB3qGA_RXOK39Ip',
    vapid: 'BFz4YtOSvcJEEgqOuLftmGStWAFB7Mu3FZrqro4wlCwYLz4oEpjX5rBvvWUjAqdLF01yOEbkBoaFrdXNB20iFVw',
  },

  // ---------- Pages ----------
  pages: [
    { id: 'mois', titre: 'Ce mois', icone: 'calendar', fichier: 'ce-mois.js' },
    { id: 'annee', titre: 'Année', icone: 'mail', fichier: 'annee.js' },
  ],

  // En haut de Réglages : premier mois, questions fixes, mes questions surprises
  blocReglages: 'reglages-bilan.js',

  // ---------- Modules ----------
  modules: {
    horsLigne: true,
    push: true,
    quoiDeNeuf: true,
    export: true,
    stats: true,
  },

  // ---------- Données ----------
  tables: ['mois', 'reponses', 'questions', 'banque', 'parametres'],
  // Modules partagés par les pages (pas des pages eux-mêmes), gardés pour le hors ligne
  fichiersHorsLigne: ['appli/pages/commun.js', 'appli/pages/banque-questions.js', 'appli/pages/recap.js', 'appli/pages/export-annee.js'],

  // ---------- Rappels ----------
  // Les dates exactes (dernier jour du mois, le 3, le 6, le 8 janvier) et le nom du mois dans le titre
  // sont calculés par la base (appli/schema.sql) : ici, seulement l'heure et le texte.
  rappels: [
    { id: 'ouverture', titre: 'Ton bilan du mois est ouvert', texte: 'Le dernier jour du mois : dix minutes pour faire le point.', heure: '20:00', page: 'mois' },
    { id: 'relance-3', titre: 'Plus que 4 jours pour ton bilan', texte: 'Le 3, seulement si le bilan n\'est pas encore scellé.', heure: '20:00', page: 'mois' },
    { id: 'relance-6', titre: 'Dernier jour demain pour ton bilan', texte: 'Le 6, seulement si le bilan n\'est pas encore scellé.', heure: '20:00', page: 'mois' },
    { id: 'recap', titre: 'Ton année t\'attend', texte: 'Le jour où le récap de l\'année s\'ouvre.', heure: '10:00', page: 'annee' },
  ],
};

self.CONFIG = CONFIG;   // lu aussi par le service worker
