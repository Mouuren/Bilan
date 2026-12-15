/* Page « Ce mois » : le bilan du mois à remplir (du dernier jour du mois au 7 du suivant),
   sinon le compte à rebours jusqu'au prochain. Enregistrement automatique, hors ligne compris.
   « Sceller le mois » demande une connexion : la base refuse ensuite de le modifier ou de le relire avant le récap. */
import {
  charger, aujourdhui, ecart, moisOuvert, prochainMois, enveloppesAnnee, rangeeEnveloppes, etatMois, dernierJour, limite,
  nomMois, deMois, maj, jourEtMois, anneeDe, recapOuvert, idPour, valeurRemplie, surpriseParId, ordreTirage, tirer,
  plusTard, autoTaille, brancherAller, decaler, enveloppe,
} from './commun.js';
import { synchroniser, enAttente } from '../../socle/donnees.js';
import { local } from '../../socle/base.js';

let ctxCourant, elCourant, quitterPage = null;

export async function afficher(el, ctx) {
  ctxCourant = ctx; elCourant = el;
  const d = await charger(ctx);
  const m = moisOuvert(d.auj);
  const ouvert = m && m >= d.debut && etatMois(d, m) === 'brouillon';
  if (ouvert) return afficherBilan(el, ctx, d, m);
  afficherAttente(el, ctx, d);
}

/* ================= Hors période : compte à rebours ================= */
function afficherAttente(el, ctx, d, { vientDeSceller = null } = {}) {
  const { icone, echapper } = ctx;
  const p = prochainMois(d);
  const ouverture = dernierJour(p);
  const j = ecart(d.auj, ouverture);
  const premier = !d.mois.length && p === d.debut;
  const titre = el.parentElement.querySelector('.titre-page h1');
  titre.innerHTML = `<small class="sur-titre">Ce mois</small>${premier ? 'Bientôt ton premier bilan' : `Prochain bilan : ${nomMois(p)}`}`;
  ctx.entete.innerHTML = '';

  // Le récap d'une année passée est prêt et pas encore ouvert
  const anneeRecap = anneeDe(d.auj) - 1;
  const recapPret = d.mois.some(x => x.mois.startsWith(anneeRecap + '-')) && recapOuvert(d, anneeRecap) && !(d.params.recapsVus ?? []).includes(anneeRecap);

  const derniere = vientDeSceller ?? [...d.mois].reverse().find(x => x.etat === 'scelle' && x.scelle_le && ecart(x.scelle_le.slice(0, 10), d.auj) <= 7)?.mois;
  el.innerHTML = `
    ${recapPret ? `
    <section class="carte recap-pret cliquable" data-aller="annee">
      ${icone('sparkles')}
      <div><strong>Ton année ${anneeRecap} t'attend</strong><p class="doux">Tes enveloppes sont prêtes à être ouvertes.</p></div>
      ${icone('chevron-right')}
    </section>` : ''}
    ${derniere ? `
    <section class="carte scelle-ok">
      ${enveloppe('scelle')}
      <div><strong>${maj(nomMois(derniere))} est scellé</strong>
        <p class="doux">Tu le retrouveras au récap de fin d'année, ${derniere.endsWith('-12') ? 'dès maintenant' : `le 8 janvier ${anneeDe(derniere) + 1}`}.</p></div>
    </section>` : ''}
    <section class="heros degrade">
      <div class="h-haut"><span>${maj(nomMois(p))} ${p.slice(0, 4)}</span><span>${icone('lock', 'petite')} Ouvert jusqu'au 7 ${nomMois(decaler(p, 1))}</span></div>
      <div class="h-gros">${j <= 0 ? 'Aujourd\'hui' : 'J-' + j}</div>
      <div>${premier ? 'Ton tout premier bilan s\'ouvre' : 'Ton bilan ' + deMois(p) + ' s\'ouvre'} le ${jourEtMois(ouverture)}.</div>
    </section>
    <section class="frise-env carte">
      ${rangeeEnveloppes(enveloppesAnnee(d))}
      <div class="compte solo-pc-bloc"><div class="compte-chiffre">${j <= 0 ? 'Auj.' : 'J-' + j}</div><span>avant le bilan ${deMois(p)}</span></div>
    </section>
    <section class="carte explication">
      <h2 class="titre-carte">${icone('mail')} Comment ça marche</h2>
      <ul class="etapes">
        <li><b>1</b><span>Le dernier jour du mois, ton bilan s'ouvre : ${d.questions.filter(q => !q.masquee).length} questions fixes et 2 questions surprises.</span></li>
        <li><b>2</b><span>Tu as jusqu'au 7 du mois suivant. Tout s'enregistre tout seul, même sans réseau.</span></li>
        <li><b>3</b><span>Tu le scelles (ou il se scelle tout seul le 7 au soir). Impossible de le relire avant la fin de l'année.</span></li>
        <li><b>4</b><span>Le récap s'ouvre dès que décembre est scellé, au plus tard le 8 janvier.</span></li>
      </ul>
      <button class="btn secondaire" data-aller="reglages">${icone('sliders-horizontal', 'petite')} Voir mes questions</button>
    </section>`;
  brancherAller(el, ctx);
}

/* ================= Le bilan du mois ================= */
function afficherBilan(el, ctx, d, m) {
  const { icone, echapper } = ctx;
  const uid = ctx.utilisateur.id;
  const tableMois = ctx.donnees('mois'), tableRep = ctx.donnees('reponses');
  let ligneMois = d.parMois.get(m);

  // Premier passage : on crée le mois avec ses 2 questions surprises (même tirage sur tous les appareils)
  if (!ligneMois) {
    ligneMois = { id: idPour(uid, 'm:' + m), mois: m, etat: 'brouillon', tirees: tirer(d, uid, m), echanges: [false, false] };
    tableMois.ajouter(ligneMois).catch(e => ctx.toast('Erreur : ' + e.message, { type: 'ko' }));
    d.mois.push(ligneMois); d.parMois.set(m, ligneMois);
  }

  const valeurs = new Map(d.reponses.filter(r => r.mois === m).map(r => [r.question_id, r.valeur]));
  const fixes = d.questions.filter(q => !q.masquee || valeurRemplie(valeurs.get(q.id)));
  const notes = fixes.filter(q => q.type === 'note');
  const autres = fixes.filter(q => q.type !== 'note');
  const total = () => fixes.length + (ligneMois.tirees?.length ?? 0);
  const remplies = () => [...valeurs.values()].filter(valeurRemplie).length;

  const titre = el.parentElement.querySelector('.titre-page h1');
  titre.innerHTML = `<small class="sur-titre">Ce mois</small>Bilan ${deMois(m)}`;
  document.title = `Bilan ${deMois(m)} · ${ctx.config.appli.nom}`;
  ctx.entete.innerHTML = `<span class="statut" id="statut" aria-live="polite">${icone('check', 'petite')} Enregistré</span>`;

  const lim = limite(m);
  const reste = ecart(d.auj, lim);
  const compte = reste <= 0 ? 'Dernier jour' : 'J-' + reste;

  el.innerHTML = `
    <div class="bilan">
      <section class="heros degrade b-heros solo-mobile-bloc">
        <div class="h-haut"><span>${maj(nomMois(m))} ${m.slice(0, 4)}</span><span id="compteur"></span></div>
        <div class="h-gros">${compte}</div>
        <div>${reste <= 0 ? 'Ce soir, il sera scellé tel quel.' : `avant le scellé automatique, le ${jourEtMois(lim)}`}</div>
        <div class="h-barre"><i id="barre"></i></div>
      </section>
      <section class="frise-env carte b-env">
        ${rangeeEnveloppes(enveloppesAnnee(d))}
        <div class="compte solo-pc-bloc"><div class="compte-chiffre">${compte}</div><span>avant le scellé, le ${jourEtMois(lim)}</span><span class="doux" id="compteur-pc"></span></div>
      </section>

      <div class="b-notes">
        <h2 class="titre-section">Les notes</h2>
        <section class="carte notes" id="notes">${notes.map(champNote).join('') || '<p class="doux">Aucune question notée.</p>'}</section>
      </div>
      <div class="b-surprises">
        <h2 class="titre-section">Les questions du mois</h2>
        <div class="surprises" id="surprises"></div>
      </div>
      <div class="b-textes">
        <h2 class="titre-section">En quelques mots</h2>
        <section class="carte" id="textes">${autres.map(champ).join('') || '<p class="doux">Aucune autre question.</p>'}</section>
      </div>
      <div class="b-sceller">
        <button class="btn grand degrade-btn" id="sceller">${icone('lock', 'petite')} Sceller le mois ${deMois(m)}</button>
        <p class="doux centre petit">Une fois scellé, tu le retrouveras au récap de fin d'année.</p>
      </div>
    </div>`;

  function champNote(q) {
    const v = valeurs.get(q.id);
    const a = valeurRemplie(v);
    return `
      <div class="note ${a ? '' : 'vide'}" data-q="${q.id}">
        <label class="note-q" for="n-${q.id}">${icone(q.icone || 'star')}<span>${echapper(q.texte)}</span></label>
        <output class="note-v" for="n-${q.id}">${a ? v : '–'}<small>/10</small></output>
        <input type="range" class="curseur" id="n-${q.id}" min="0" max="10" step="1" value="${a ? v : 5}" style="--p:${(a ? v : 5) * 10}%" aria-label="${echapper(q.texte)}, note sur 10">
      </div>`;
  }
  function champ(q) {
    const v = valeurs.get(q.id);
    const id = 'c-' + q.id;
    const lib = `<label class="champ-q" for="${id}">${q.icone ? icone(q.icone, 'petite') : ''}<span>${echapper(q.texte)}</span></label>`;
    if (q.type === 'texte') return `<div class="champ-bilan" data-q="${q.id}">${lib}<textarea id="${id}" rows="2" placeholder="Écris ici…">${echapper(v ?? '')}</textarea></div>`;
    if (q.type === 'court') return `<div class="champ-bilan" data-q="${q.id}">${lib}<input type="text" id="${id}" maxlength="40" placeholder="Un mot" value="${echapper(v ?? '')}"></div>`;
    if (q.type === 'chiffre') return `<div class="champ-bilan" data-q="${q.id}">${lib}<input type="number" inputmode="decimal" id="${id}" value="${v ?? ''}" placeholder="0"></div>`;
    if (q.type === 'ouinon') return `<div class="champ-bilan" data-q="${q.id}"><span class="champ-q">${q.icone ? icone(q.icone, 'petite') : ''}<span>${echapper(q.texte)}</span></span>
      <div class="segments" role="group">${[['oui', 'Oui', true], ['non', 'Non', false]].map(([k, l, b]) => `<button type="button" data-ouinon="${k}" aria-pressed="${v === b}">${l}</button>`).join('')}</div></div>`;
    if (q.type === 'choix') return `<div class="champ-bilan" data-q="${q.id}"><span class="champ-q">${q.icone ? icone(q.icone, 'petite') : ''}<span>${echapper(q.texte)}</span></span>
      <div class="tags">${(q.options ?? []).map(o => `<button type="button" class="tag" data-choix="${echapper(o)}" aria-pressed="${v === o}">${echapper(o)}</button>`).join('')}</div></div>`;
    return '';
  }

  /* ----- Questions surprises ----- */
  const zoneSurprises = el.querySelector('#surprises');
  function questionSurprise(i) {
    const id = ligneMois.tirees[i];
    const q = surpriseParId(d, id) ?? d.reponses.find(r => r.mois === m && r.question_id === id)?.question ?? { texte: 'Question supprimée', theme: '' };
    return { id, texte: q.texte, theme: q.theme ?? '' };
  }
  function dessinerSurprises() {
    zoneSurprises.innerHTML = (ligneMois.tirees ?? []).map((_, i) => {
      const q = questionSurprise(i);
      const v = valeurs.get(q.id);
      return `
      <section class="surprise" data-slot="${i}" data-q="${q.id}">
        <div>
          <div class="s-etiq">${icone('star', 'petite')} Question du mois · ${i + 1}${q.theme ? ` <span>${echapper(q.theme)}</span>` : ''}</div>
          <h3>${echapper(q.texte)}</h3>
          <textarea id="s-${i}" rows="2" placeholder="Écris ici…" aria-label="${echapper(q.texte)}">${echapper(v ?? '')}</textarea>
          ${ligneMois.echanges?.[i] ? '<p class="s-autre doux">Question déjà échangée ce mois-ci</p>'
            : `<button type="button" class="btn discret s-autre" data-autre="${i}">${icone('refresh-cw', 'petite')} Autre question</button>`}
        </div>
      </section>`;
    }).join('');
    zoneSurprises.querySelectorAll('textarea').forEach(autoTaille);
  }
  dessinerSurprises();
  el.querySelectorAll('#textes textarea').forEach(autoTaille);

  /* ----- Enregistrement ----- */
  const statut = el.parentElement.querySelector('#statut') ?? ctx.entete.querySelector('#statut');
  const montrerStatut = (texte, ic = 'check') => { if (statut) statut.innerHTML = `${icone(ic, 'petite')} ${texte}`; };
  const minuteries = new Map();
  let actionComptee = false;

  function majProgression() {
    const r = remplies(), t = total();
    const txt = `${r} / ${t} réponses`;
    el.querySelector('#compteur') && (el.querySelector('#compteur').textContent = txt);
    el.querySelector('#compteur-pc') && (el.querySelector('#compteur-pc').textContent = txt);
    el.querySelector('#barre')?.style.setProperty('width', Math.round(r / Math.max(t, 1) * 100) + '%');
  }
  majProgression();

  function snapshot(qid) {
    const fixe = d.questions.find(q => q.id === qid);
    if (fixe) return { texte: fixe.texte, type: fixe.type, icone: fixe.icone, options: fixe.options ?? [], ordre: fixe.ordre, surprise: false };
    const i = ligneMois.tirees.indexOf(qid);
    const s = questionSurprise(i);
    return { texte: s.texte, type: 'texte', theme: s.theme, ordre: 100 + i, surprise: true };
  }
  async function enregistrer(qid) {
    const valeur = valeurs.has(qid) ? valeurs.get(qid) : null;
    try {
      montrerStatut('Enregistrement…', 'clock');
      const r = await tableRep.ajouter({ id: idPour(uid, `r:${m}:${qid}`), mois: m, question_id: qid, question: snapshot(qid), valeur });
      const existante = d.reponses.find(x => x.mois === m && x.question_id === qid);
      if (existante) existante.valeur = valeur; else d.reponses.push(r.ligne);
      montrerStatut(r.horsLigne ? 'Gardé sur l\'appareil' : 'Enregistré', r.horsLigne ? 'cloud-off' : 'check');
      if (!actionComptee) { ctx.usage.action(); actionComptee = true; }
    } catch (e) {
      montrerStatut('Non enregistré', 'circle-alert');
      ctx.toast('Erreur : ' + (e.message ?? e), { type: 'ko' });
    }
  }
  function changer(qid, valeur, attente = 700) {
    valeurs.set(qid, valeurRemplie(valeur) ? valeur : null);
    majProgression();
    if (!minuteries.has(qid)) minuteries.set(qid, plusTard(() => enregistrer(qid), attente));
    minuteries.get(qid)();
  }
  const toutEnvoyer = () => Promise.all([...minuteries.values()].map(f => f.maintenant()));

  el.addEventListener('input', e => {
    const bloc = e.target.closest('[data-q]');
    if (!bloc) return;
    const qid = bloc.dataset.q;
    if (e.target.type === 'range') {
      const v = +e.target.value;
      bloc.classList.remove('vide');
      bloc.querySelector('.note-v').innerHTML = `${v}<small>/10</small>`;
      e.target.style.setProperty('--p', v * 10 + '%');
      return changer(qid, v, 500);
    }
    if (e.target.type === 'number') return changer(qid, e.target.value === '' ? null : +e.target.value);
    if (e.target.matches('textarea, input[type="text"]')) return changer(qid, e.target.value);
  });
  // Un simple toucher sur le curseur (sans glisser) compte aussi comme une note
  el.addEventListener('pointerup', e => {
    if (e.target.type !== 'range') return;
    const bloc = e.target.closest('[data-q]');
    if (bloc.classList.contains('vide')) e.target.dispatchEvent(new Event('input', { bubbles: true }));
  });
  el.addEventListener('click', async e => {
    const bloc = e.target.closest('[data-q]');
    const on = e.target.closest('[data-ouinon]'), ch = e.target.closest('[data-choix]'), autre = e.target.closest('[data-autre]');
    if (on) {
      const b = on.dataset.ouinon === 'oui';
      const v = valeurs.get(bloc.dataset.q) === b ? null : b;
      bloc.querySelectorAll('[data-ouinon]').forEach(x => x.setAttribute('aria-pressed', v !== null && (x.dataset.ouinon === 'oui') === v));
      return changer(bloc.dataset.q, v, 0);
    }
    if (ch) {
      const v = valeurs.get(bloc.dataset.q) === ch.dataset.choix ? null : ch.dataset.choix;
      bloc.querySelectorAll('[data-choix]').forEach(x => x.setAttribute('aria-pressed', x.dataset.choix === v));
      return changer(bloc.dataset.q, v, 0);
    }
    if (autre) return echanger(+autre.dataset.autre);
    if (e.target.closest('#sceller')) return demanderScellement();
  });

  /* ----- « Autre question » : une seule fois par question et par mois ----- */
  async function echanger(i) {
    const ancienne = ligneMois.tirees[i];
    const garder = ligneMois.tirees.filter((_, k) => k !== i);
    const theme = questionSurprise(i).theme;
    const ordre = ordreTirage(d, uid, m + ':autre' + i, [...ligneMois.tirees]);
    const nouvelle = (ordre.find(q => q.theme !== theme && !garder.includes(q.id)) ?? ordre[0])?.id;
    if (!nouvelle) return;
    const tirees = ligneMois.tirees.map((x, k) => k === i ? nouvelle : x);
    const echanges = [0, 1].map(k => k === i ? true : !!ligneMois.echanges?.[k]);
    try {
      await tableMois.modifier(ligneMois.id, { tirees, echanges });
      Object.assign(ligneMois, { tirees, echanges });
      if (valeurs.has(ancienne)) {
        valeurs.delete(ancienne);
        minuteries.get(ancienne)?.maintenant();
        await tableRep.supprimer(idPour(uid, `r:${m}:${ancienne}`)).catch(() => {});
      }
      dessinerSurprises();
      majProgression();
      ctx.toast('Nouvelle question tirée');
    } catch (err) { ctx.toast('Erreur : ' + err.message, { type: 'ko' }); }
  }

  /* ----- Sceller ----- */
  function demanderScellement() {
    document.getElementById('fenetre-sceller')?.remove();
    const vides = total() - remplies();
    document.body.insertAdjacentHTML('beforeend', `
      <dialog class="fenetre" id="fenetre-sceller" aria-labelledby="fs-titre">
        <header><h3 id="fs-titre">Sceller le mois ${deMois(m)} ?</h3><button class="btn discret icone-seule" data-fermer aria-label="Fermer">${icone('x')}</button></header>
        <div class="fs-env">${enveloppe('scelle')}</div>
        <p>Tu ne pourras plus le lire ni le modifier avant le récap de fin d'année.${vides > 0 ? ` <strong>${vides} question${vides > 1 ? 's restent' : ' reste'} sans réponse.</strong>` : ''}</p>
        <div class="rangee-boutons fin">
          <button class="btn discret" data-fermer>Pas encore</button>
          <button class="btn degrade-btn" id="fs-ok">${icone('lock', 'petite')} Sceller</button>
        </div>
      </dialog>`);
    const f = document.getElementById('fenetre-sceller');
    f.addEventListener('close', () => f.remove());
    f.querySelector('#fs-ok').addEventListener('click', async ev => {
      ev.currentTarget.disabled = true;
      const ok = await sceller();
      window.ds.fenetre.fermer(f);
      if (ok) animerScellement();
    });
    window.ds.fenetre.ouvrir(f);
  }

  async function sceller() {
    if (!navigator.onLine) { ctx.toast('Il faut une connexion pour sceller le mois. Tes réponses sont gardées.', { type: 'ko' }); return false; }
    try {
      await toutEnvoyer();
      await synchroniser();
      if (enAttente()) throw new Error('des réponses n\'ont pas encore pu partir');
      const { data, error } = await ctx.sb.rpc('bilan_sceller', { p_mois: m });
      if (error) throw error;
      if (data && data !== 'scelle') throw new Error('le mois n\'a pas pu être scellé (' + data + ')');
      // On oublie aussi la copie locale de ses réponses : plus rien de lisible sur l'appareil
      local.ecrire('cache:reponses', local.lire('cache:reponses', []).filter(r => r.mois !== m));
      local.ecrire('cache:mois', local.lire('cache:mois', []).map(x => x.mois === m ? { ...x, etat: 'scelle', scelle_le: new Date().toISOString() } : x));
      ligneMois.etat = 'scelle'; ligneMois.scelle_le = new Date().toISOString();
      d.reponses = d.reponses.filter(r => r.mois !== m);
      ctx.usage.action();
      return true;
    } catch (e) {
      ctx.toast('Scellé impossible : ' + (e.message ?? e), { type: 'ko' });
      return false;
    }
  }

  function animerScellement() {
    const voile = document.createElement('div');
    voile.className = 'voile-scelle';
    voile.innerHTML = `<div class="vs-env">${enveloppe('scelle')}</div><strong>${maj(nomMois(m))} est scellé</strong><span>Rendez-vous ${m.endsWith('-12') ? 'au récap' : 'en janvier ' + (anneeDe(m) + 1)}</span>`;
    document.body.appendChild(voile);
    setTimeout(() => { voile.classList.add('part'); afficherAttente(el, ctx, d, { vientDeSceller: m }); }, 1600);
    setTimeout(() => voile.remove(), 2100);
  }

  // En quittant la page ou l'appli : on envoie tout de suite ce qui attendait
  quitterPage = () => { toutEnvoyer(); };
  document.addEventListener('visibilitychange', quitterSiCache);
}

function quitterSiCache() { if (document.hidden) quitterPage?.(); }

export function quitter() {
  quitterPage?.();
  document.removeEventListener('visibilitychange', quitterSiCache);
  quitterPage = null;
  document.querySelector('.voile-scelle')?.remove();
}

export function rafraichir() {
  if (!elCourant?.isConnected) return;
  // Pas de nouvel affichage pendant la saisie (le clavier se fermerait)
  if (elCourant.contains(document.activeElement) && document.activeElement.matches('textarea, input')) return;
  quitter();
  afficher(elCourant, ctxCourant);
}
