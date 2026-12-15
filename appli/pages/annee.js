/* Page « Année » : les enveloppes de l'année en cours (scellées jusqu'au récap),
   puis le récap quand il est ouvert (cérémonie d'ouverture, vue d'ensemble, export), et les archives.
   #annee?a=2027 ouvre une année précise. */
import { charger, enveloppesAnnee, prochainMois, recapOuvert, anneeDe, ecart, nomMois, maj, enveloppe, MOIS_COURT, brancherAller } from './commun.js';
import { annee, ceremonie, vueEnsemble, brancherCourbes } from './recap.js';
import { exporter } from './export-annee.js';

let ctxCourant, elCourant;

export async function afficher(el, ctx) {
  ctxCourant = ctx; elCourant = el;
  const { icone } = ctx;
  const d = await charger(ctx);
  const annees = [...new Set(d.mois.map(m => anneeDe(m.mois)))].sort();
  const ouvertes = annees.filter(a => recapOuvert(d, a));
  const enCours = anneeDe(prochainMois(d));
  const demandee = +ctx.lien.get('a');
  // Par défaut : le dernier récap ouvert s'il n'a pas encore été vu, ou si l'année en cours n'a encore aucun mois fini
  const rienCetteAnnee = !d.mois.some(m => anneeDe(m.mois) === enCours && m.etat !== 'brouillon');
  const derniere = ouvertes.at(-1);
  const choisie = ouvertes.includes(demandee) ? demandee : demandee === enCours ? enCours
    : derniere && (!(d.params.recapsVus ?? []).includes(derniere) || rienCetteAnnee) ? derniere : enCours;

  const titre = el.parentElement.querySelector('.titre-page h1');
  titre.innerHTML = `<small class="sur-titre">Année</small>${choisie}`;
  // Changer d'année : celles dont le récap est ouvert, plus l'année en cours
  const choix = [...new Set([...ouvertes, enCours])].sort();
  ctx.entete.innerHTML = choix.length > 1 ? `<div class="segments petits" role="group" aria-label="Année">${choix.map(a =>
    `<button type="button" data-a="${a}" aria-pressed="${a === choisie}">${a}</button>`).join('')}</div>` : '';
  ctx.entete.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { location.hash = 'annee?a=' + b.dataset.a; });

  if (!recapOuvert(d, choisie)) return enveloppesEnCours(el, ctx, d, choisie);

  const A = annee(d, choisie);
  const vu = (d.params.recapsVus ?? []).includes(choisie);
  const marquerVu = async () => {
    if (vu) return;
    d.params = { ...d.params, recapsVus: [...(d.params.recapsVus ?? []), choisie] };
    await ctx.parametres.ecrire(d.params).catch(() => {});
    ctx.rappels?.fait('recap', `${choisie + 1}-01-08`).catch(() => {});
  };

  if (!vu) {
    el.innerHTML = `
      <section class="pret">
        <div class="pret-envs">${A.mois.filter(x => !x.avant).slice(0, 12).map((x, k) => `<span style="--k:${k}">${enveloppe(x.etat === 'scelle' ? 'scelle' : 'saute')}</span>`).join('')}</div>
        <h2>Ton année ${choisie} est prête</h2>
        <p class="doux">${A.remplis.length} enveloppe${A.remplis.length > 1 ? 's' : ''} t'attend${A.remplis.length > 1 ? 'ent' : ''}. Ouvre-les une par une, de janvier à décembre.</p>
        <button class="btn grand degrade-btn" id="ouvrir">${icone('mail', 'petite')} Ouvrir mes enveloppes</button>
        <button class="btn discret" id="direct">Aller directement au récap</button>
      </section>`;
    const voir = async () => { await marquerVu(); if (location.hash === '#annee?a=' + choisie) afficher(el, ctx); else location.hash = 'annee?a=' + choisie; };
    el.querySelector('#ouvrir').onclick = () => ceremonie(ctx, A, voir);
    el.querySelector('#direct').onclick = voir;
    return;
  }

  el.innerHTML = `<div class="recap">${vueEnsemble(ctx, A)}</div>`;
  brancherCourbes(el);
  el.querySelectorAll('[data-export]').forEach(b => b.onclick = () => exporter(ctx, A, b.dataset.export).catch(e => ctx.toast('Export impossible : ' + e.message, { type: 'ko' })));
  el.querySelector('[data-revoir]').onclick = () => ceremonie(ctx, A);
}

/* L'année en cours : enveloppes fermées et compte à rebours jusqu'au récap */
function enveloppesEnCours(el, ctx, d, a) {
  const { icone } = ctx;
  const liste = enveloppesAnnee(d).filter(e => anneeDe(e.mois) === a);
  const scelles = liste.filter(e => e.etat === 'scelle').length;
  const sautes = liste.filter(e => e.etat === 'saute').length;
  const recap = `${a + 1}-01-08`;
  const j = ecart(d.auj, recap);
  el.innerHTML = `
    <section class="heros degrade">
      <div class="h-haut"><span>Récap ${a}</span><span>${icone('lock', 'petite')} ${scelles} scellé${scelles > 1 ? 's' : ''}${sautes ? ` · ${sautes} sauté${sautes > 1 ? 's' : ''}` : ''}</span></div>
      <div class="h-gros">J-${j}</div>
      <div>Tes enveloppes s'ouvriront dès que décembre sera scellé, au plus tard le 8 janvier ${a + 1}.</div>
    </section>
    <section class="carte grandes-env">
      ${MOIS_COURT.map((m, k) => {
        const e = liste.find(x => +x.mois.slice(5) === k + 1);
        return e ? `<div class="env ${e.etat}">${enveloppe(e.etat)}<span>${maj(nomMois(e.mois))}</span><small>${{ scelle: 'Scellé', saute: 'Sauté', brouillon: 'Ouvert', avenir: 'À venir' }[e.etat]}</small></div>`
          : '<div class="env cachee" aria-hidden="true"></div>';
      }).join('')}
    </section>
    <p class="doux centre petit">Rien à relire avant la fin de l'année : c'est fait exprès.${liste.some(e => e.etat === 'brouillon') ? ' <a href="#mois">Le bilan du mois est ouvert</a>.' : ''}</p>`;
  brancherAller(el, ctx);
}

export function rafraichir() { if (elCourant?.isConnected && !document.getElementById('ceremonie')) afficher(elCourant, ctxCourant); }
