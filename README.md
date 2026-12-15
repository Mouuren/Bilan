# Bilan de vie

Un bilan à la fin de chaque mois : une dizaine de questions fixes et 2 questions surprises. Une fois scellé, le mois devient illisible jusqu'au récap de fin d'année.
PWA installable sur iPhone et site sur PC, synchronisés par Supabase, hébergés sur GitHub Pages, 0 €. Créée avec modele-appli (socle 1.1). Aucune API payante.

Adresse : https://mouuren.github.io/Bilan/

## Comment ça marche

- Le bilan d'un mois s'ouvre le **dernier jour du mois** et reste ouvert **jusqu'au 7 du mois suivant**. Premier bilan : fin janvier 2027 (modifiable dans Réglages tant que rien n'est commencé).
- Tout s'enregistre pendant la saisie, hors ligne compris. **Sceller le mois** demande une connexion.
- Le 7 au soir, un brouillon non scellé est scellé tel quel par Supabase (ou marqué « sauté » s'il est vide).
- Un mois scellé ne peut plus être modifié ni relu : c'est la base qui refuse, pas seulement l'appli.
- Le **récap** s'ouvre dès que décembre est scellé, au plus tard le 8 janvier : ouverture des enveloppes une par une, puis courbes des notes, meilleur et pire mois, mots du mois, réponses côte à côte, et export (Markdown avec un prompt pour une analyse par une IA gratuite, Copier pour Google Docs, PDF).

## Pages

- **Ce mois** : le bilan à remplir (notes de 0 à 10, questions du mois, questions texte, bouton Sceller), sinon le compte à rebours jusqu'au prochain. Les enveloppes de l'année s'affichent au fur et à mesure.
- **Année** : les enveloppes fermées et le compte à rebours jusqu'au récap, puis le récap et les années passées.
- **Réglages** : premier mois, questions fixes (ajouter, modifier, masquer, réordonner), mes questions surprises, notifications, thème.

## Mise en ligne (une seule fois)

Le projet Supabase est celui d'Allure : les clés sont déjà dans `appli/config.js`.

1. **Socle 1.1 dans Supabase**, si ce n'est pas déjà fait pour le Journal : SQL Editor → coller `socle/sql/maj-1.1.sql` → Run. Puis Edge Functions → `push` → remplacer le code par `socle/supabase/functions/push/index.ts` → Deploy. « Verify JWT » reste désactivé.
2. **Tables du Bilan** : SQL Editor → coller `appli/schema.sql` → Run. Il crée les tables `bilan_`, les règles du scellé, la tâche de nuit `bilan-nuit` et le calcul des dates des rappels. On peut le relancer sans risque.
3. **Dépôt** : sur GitHub, modele-appli → Use this template → Create a new repository, nom `Bilan`, public. Remplacer tout son contenu par celui de ce zip, commit, push.
4. **GitHub Pages** : Settings → Pages → Deploy from a branch → `main`, dossier `/ (root)`.
5. **iPhone** : ouvrir https://mouuren.github.io/Bilan/ dans Safari → Partager → Sur l'écran d'accueil. Se connecter avec le compte habituel.
6. **Rappels** : dans l'appli installée, Réglages → Notifications → Activer, puis cocher les 4 rappels. Les dates sont calculées par Supabase : le dernier jour du mois, le 3 et le 6 seulement si le mois n'est pas scellé, et le jour du récap.

Vérifier que tout est en place : Supabase → Database → Cron Jobs doit montrer `commun-push` (toutes les 15 min) et `bilan-nuit` (chaque nuit).

## Livrer une nouvelle version

Monter `version` dans `appli/config.js`, ajouter les nouveautés dans `appli/nouveautes.js`, commit, push.

## Mettre à jour le socle

Remplacer `socle/`, `outils/`, `index.html` et `sw.js` par ceux de modele-appli. Ne jamais toucher à `appli/` (config, clés, pages).

## Fichiers propres au Bilan (appli/)

```
config.js            identité, Supabase, pages, modules, rappels
schema.sql           tables bilan_ (mois, reponses, questions, banque, parametres), scellé, nuit, rappels
pages/ce-mois.js     le bilan du mois et le compte à rebours
pages/annee.js       enveloppes, récap, archives
pages/recap.js       cérémonie d'ouverture et vue d'ensemble
pages/export-annee.js   Markdown + prompt IA, Copier, PDF
pages/reglages-bilan.js bloc en haut de Réglages
pages/commun.js      dates, mois ouvert, tirage des questions surprises, enveloppes
pages/banque-questions.js   les 60 questions surprises de départ
style.css, theme.css, logo.svg, icones/, polices/, manifest.json, nouveautes.js, LICENCES.md
```
