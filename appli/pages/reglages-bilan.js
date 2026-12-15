/* reglages-bilan.js : bloc en haut de Réglages.
   Premier mois, questions fixes (ajouter, modifier, masquer, réordonner), mes questions surprises.
   Changer une question ne touche pas aux mois déjà remplis : chaque réponse garde une copie de sa question. */
import { charger, TYPES, decaler, nomMois, maj, moisDe } from './commun.js';
import { BANQUE } from './banque-questions.js';

const ICONES_CHOIX = ['star', 'heart', 'zap', 'moon', 'activity', 'wallet', 'users', 'trophy', 'target', 'sparkles', 'lightbulb', 'book-open', 'briefcase', 'dumbbell', 'brain', 'flame', 'sun', 'cloud-sun', 'gamepad-2', 'map-pin'];

export async function reglages(el, ctx) {
  const { icone, echapper } = ctx;
  const d = await charger(ctx, { reponses: false });
  const tQ = ctx.donnees('questions'), tB = ctx.donnees('banque');
  const dejaCommence = d.mois.length > 0;

  el.innerHTML = `
    <h2 class="titre-bloc">Bilan</h2>
    <ul class="liste">
      <li class="passe-a-la-ligne"><div><strong>Premier mois</strong><small>${dejaCommence ? 'Déjà commencé : il ne se change plus.' : 'Le premier bilan s\'ouvre le dernier jour de ce mois.'}</small></div>
        <input type="month" id="rb-debut" value="${d.debut}" min="${moisDe(d.auj) > d.debut ? d.debut : moisDe(d.auj)}" ${dejaCommence ? 'disabled' : ''} aria-label="Premier mois"></li>
    </ul>

    <h2 class="titre-bloc">Questions fixes</h2>
    <p class="doux petit">Posées chaque mois. Une question masquée garde ses anciennes réponses pour le récap.</p>
    <ul class="liste questions-fixes" id="rb-questions"></ul>
    <button class="btn secondaire" id="rb-ajouter">${icone('plus', 'petite')} Ajouter une question</button>

    <h2 class="titre-bloc">Mes questions surprises</h2>
    <p class="doux petit">Les ${BANQUE.length} questions de départ restent secrètes jusqu'à leur tirage. Les tiennes s'ajoutent au tirage (2 par mois, jamais deux fois dans l'année).</p>
    <form class="carte ajout-surprise" id="rb-form-surprise">
      <label class="champ"><span>Nouvelle question surprise</span><input type="text" id="rb-surprise" maxlength="300" placeholder="Ex. Quel plat as-tu cuisiné avec fierté ?" required></label>
      <button class="btn" type="submit">${icone('plus', 'petite')} Ajouter</button>
    </form>
    <ul class="liste" id="rb-banque"></ul>`;

  // ----- Premier mois -----
  el.querySelector('#rb-debut').addEventListener('change', async e => {
    if (!/^\d{4}-\d{2}$/.test(e.target.value)) return;
    d.params = { ...d.params, debut: e.target.value };
    await ctx.parametres.ecrire(d.params);
    ctx.toast(`Premier bilan : ${nomMois(e.target.value)} ${e.target.value.slice(0, 4)}`);
  });

  // ----- Questions fixes -----
  const liste = el.querySelector('#rb-questions');
  function dessiner() {
    d.questions.sort((a, b) => a.ordre - b.ordre);
    liste.innerHTML = d.questions.map((q, i) => `
      <li data-id="${q.id}" class="${q.masquee ? 'masquee' : ''}">
        <span class="q-icone">${icone(q.icone || 'star')}</span>
        <div><strong>${echapper(q.texte)}</strong><small>${TYPES[q.type]}${q.masquee ? ' · masquée' : ''}</small></div>
        <div class="q-actions">
          <button class="btn discret icone-seule" data-action="haut" aria-label="Monter" ${i === 0 ? 'disabled' : ''}>${icone('chevron-up', 'petite')}</button>
          <button class="btn discret icone-seule" data-action="bas" aria-label="Descendre" ${i === d.questions.length - 1 ? 'disabled' : ''}>${icone('chevron-down', 'petite')}</button>
          <button class="btn discret icone-seule" data-action="masquer" aria-label="${q.masquee ? 'Afficher' : 'Masquer'}">${icone(q.masquee ? 'eye-off' : 'eye', 'petite')}</button>
          <button class="btn discret icone-seule" data-action="modifier" aria-label="Modifier">${icone('pencil', 'petite')}</button>
        </div>
      </li>`).join('');
  }
  dessiner();

  liste.addEventListener('click', async e => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const i = d.questions.findIndex(q => q.id === b.closest('[data-id]').dataset.id);
    const q = d.questions[i];
    try {
      if (b.dataset.action === 'masquer') {
        q.masquee = !q.masquee;
        await tQ.modifier(q.id, { masquee: q.masquee });
        ctx.toast(q.masquee ? 'Question masquée' : 'Question affichée');
      } else if (b.dataset.action === 'modifier') {
        return editer(q);
      } else {
        const j = b.dataset.action === 'haut' ? i - 1 : i + 1;
        const autre = d.questions[j];
        if (!autre) return;
        // On renumérote tout, pour des ordres toujours propres
        [d.questions[i], d.questions[j]] = [autre, q];
        const changes = d.questions.map((x, k) => [x, k]).filter(([x, k]) => x.ordre !== k);
        changes.forEach(([x, k]) => { x.ordre = k; });
        await Promise.all(changes.map(([x, k]) => tQ.modifier(x.id, { ordre: k })));
      }
      dessiner();
    } catch (err) { ctx.toast('Erreur : ' + err.message, { type: 'ko' }); }
  });
  el.querySelector('#rb-ajouter').onclick = () => editer(null);

  function editer(q) {
    document.getElementById('fenetre-question')?.remove();
    const v = q ?? { texte: '', type: 'texte', icone: 'star', options: [] };
    document.body.insertAdjacentHTML('beforeend', `
      <dialog class="fenetre" id="fenetre-question" aria-labelledby="fq-titre">
        <header><h3 id="fq-titre">${q ? 'Modifier la question' : 'Nouvelle question fixe'}</h3><button class="btn discret icone-seule" data-fermer aria-label="Fermer">${icone('x')}</button></header>
        <form class="formulaire" id="fq-form">
          <label class="champ"><span>Question</span><input type="text" id="fq-texte" maxlength="300" required value="${echapper(v.texte)}"></label>
          <label class="champ"><span>Type de réponse</span><select id="fq-type">${Object.entries(TYPES).map(([k, l]) => `<option value="${k}" ${k === v.type ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="champ" id="fq-zone-options" ${v.type === 'choix' ? '' : 'hidden'}><span>Choix possibles, un par ligne</span><textarea id="fq-options" rows="4">${echapper((v.options ?? []).join('\n'))}</textarea></label>
          <div class="champ"><span>Icône</span><div class="icones-choix" id="fq-icones">${ICONES_CHOIX.map(n => `<button type="button" data-icone="${n}" aria-pressed="${n === v.icone}" aria-label="${n}">${icone(n)}</button>`).join('')}</div></div>
          ${q ? '<p class="doux petit">Les mois déjà remplis gardent l\'ancienne version de la question.</p>' : ''}
          <footer><button class="btn" type="submit">${icone('check', 'petite')} Enregistrer</button></footer>
        </form>
      </dialog>`);
    const f = document.getElementById('fenetre-question');
    let iconeChoisie = v.icone || 'star';
    f.addEventListener('close', () => f.remove());
    f.querySelector('#fq-type').onchange = e => { f.querySelector('#fq-zone-options').hidden = e.target.value !== 'choix'; };
    f.querySelector('#fq-icones').onclick = e => {
      const b = e.target.closest('[data-icone]');
      if (!b) return;
      iconeChoisie = b.dataset.icone;
      f.querySelectorAll('[data-icone]').forEach(x => x.setAttribute('aria-pressed', x === b));
    };
    f.querySelector('#fq-form').onsubmit = async e => {
      e.preventDefault();
      const champs = {
        texte: f.querySelector('#fq-texte').value.trim(),
        type: f.querySelector('#fq-type').value,
        icone: iconeChoisie,
        options: f.querySelector('#fq-options').value.split('\n').map(s => s.trim()).filter(Boolean),
      };
      if (champs.type === 'choix' && champs.options.length < 2) return ctx.toast('Donne au moins deux choix', { type: 'ko' });
      try {
        if (q) { await ctx.donnees('questions').modifier(q.id, champs); Object.assign(q, champs); }
        else {
          const { ligne } = await ctx.donnees('questions').ajouter({ ...champs, ordre: d.questions.length, masquee: false });
          d.questions.push(ligne);
        }
        window.ds.fenetre.fermer(f);
        dessiner();
        ctx.toast(q ? 'Question modifiée' : 'Question ajoutée');
      } catch (err) { ctx.toast('Erreur : ' + err.message, { type: 'ko' }); }
    };
    window.ds.fenetre.ouvrir(f);
  }

  // ----- Mes questions surprises -----
  const banque = el.querySelector('#rb-banque');
  const dejaTirees = new Set(d.mois.flatMap(m => m.tirees ?? []));
  function dessinerBanque() {
    banque.hidden = !d.banque.length;
    banque.innerHTML = d.banque.map(q => `
      <li data-id="${q.id}"><div><span>${echapper(q.texte)}</span>${dejaTirees.has(q.id) ? '<small>Déjà tirée</small>' : ''}</div>
        <button class="btn discret icone-seule" data-suppr aria-label="Supprimer">${icone('trash-2', 'petite')}</button></li>`).join('');
  }
  dessinerBanque();
  el.querySelector('#rb-form-surprise').onsubmit = async e => {
    e.preventDefault();
    const champ = el.querySelector('#rb-surprise');
    const texte = champ.value.trim();
    if (!texte) return;
    try {
      const { ligne } = await tB.ajouter({ texte, theme: 'À moi' });
      d.banque.push(ligne);
      champ.value = '';
      dessinerBanque();
      ctx.toast('Question ajoutée au tirage');
    } catch (err) { ctx.toast('Erreur : ' + err.message, { type: 'ko' }); }
  };
  banque.addEventListener('click', async e => {
    if (!e.target.closest('[data-suppr]')) return;
    const id = e.target.closest('[data-id]').dataset.id;
    const q = d.banque.find(x => x.id === id);
    await tB.supprimer(id);
    d.banque = d.banque.filter(x => x.id !== id);
    dessinerBanque();
    ctx.toast('Question supprimée', { annuler: async () => { await tB.ajouter(q); d.banque.push(q); dessinerBanque(); } });
  });
}
