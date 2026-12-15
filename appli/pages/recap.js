/* recap.js : le récap d'une année (ce n'est pas une page).
   - annee(d, a) rassemble les 12 mois et leurs réponses ;
   - ceremonie(ctx, A, fin) ouvre les enveloppes une par une, en plein écran ;
   - vueEnsemble(ctx, A) : courbes des notes, meilleur et pire mois, mots du mois, réponses côte à côte. */
import { nomMois, moisCourt, maj, valeurRemplie, enveloppe, nombre, MOIS_COURT } from './commun.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const valTexte = v => v === true ? 'Oui' : v === false ? 'Non' : String(v);

/** Les données d'une année : mois (12, dans l'ordre), questions fixes vues dans l'année, mot du mois */
export function annee(d, a) {
  const mois = [];
  for (let k = 1; k <= 12; k++) {
    const m = `${a}-${String(k).padStart(2, '0')}`;
    const ligne = d.parMois.get(m);
    const rep = d.reponses.filter(r => r.mois === m && valeurRemplie(r.valeur));
    const avant = m < d.debut;
    mois.push({
      mois: m, ligne, avant,
      etat: avant ? 'avant' : ligne?.etat === 'saute' || !ligne ? 'saute' : rep.length ? 'scelle' : 'saute',
      reponses: new Map(rep.map(r => [r.question_id, r])),
      surprises: rep.filter(r => r.question?.surprise).sort((x, y) => (x.question.ordre ?? 0) - (y.question.ordre ?? 0)),
    });
  }
  // Questions fixes : celles des réponses (texte du dernier mois où elles apparaissent), dans l'ordre actuel
  const vues = new Map();
  for (const mo of mois) for (const r of mo.reponses.values()) if (!r.question?.surprise) vues.set(r.question_id, { id: r.question_id, ...r.question });
  const ordre = new Map(d.questions.map(q => [q.id, q.ordre]));
  const questions = [...vues.values()].sort((x, y) => (ordre.get(x.id) ?? x.ordre ?? 99) - (ordre.get(y.id) ?? y.ordre ?? 99));
  const motQ = questions.find(q => q.type === 'court');
  const notesQ = questions.filter(q => q.type === 'note');
  const remplis = mois.filter(x => x.etat === 'scelle');
  // Moyenne des notes de chaque mois, pour le meilleur et le pire
  for (const mo of mois) {
    const v = notesQ.map(q => mo.reponses.get(q.id)?.valeur).filter(x => typeof x === 'number');
    mo.moyenne = v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
    mo.mot = motQ ? mo.reponses.get(motQ.id)?.valeur : null;
  }
  const classes = remplis.filter(x => x.moyenne !== null).sort((x, y) => y.moyenne - x.moyenne);
  return {
    a, mois, questions, notesQ, motQ, remplis,
    meilleur: classes.length >= 2 ? classes[0] : null,
    pire: classes.length >= 2 ? classes.at(-1) : null,
    nbReponses: mois.reduce((s, x) => s + x.reponses.size, 0),
  };
}

/* ================= Un mois, en carte ================= */
export function carteMois(ctx, A, mo) {
  const { icone } = ctx;
  if (mo.etat !== 'scelle') return `<article class="carte-mois sautee"><h2>${maj(nomMois(mo.mois))}</h2><p class="doux">${mo.avant ? 'Avant ton premier bilan.' : 'Mois sauté. Ça arrive, et c\'est très bien comme ça.'}</p></article>`;
  const notes = A.notesQ.map(q => [q, mo.reponses.get(q.id)?.valeur]).filter(([, v]) => typeof v === 'number');
  const autres = A.questions.filter(q => q.type !== 'note' && q !== A.motQ).map(q => [q, mo.reponses.get(q.id)?.valeur]).filter(([, v]) => valeurRemplie(v));
  return `
    <article class="carte-mois">
      <div class="cm-tete"><span class="sur-titre">${mo.mois.slice(0, 4)}</span><h2>${maj(nomMois(mo.mois))}</h2></div>
      ${valeurRemplie(mo.mot) ? `<p class="cm-mot">« ${esc(mo.mot)} »</p>` : ''}
      ${notes.length ? `<div class="cm-notes">${notes.map(([q, v]) => `
        <div class="cm-note"><span>${icone(q.icone || 'star', 'petite')} ${esc(q.texte)}</span><i><b style="width:${v * 10}%"></b></i><strong>${v}</strong></div>`).join('')}</div>` : ''}
      ${autres.map(([q, v]) => `<div class="cm-rep"><h3>${esc(q.texte)}</h3><p>${esc(valTexte(v))}</p></div>`).join('')}
      ${mo.surprises.map(r => `<div class="cm-rep surprise-rep"><h3>${icone('star', 'petite')} ${esc(r.question.texte)}</h3><p>${esc(r.valeur)}</p></div>`).join('')}
    </article>`;
}

/* ================= Cérémonie : les enveloppes une par une ================= */
export function ceremonie(ctx, A, fin) {
  const { icone } = ctx;
  const liste = A.mois.filter(x => !x.avant);
  let i = 0, ouverte = false;
  document.getElementById('ceremonie')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <dialog class="ceremonie" id="ceremonie" aria-label="Ouverture de l'année ${A.a}">
      <button class="btn discret icone-seule cer-fermer" aria-label="Passer">${icone('x')}</button>
      <div class="cer-points" aria-hidden="true">${liste.map(() => '<i></i>').join('')}</div>
      <div class="cer-scene"></div>
      <div class="cer-bas">
        <button class="btn secondaire" id="cer-prec">${icone('chevron-left', 'petite')} Précédent</button>
        <button class="btn degrade-btn" id="cer-suiv">Ouvrir</button>
      </div>
    </dialog>`);
  const dlg = document.getElementById('ceremonie');
  const scene = dlg.querySelector('.cer-scene');
  const terminer = () => { dlg.close(); dlg.remove(); fin?.(); };

  function dessiner() {
    const mo = liste[i];
    dlg.querySelectorAll('.cer-points i').forEach((p, k) => p.className = k < i ? 'fait' : k === i ? 'actif' : '');
    dlg.querySelector('#cer-prec').disabled = i === 0;
    const sautee = mo.etat !== 'scelle';
    if (!ouverte && !sautee) {
      scene.innerHTML = `
        <button class="cer-env" id="cer-env" aria-label="Ouvrir ${nomMois(mo.mois)}">
          ${enveloppe('scelle')}
          <strong>${maj(nomMois(mo.mois))}</strong><span>Touche pour ouvrir</span>
        </button>`;
      dlg.querySelector('#cer-suiv').textContent = 'Ouvrir';
      scene.querySelector('#cer-env').onclick = ouvrir;
    } else {
      scene.innerHTML = `<div class="cer-lettre">${carteMois(ctx, A, mo)}</div>`;
      dlg.querySelector('#cer-suiv').innerHTML = i === liste.length - 1 ? `${icone('sparkles', 'petite')} Voir toute mon année` : `${moisCourt(liste[i + 1].mois)} ${icone('chevron-right', 'petite')}`;
    }
  }
  function ouvrir() {
    const env = scene.querySelector('.cer-env');
    env?.classList.add('ouvre');
    setTimeout(() => { ouverte = true; dessiner(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450);
  }
  dlg.querySelector('#cer-suiv').onclick = () => {
    if (!ouverte && liste[i].etat === 'scelle') return ouvrir();
    if (i === liste.length - 1) return terminer();
    i++; ouverte = false; dessiner();
  };
  dlg.querySelector('#cer-prec').onclick = () => { if (i > 0) { i--; ouverte = true; dessiner(); } };
  dlg.querySelector('.cer-fermer').onclick = terminer;
  dlg.addEventListener('cancel', e => { e.preventDefault(); terminer(); });
  dlg.showModal();
  dessiner();
}

/* ================= Courbe d'une note sur 12 mois ================= */
function courbe(A, q) {
  const L = 300, H = 120, g = 14, d = 10, h = 8, b = 22;
  const x = k => g + k * (L - g - d) / 11;
  const y = v => h + (10 - v) * (H - h - b) / 10;
  const pts = A.mois.map((mo, k) => ({ k, mo, v: mo.reponses.get(q.id)?.valeur })).filter(p => typeof p.v === 'number');
  // Segments continus (un mois sauté coupe la ligne)
  const segs = [];
  for (const p of pts) { const s = segs.at(-1); if (s && s.at(-1).k === p.k - 1) s.push(p); else segs.push([p]); }
  const moy = pts.length ? pts.reduce((s, p) => s + p.v, 0) / pts.length : null;
  const haut = pts.length ? pts.reduce((m, p) => p.v > m.v ? p : m) : null;
  return `
    <figure class="carte courbe">
      <figcaption><strong>${esc(q.texte)}</strong><span class="doux">${moy !== null ? `moyenne ${nombre(moy)} · au plus haut en ${nomMois(haut.mo.mois)} (${haut.v})` : 'pas de note'}</span></figcaption>
      <svg viewBox="0 0 ${L} ${H}" role="img" aria-label="${esc(q.texte)} : ${pts.map(p => `${nomMois(p.mo.mois)} ${p.v}`).join(', ')}">
        ${[0, 5, 10].map(v => `<line x1="${g}" x2="${L - d}" y1="${y(v)}" y2="${y(v)}" class="grille"/><text x="0" y="${y(v) + 4}" class="axe">${v}</text>`).join('')}
        ${MOIS_COURT.map((m, k) => k % 2 === 0 ? `<text x="${x(k)}" y="${H - 4}" class="axe" text-anchor="middle">${m.slice(0, 1)}</text>` : '').join('')}
        ${segs.map(s => s.length > 1 ? `<polyline points="${s.map(p => `${x(p.k)},${y(p.v)}`).join(' ')}" class="ligne"/>` : '').join('')}
        ${pts.map(p => `<g class="point" tabindex="0"><circle cx="${x(p.k)}" cy="${y(p.v)}" r="12" class="zone"/><circle cx="${x(p.k)}" cy="${y(p.v)}" r="4.5" class="marque"/>
          <title>${maj(nomMois(p.mo.mois))} : ${p.v}/10</title></g>`).join('')}
      </svg>
    </figure>`;
}

/* ================= Vue d'ensemble ================= */
export function vueEnsemble(ctx, A) {
  const { icone } = ctx;
  const textes = A.questions.filter(q => q.type !== 'note' && q !== A.motQ);
  const bloc = (mo, titre, classe) => mo ? `
    <article class="carte extreme ${classe}">
      <span class="sur-titre">${titre}</span>
      <h3>${maj(nomMois(mo.mois))}</h3>
      <p class="extreme-moy">${nombre(mo.moyenne)}<small>/10 de moyenne</small></p>
      ${valeurRemplie(mo.mot) ? `<p class="doux">« ${esc(mo.mot)} »</p>` : ''}
    </article>` : '';
  return `
    <section class="heros degrade recap-heros">
      <div class="h-haut"><span>Récap ${A.a}</span><span>${icone('mail', 'petite')} ${A.remplis.length} / 12 mois</span></div>
      <div class="h-gros">${A.a}</div>
      <div>${A.remplis.length} bilans, ${A.nbReponses} réponses${A.meilleur ? `, et un sommet en ${nomMois(A.meilleur.mois)}` : ''}.</div>
    </section>

    <div class="recap-actions">
      <button class="btn degrade-btn" data-export="md">${icone('sparkles', 'petite')} Markdown + prompt IA</button>
      <button class="btn secondaire" data-export="copier">${icone('copy', 'petite')} Copier</button>
      <button class="btn secondaire" data-export="pdf">${icone('download', 'petite')} PDF</button>
      <button class="btn discret" data-revoir>${icone('rotate-ccw', 'petite')} Rouvrir les enveloppes</button>
    </div>

    ${A.meilleur ? `<h2 class="titre-section">Meilleur et pire mois</h2><div class="extremes">${bloc(A.meilleur, 'Meilleur mois', 'haut')}${bloc(A.pire, 'Mois le plus dur', 'bas')}</div>` : ''}

    ${A.motQ ? `
    <h2 class="titre-section">Les mots du mois</h2>
    <section class="carte mots">${A.mois.filter(x => !x.avant).map(mo => `
      <div class="mot ${valeurRemplie(mo.mot) ? '' : 'vide'}"><span>${moisCourt(mo.mois)}</span><strong>${valeurRemplie(mo.mot) ? esc(mo.mot) : '–'}</strong></div>`).join('')}
    </section>` : ''}

    ${A.notesQ.length ? `<h2 class="titre-section">Les notes, mois par mois</h2><div class="courbes">${A.notesQ.map(q => courbe(A, q)).join('')}</div>` : ''}

    ${textes.length ? `<h2 class="titre-section">Les réponses côte à côte</h2>
    <div class="cote-a-cote">${textes.map((q, n) => `
      <details class="carte" ${n === 0 ? 'open' : ''}>
        <summary>${icone(q.icone || 'star', 'petite')} <strong>${esc(q.texte)}</strong>${icone('chevron-down', 'petite')}</summary>
        <ul class="liste-mois">${A.mois.filter(mo => valeurRemplie(mo.reponses.get(q.id)?.valeur)).map(mo => `
          <li><span>${moisCourt(mo.mois)}</span><p>${esc(valTexte(mo.reponses.get(q.id).valeur))}</p></li>`).join('') || '<li class="doux">Aucune réponse</li>'}</ul>
      </details>`).join('')}</div>` : ''}

    <h2 class="titre-section">Les questions surprises</h2>
    <div class="cote-a-cote">
      <details class="carte">
        <summary>${icone('star', 'petite')} <strong>${A.mois.reduce((s, x) => s + x.surprises.length, 0)} questions surprises</strong>${icone('chevron-down', 'petite')}</summary>
        <ul class="liste-mois">${A.mois.flatMap(mo => mo.surprises.map(r => `
          <li><span>${moisCourt(mo.mois)}</span><div><strong>${esc(r.question.texte)}</strong><p>${esc(r.valeur)}</p></div></li>`)).join('') || '<li class="doux">Aucune réponse</li>'}</ul>
      </details>
    </div>

    <h2 class="titre-section">Mois par mois</h2>
    <div class="grille-mois">${A.mois.filter(x => !x.avant).map(mo => carteMois(ctx, A, mo)).join('')}</div>`;
}

/* Bulle d'information au survol (ou au toucher) d'un point des courbes */
export function brancherCourbes(el) {
  let bulle = null;
  const montrer = p => {
    bulle?.remove();
    const t = p.querySelector('title')?.textContent;
    if (!t) return;
    const r = p.querySelector('.marque').getBoundingClientRect();
    bulle = Object.assign(document.createElement('div'), { className: 'bulle', textContent: t });
    document.body.appendChild(bulle);
    bulle.style.left = r.left + r.width / 2 + scrollX + 'px';
    bulle.style.top = r.top + scrollY - 8 + 'px';
  };
  const cacher = () => { bulle?.remove(); bulle = null; };
  el.querySelectorAll('.courbe .point').forEach(p => {
    p.addEventListener('pointerenter', () => montrer(p));
    p.addEventListener('pointerleave', cacher);
    p.addEventListener('focus', () => montrer(p));
    p.addEventListener('blur', cacher);
  });
}
