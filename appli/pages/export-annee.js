/* export-annee.js : export du récap d'une année.
   - Markdown (.md) : commence par un prompt à coller dans une IA gratuite (claude.ai par exemple) pour une analyse de l'année ;
   - Copier : texte mis en forme (titres, listes) à coller dans Google Docs ;
   - PDF : fenêtre d'impression. */
import { nomMois, maj, valeurRemplie } from './commun.js';
import { telecharger } from '../../socle/export.js';

export const PROMPT = (a) => `Salut ! Je te confie un document ultra-confidentiel : mon Bilan de vie ${a}, rempli à la fin de chaque mois (notes sur 10, réponses libres, et deux questions surprises par mois). Tu es mon meilleur pote, avec le flair d'un détective et le bon sens d'une grand-mère. Mène l'enquête et rends-moi ton rapport :

1. Le pitch de mon année, comme la bande-annonce d'un film (titre compris).
2. Les courbes : ce qui grimpe, ce qui plonge, et les suspects (genre « le sommeil chute pile quand les partiels arrivent, coïncidence ? »).
3. Mes meilleurs moments, le top 3 du classement.
4. Mes ennemis récurrents : ce qui revient dans les galères.
5. Ce que racontent mes mots du mois mis bout à bout.
6. Trois pistes concrètes pour l'an prochain, faisables par une humaine normale.
7. La question qui tue pour démarrer l'année.

Tutoie-moi, fais-moi rire, mais reste honnête, sans jugement et sans jouer au médecin. Environ 600 mots.`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mdEsc = s => String(s ?? '').replace(/([*_`#>\[\]])/g, '\\$1');
const valTexte = v => v === true ? 'oui' : v === false ? 'non' : String(v);

/** Le document : une liste de blocs { type: 'h1'|'h2'|'h3'|'p'|'ul'|'hr'|'citation', texte | items | gras } */
function blocs(A) {
  const b = [{ type: 'h1', texte: `Bilan de vie ${A.a}` }];
  b.push({ type: 'p', texte: `${A.remplis.length} mois remplis sur 12, ${A.nbReponses} réponses.` });
  if (A.notesQ.length) {
    b.push({ type: 'h2', texte: 'Les notes sur 10, mois par mois' });
    b.push({ type: 'ul', items: A.notesQ.map(q => {
      const v = A.mois.map(mo => mo.reponses.get(q.id)?.valeur);
      const ok = v.filter(x => typeof x === 'number');
      const moy = ok.length ? (ok.reduce((s, x) => s + x, 0) / ok.length).toFixed(1).replace('.', ',') : '–';
      return `${q.texte} : ${v.map(x => typeof x === 'number' ? x : '–').join(' · ')} (moyenne ${moy})`;
    }) });
    b.push({ type: 'p', texte: 'Ordre : janvier → décembre, « – » = pas de note ce mois-là.' });
  }
  if (A.motQ) {
    b.push({ type: 'h2', texte: 'Les mots du mois' });
    b.push({ type: 'p', texte: A.mois.filter(mo => !mo.avant).map(mo => `${maj(nomMois(mo.mois))} : ${valeurRemplie(mo.mot) ? mo.mot : '–'}`).join(' · ') });
  }
  if (A.meilleur) b.push({ type: 'p', gras: 'Meilleur mois : ', texte: `${nomMois(A.meilleur.mois)} · mois le plus dur : ${nomMois(A.pire.mois)}` });
  for (const mo of A.mois) {
    if (mo.avant) continue;
    b.push({ type: 'h2', texte: maj(nomMois(mo.mois)) + ' ' + A.a });
    if (mo.etat !== 'scelle') { b.push({ type: 'p', texte: 'Mois sauté.' }); continue; }
    const notes = A.notesQ.map(q => [q, mo.reponses.get(q.id)?.valeur]).filter(([, v]) => typeof v === 'number');
    if (notes.length) b.push({ type: 'p', gras: 'Notes : ', texte: notes.map(([q, v]) => `${q.texte} ${v}`).join(', ') });
    for (const q of A.questions.filter(q => q.type !== 'note')) {
      const v = mo.reponses.get(q.id)?.valeur;
      if (!valeurRemplie(v)) continue;
      b.push({ type: 'h3', texte: q.texte });
      String(valTexte(v)).split(/\n+/).forEach(l => b.push({ type: 'p', texte: l }));
    }
    for (const r of mo.surprises) {
      b.push({ type: 'h3', texte: 'Question surprise : ' + r.question.texte });
      String(r.valeur).split(/\n+/).forEach(l => b.push({ type: 'p', texte: l }));
    }
  }
  return b;
}

function enHTML(b) {
  return b.map(x => {
    if (x.type === 'ul') return `<ul>${x.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
    if (x.type === 'hr') return '<hr>';
    if (x.type === 'p') return `<p>${x.gras ? `<strong>${esc(x.gras)}</strong>` : ''}${esc(x.texte ?? '')}</p>`;
    return `<${x.type}>${esc(x.texte)}</${x.type}>`;
  }).join('\n');
}
function enMarkdown(b) {
  const titre = { h1: '# ', h2: '## ', h3: '### ' };
  return b.map(x => {
    if (x.type === 'ul') return x.items.map(i => `- ${mdEsc(i)}`).join('\n');
    if (x.type === 'hr') return '---';
    if (x.type === 'p') return (x.gras ? `**${mdEsc(x.gras.trim())}**${x.texte ? ' ' : ''}` : '') + mdEsc(x.texte ?? '');
    return titre[x.type] + x.texte;
  }).join('\n\n') + '\n';
}
const enTexte = b => b.map(x => x.type === 'ul' ? x.items.map(i => '• ' + i).join('\n') : x.type === 'hr' ? '' : (x.gras ?? '') + (x.texte ?? '')).join('\n\n');

/** Le Markdown complet : le prompt, puis l'année */
export const markdownAnnee = A => `${PROMPT(A.a)}\n\n---\n\n${enMarkdown(blocs(A))}`;

async function copier(html, texte) {
  try {
    await navigator.clipboard.write([new ClipboardItem({
      'text/html': new Blob([html], { type: 'text/html' }),
      'text/plain': new Blob([texte], { type: 'text/plain' }),
    })]);
    return true;
  } catch {
    const z = Object.assign(document.createElement('div'), { innerHTML: html });
    z.style.cssText = 'position:fixed;left:-9999px;top:0;white-space:normal';
    document.body.appendChild(z);
    const r = document.createRange(); r.selectNodeContents(z);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    const ok = document.execCommand('copy');
    s.removeAllRanges(); z.remove();
    return ok;
  }
}

function imprimer(html, titre) {
  document.getElementById('impression')?.remove();
  const z = document.createElement('article');
  z.id = 'impression';
  z.innerHTML = html;
  document.body.appendChild(z);
  const avant = document.title;
  document.title = titre;
  document.body.classList.add('en-impression');
  const fin = () => { document.body.classList.remove('en-impression'); z.remove(); document.title = avant; removeEventListener('afterprint', fin); };
  addEventListener('afterprint', fin);
  setTimeout(() => print(), 50);
}

export async function exporter(ctx, A, format) {
  const doc = blocs(A);
  const fichier = `bilan-de-vie-${A.a}`;
  ctx.usage.action();
  if (format === 'md') {
    telecharger(fichier + '.md', markdownAnnee(A), 'text/markdown;charset=utf-8');
    ctx.toast('Markdown téléchargé : colle-le tel quel dans une IA, le prompt est en haut');
  } else if (format === 'copier') {
    ctx.toast(await copier(enHTML(doc), enTexte(doc)) ? 'Copié : colle-le dans Google Docs' : 'Copie impossible sur ce navigateur');
  } else {
    imprimer(enHTML(doc), fichier);
  }
}
