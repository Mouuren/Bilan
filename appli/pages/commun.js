/* commun.js : outils partagés par les pages du Bilan (dates, mois ouvert, chargement, questions de départ,
   tirage des questions surprises, enveloppes). Ce n'est pas une page.
   Les règles de calendrier sont les mêmes que dans appli/schema.sql, qui fait foi côté serveur. */
import { BANQUE } from './banque-questions.js';

/* ---------------- Dates (AAAA-MM-JJ et AAAA-MM, heure locale) ---------------- */
export const versDate = j => { const [a, m, d] = j.split('-').map(Number); return new Date(a, m - 1, d || 1, 12); };
export const versJour = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const aujourdhui = () => versJour(new Date());
export const ecart = (a, b) => Math.round((versDate(b) - versDate(a)) / 86400000);   // b - a en jours
export const moisDe = j => j.slice(0, 7);
export const anneeDe = m => +m.slice(0, 4);
export const decaler = (m, n) => { const d = versDate(m + '-01'); d.setMonth(d.getMonth() + n); return versJour(d).slice(0, 7); };
export const dernierJour = m => { const d = versDate(decaler(m, 1) + '-01'); d.setDate(0); return versJour(d); };
/** Dernier jour pour remplir le bilan d'un mois : le 7 du mois suivant */
export const limite = m => decaler(m, 1) + '-07';
/** Le mois ouvert ce jour-là (du dernier jour du mois au 7 du suivant), sinon null */
export function moisOuvert(j = aujourdhui()) {
  if (j === dernierJour(moisDe(j))) return moisDe(j);
  if (+j.slice(8) <= 7) return decaler(moisDe(j), -1);
  return null;
}

export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const MOIS_COURT = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
export const nomMois = m => MOIS[+m.slice(5, 7) - 1];
export const moisCourt = m => MOIS_COURT[+m.slice(5, 7) - 1];
export const maj = s => s.charAt(0).toUpperCase() + s.slice(1);
/** « de janvier », « d'avril », « d'août », « d'octobre » */
export const deMois = m => (/^[aeiouo]/.test(nomMois(m)) ? 'd\'' : 'de ') + nomMois(m);
/** « 31 janvier », « 1er février » */
export const jourEtMois = j => { const d = +j.slice(8); return (d === 1 ? '1er' : d) + ' ' + MOIS[+j.slice(5, 7) - 1]; };
export const nombre = (n, dec = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: dec });

/* ---------------- Identifiants stables ----------------
   Un mois, une réponse et les questions de départ ont un id fixe calculé à partir du compte :
   créés hors ligne sur le téléphone ET sur le PC, ils ne font jamais de doublon. */
function hachage(texte) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < texte.length; i++) {
    const c = texte.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 + c, 2654435761) >>> 0;
  }
  return [h1, h2];
}
export function idPour(userId, cle) {
  const [a, b] = hachage(cle);
  return userId.slice(0, 24) + (a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')).slice(0, 12);
}

/* ---------------- Questions fixes de départ ---------------- */
export const TYPES = {
  note: 'Note sur 10', texte: 'Texte', court: 'Un mot', ouinon: 'Oui ou non', chiffre: 'Chiffre', choix: 'Choix dans une liste',
};
export const QUESTIONS_DEPART = [
  ['humeur', 'Humeur', 'note', 'heart'],
  ['energie', 'Énergie', 'note', 'zap'],
  ['sommeil', 'Sommeil', 'note', 'moon'],
  ['sport', 'Sport', 'note', 'activity'],
  ['argent', 'Argent', 'note', 'wallet'],
  ['relations', 'Relations', 'note', 'users'],
  ['meilleur', 'Le meilleur moment du mois', 'texte', 'star'],
  ['difficile', 'Ce qui a été difficile', 'texte', 'triangle-alert'],
  ['fierte', 'Une fierté', 'texte', 'trophy'],
  ['mot', 'Un mot pour résumer le mois', 'court', 'sparkles'],
  ['objectif', 'Mon objectif pour le mois prochain', 'texte', 'target'],
];

async function assurerQuestionsDepart(ctx, d) {
  if (d.params.questionsCreees || d.questions.length) return;
  const uid = ctx.utilisateur.id;
  const table = ctx.donnees('questions');
  for (const [i, [cle, texte, type, icone]] of QUESTIONS_DEPART.entries()) {
    const { ligne } = await table.ajouter({ id: idPour(uid, 'q:' + cle), ordre: i, texte, type, icone, options: [], masquee: false });
    d.questions.push(ligne);
  }
  d.params = { ...d.params, questionsCreees: true };
  await ctx.parametres.ecrire(d.params);
}

/* ---------------- Chargement ---------------- */
export const DEBUT_DEFAUT = '2027-01';

export async function charger(ctx, { reponses = true } = {}) {
  const [mois, questions, banque, params, rep] = await Promise.all([
    ctx.donnees('mois').lister({ ordre: 'mois' }),
    ctx.donnees('questions').lister({ ordre: 'ordre' }),
    ctx.donnees('banque').lister({ ordre: 'cree_le' }),
    ctx.parametres.lire(),
    reponses ? ctx.donnees('reponses').lister({ ordre: 'mois' }) : [],
  ]);
  const d = {
    mois, questions, banque, params, reponses: rep,
    parMois: new Map(mois.map(m => [m.mois, m])),
    debut: params.debut || DEBUT_DEFAUT,
    auj: aujourdhui(),
  };
  await assurerQuestionsDepart(ctx, d);
  d.questions.sort((a, b) => a.ordre - b.ordre);
  return d;
}

/** État d'un mois : 'scelle', 'saute' (aucun bilan dans le délai), 'brouillon' (ouvert), 'avenir' */
export function etatMois(d, m) {
  const ligne = d.parMois.get(m);
  if (ligne && ligne.etat !== 'brouillon') return ligne.etat;
  if (limite(m) < d.auj) return ligne ? 'scelle' : 'saute';   // le serveur le scelle la nuit suivante
  if (m === moisOuvert(d.auj)) return 'brouillon';
  return 'avenir';
}

/** Le prochain mois à remplir : le premier non scellé dont le délai n'est pas passé */
export function prochainMois(d) {
  let m = decaler(moisDe(d.auj), -1);
  if (m < d.debut) m = d.debut;
  for (let i = 0; i < 40; i++, m = decaler(m, 1)) {
    const e = etatMois(d, m);
    if (e === 'brouillon' || e === 'avenir') return m;
  }
  return m;
}

/** Les enveloppes à montrer : les mois passés de l'année en cours, puis celle à venir (ou ouverte) */
export function enveloppesAnnee(d) {
  const p = prochainMois(d);
  const annee = anneeDe(p);
  let m = d.debut > `${annee}-01` ? d.debut : `${annee}-01`;
  const liste = [];
  for (; m <= p && anneeDe(m) === annee; m = decaler(m, 1)) liste.push({ mois: m, etat: etatMois(d, m) });
  return liste;
}

/** Le récap d'une année est ouvert le 8 janvier suivant, ou dès que décembre est scellé */
export function recapOuvert(d, annee) {
  if (d.auj >= `${annee + 1}-01-08`) return true;
  const dec = d.parMois.get(`${annee}-12`);
  return !!dec && dec.etat !== 'brouillon';
}

export const valeurRemplie = v => v !== null && v !== undefined && !(typeof v === 'string' && !v.trim());

/* ---------------- Questions surprises ---------------- */
/** Toutes les questions surprises : les 60 de départ + les miennes */
export function toutesSurprises(d) {
  return [...BANQUE, ...d.banque.map(q => ({ id: q.id, theme: q.theme || 'À moi', texte: q.texte, perso: true }))];
}
export const surpriseParId = (d, id) => toutesSurprises(d).find(q => q.id === id);

/** Les id déjà tirés dans l'année (pour ne pas revenir), sauf pour le mois donné */
function dejaTirees(d, m) {
  const annee = m.slice(0, 4);
  return new Set(d.mois.filter(x => x.mois.startsWith(annee) && x.mois !== m).flatMap(x => x.tirees ?? []));
}

/** Petit générateur pseudo-aléatoire à graine : même compte + même mois = même tirage sur tous les appareils */
function aleatoire(graine) {
  let a = hachage(graine)[0];
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Ordre de tirage du mois : questions disponibles mélangées, de deux thèmes différents si possible */
export function ordreTirage(d, uid, m, exclure = []) {
  const deja = dejaTirees(d, m);
  let dispo = toutesSurprises(d).filter(q => !deja.has(q.id) && !exclure.includes(q.id));
  if (dispo.length < 2) dispo = toutesSurprises(d).filter(q => !exclure.includes(q.id));   // banque épuisée : on recommence
  const r = aleatoire(uid + ':' + m);
  const melange = dispo.map(q => [r(), q]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  // Mes questions passent un peu devant : une chance sur deux qu'au moins une sorte si j'en ai écrit
  const persos = melange.filter(q => q.perso);
  if (persos.length && r() < .5) return [persos[0], ...melange.filter(q => q !== persos[0])];
  return melange;
}
export function tirer(d, uid, m) {
  const ordre = ordreTirage(d, uid, m);
  const premiere = ordre[0];
  const seconde = ordre.find(q => q.theme !== premiere?.theme) ?? ordre[1];
  return [premiere, seconde].filter(Boolean).map(q => q.id);
}

/* ---------------- Dessins ---------------- */
let n = 0;
/** Une enveloppe : 'scelle' (cachet), 'brouillon' (ouverte, lettre qui dépasse), 'avenir' (pointillés), 'saute' */
export function enveloppe(etat) {
  const k = 'e' + (++n);
  if (etat === 'scelle') return `<svg class="env-svg" viewBox="0 0 80 56" aria-hidden="true"><defs><linearGradient id="${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--d1)"/><stop offset="1" stop-color="var(--d3)"/></linearGradient></defs>
    <rect x="1" y="1" width="78" height="54" rx="10" fill="var(--carte)" stroke="var(--bord)" stroke-width="1.5"/>
    <path d="M4 6 L40 32 L76 6" fill="none" stroke="var(--bord)" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="40" cy="32" r="9" fill="url(#${k})"/><circle cx="40" cy="32" r="4" fill="#fff" opacity=".55"/></svg>`;
  if (etat === 'brouillon') return `<svg class="env-svg" viewBox="0 0 80 56" aria-hidden="true"><defs><linearGradient id="${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--d1)"/><stop offset=".5" stop-color="var(--d2)"/><stop offset="1" stop-color="var(--d3)"/></linearGradient></defs>
    <rect x="1" y="12" width="78" height="43" rx="10" fill="url(#${k})"/>
    <rect x="14" y="3" width="52" height="36" rx="5" fill="#fff" transform="rotate(-4 40 20)"/>
    <rect x="22" y="12" width="30" height="4" rx="2" fill="var(--d2)" opacity=".8"/><rect x="22" y="20" width="20" height="4" rx="2" fill="var(--d2)" opacity=".4"/>
    <path d="M1 26 L40 46 L79 26 V45 a10 10 0 0 1 -10 10 H11 a10 10 0 0 1 -10 -10 Z" fill="url(#${k})"/></svg>`;
  if (etat === 'saute') return `<svg class="env-svg" viewBox="0 0 80 56" aria-hidden="true"><rect x="1" y="1" width="78" height="54" rx="10" fill="var(--carte-2)"/><path d="M28 28 h24" stroke="var(--doux)" stroke-width="3" stroke-linecap="round" opacity=".5"/></svg>`;
  return `<svg class="env-svg" viewBox="0 0 80 56" aria-hidden="true"><rect x="2" y="2" width="76" height="52" rx="10" fill="none" stroke="var(--bord)" stroke-width="2" stroke-dasharray="5 5"/><path d="M8 9 L40 30 L72 9" fill="none" stroke="var(--bord)" stroke-width="2" stroke-dasharray="4 4"/></svg>`;
}
const LIB_ETAT = { scelle: 'scellé', saute: 'sauté', brouillon: 'ouvert', avenir: 'à venir' };
export const rangeeEnveloppes = liste => `<div class="env-rang">${liste.map(e => `
  <div class="env ${e.etat}" title="${maj(nomMois(e.mois))} : ${LIB_ETAT[e.etat]}">${enveloppe(e.etat)}<span>${moisCourt(e.mois)}</span></div>`).join('')}</div>`;

/* Icônes en plus de celles du socle (Lucide, licence ISC) */
const svg = (corps, classe) => `<svg class="icone${classe ? ' ' + classe : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`;
export const ICONES = {
  imprimante: c => svg('<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>', c),
  fichier: c => svg('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8M16 13H8M16 17H8"/>', c),
  enveloppeOuverte: c => svg('<path d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6Z"/><path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10"/>', c),
};

/** Liens [data-aller] → page */
export function brancherAller(el, ctx) {
  el.querySelectorAll('[data-aller]').forEach(b => b.addEventListener('click', () => ctx.aller(b.dataset.aller)));
}

/** Petite minuterie : appelle f après « ms » sans nouvel appel */
export function plusTard(f, ms = 700) {
  let m, attente = false;
  const g = (...a) => { attente = true; clearTimeout(m); m = setTimeout(() => { attente = false; f(...a); }, ms); g.args = a; };
  g.maintenant = () => { clearTimeout(m); if (!attente) return; attente = false; return f(...(g.args ?? [])); };
  return g;
}

export function autoTaille(t) {
  const f = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
  t.addEventListener('input', f);
  requestAnimationFrame(f);
}
