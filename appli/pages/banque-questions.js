/* banque-questions.js : les 60 questions surprises de départ, rangées par thème.
   Chaque mois, 2 sont tirées au hasard, sans revenir dans la même année.
   Les id (b01…) ne doivent plus changer : ils servent à savoir ce qui a déjà été tiré.
   Pour en ajouter à la main, préférer Réglages → Mes questions surprises (table bilan_banque). */
export const BANQUE = [
  // ----- Souvenirs -----
  { id: 'b01', theme: 'Souvenirs', texte: 'Quel moment de ce mois aimerais-tu revivre exactement pareil ?' },
  { id: 'b02', theme: 'Souvenirs', texte: 'Quelle photo de ce mois mériterait d\'être imprimée, et pourquoi ?' },
  { id: 'b03', theme: 'Souvenirs', texte: 'Quelle conversation de ce mois t\'est restée en tête ?' },
  { id: 'b04', theme: 'Souvenirs', texte: 'Quel son, quelle odeur ou quel goût résume ce mois ?' },
  { id: 'b05', theme: 'Souvenirs', texte: 'Raconte une journée banale de ce mois en trois phrases.' },
  { id: 'b06', theme: 'Souvenirs', texte: 'Quelle « première fois » as-tu vécue ce mois-ci ?' },
  // ----- Moi -----
  { id: 'b07', theme: 'Moi', texte: 'Qu\'as-tu appris sur toi ce mois-ci, que tu ne savais pas avant ?' },
  { id: 'b08', theme: 'Moi', texte: 'Dans quelle situation t\'es-tu trouvée plus courageuse que prévu ?' },
  { id: 'b09', theme: 'Moi', texte: 'Quelle habitude t\'a fait du bien, même un peu ?' },
  { id: 'b10', theme: 'Moi', texte: 'Qu\'est-ce que tu as enfin osé dire ou faire ?' },
  { id: 'b11', theme: 'Moi', texte: 'Si ce mois était une chanson, laquelle serait-ce ?' },
  { id: 'b12', theme: 'Moi', texte: 'De quoi la toi du mois dernier serait-elle surprise ?' },
  { id: 'b13', theme: 'Moi', texte: 'Quelle émotion est revenue le plus souvent ce mois-ci ?' },
  // ----- Les autres -----
  { id: 'b14', theme: 'Les autres', texte: 'Qui t\'a fait du bien ce mois-ci, et le sait-il ?' },
  { id: 'b15', theme: 'Les autres', texte: 'À qui aimerais-tu dire merci pour ce mois ?' },
  { id: 'b16', theme: 'Les autres', texte: 'Quelle personne as-tu envie de voir plus souvent ?' },
  { id: 'b17', theme: 'Les autres', texte: 'Quel conseil quelqu\'un t\'a donné, et l\'as-tu suivi ?' },
  { id: 'b18', theme: 'Les autres', texte: 'Avec qui as-tu le plus ri ce mois-ci ?' },
  { id: 'b19', theme: 'Les autres', texte: 'Qu\'as-tu fait pour quelqu\'un d\'autre dont tu es contente ?' },
  // ----- Petits plaisirs -----
  { id: 'b20', theme: 'Petits plaisirs', texte: 'Quelle petite chose t\'a fait sourire sans raison ?' },
  { id: 'b21', theme: 'Petits plaisirs', texte: 'Quel est le meilleur truc que tu as mangé ce mois-ci ?' },
  { id: 'b22', theme: 'Petits plaisirs', texte: 'Quelle série, quel film ou quel livre t\'a le plus marquée ?' },
  { id: 'b23', theme: 'Petits plaisirs', texte: 'Quel achat de ce mois valait vraiment le coup ?' },
  { id: 'b24', theme: 'Petits plaisirs', texte: 'Quel endroit t\'a fait du bien ce mois-ci ?' },
  { id: 'b25', theme: 'Petits plaisirs', texte: 'Quelle chanson as-tu écoutée en boucle ?' },
  // ----- Travail et études -----
  { id: 'b26', theme: 'Travail et études', texte: 'De quel travail es-tu la plus fière ce mois-ci, même petit ?' },
  { id: 'b27', theme: 'Travail et études', texte: 'Qu\'as-tu appris de technique ou de pratique ce mois-ci ?' },
  { id: 'b28', theme: 'Travail et études', texte: 'Quel problème t\'a résisté, et comment l\'as-tu pris ?' },
  { id: 'b29', theme: 'Travail et études', texte: 'Qu\'est-ce qui t\'a donné envie de continuer dans ta voie ?' },
  { id: 'b30', theme: 'Travail et études', texte: 'Quelle tâche as-tu repoussée tout le mois ? Pourquoi, à ton avis ?' },
  { id: 'b31', theme: 'Travail et études', texte: 'Si tu devais montrer une seule chose faite ce mois-ci, ce serait quoi ?' },
  // ----- Corps et énergie -----
  { id: 'b32', theme: 'Corps et énergie', texte: 'Quand t\'es-tu sentie le plus en forme ce mois-ci ?' },
  { id: 'b33', theme: 'Corps et énergie', texte: 'Qu\'est-ce qui t\'a le plus fatiguée, et qu\'est-ce qui t\'a rechargée ?' },
  { id: 'b34', theme: 'Corps et énergie', texte: 'Quelle séance de sport ou quelle balade t\'a fait le plus de bien ?' },
  { id: 'b35', theme: 'Corps et énergie', texte: 'Comment as-tu pris soin de toi ce mois-ci ?' },
  { id: 'b36', theme: 'Corps et énergie', texte: 'Quel est ton record de ce mois, n\'importe lequel ?' },
  // ----- Envies et futur -----
  { id: 'b37', theme: 'Envies et futur', texte: 'Quelle envie est apparue ce mois-ci ?' },
  { id: 'b38', theme: 'Envies et futur', texte: 'Qu\'aimerais-tu absolument faire avant la fin de l\'année ?' },
  { id: 'b39', theme: 'Envies et futur', texte: 'Où te vois-tu dans un an, en une phrase ?' },
  { id: 'b40', theme: 'Envies et futur', texte: 'Quel voyage, même court, te fait rêver en ce moment ?' },
  { id: 'b41', theme: 'Envies et futur', texte: 'Quelle compétence aimerais-tu avoir dans six mois ?' },
  { id: 'b42', theme: 'Envies et futur', texte: 'Qu\'est-ce que tu attends avec impatience ?' },
  // ----- Lâcher prise -----
  { id: 'b43', theme: 'Lâcher prise', texte: 'Qu\'est-ce que tu as arrêté de faire, et c\'est tant mieux ?' },
  { id: 'b44', theme: 'Lâcher prise', texte: 'Quel souci de ce mois ne comptera plus dans un an ?' },
  { id: 'b45', theme: 'Lâcher prise', texte: 'À quoi aurais-tu pu dire non ce mois-ci ?' },
  { id: 'b46', theme: 'Lâcher prise', texte: 'Qu\'est-ce que tu te pardonnes pour ce mois ?' },
  { id: 'b47', theme: 'Lâcher prise', texte: 'Quelle pensée tournait en boucle, et qu\'en penses-tu aujourd\'hui ?' },
  // ----- Drôle -----
  { id: 'b48', theme: 'Drôle', texte: 'Quel est le moment le plus gênant de ce mois ?' },
  { id: 'b49', theme: 'Drôle', texte: 'Si ce mois était un film, quel serait son titre ?' },
  { id: 'b50', theme: 'Drôle', texte: 'Quelle phrase entendue ce mois-ci pourrait devenir une citation culte ?' },
  { id: 'b51', theme: 'Drôle', texte: 'Quel objet du quotidien a été ton meilleur allié ce mois-ci ?' },
  { id: 'b52', theme: 'Drôle', texte: 'Décris ce mois avec trois émojis, puis explique-les.' },
  { id: 'b53', theme: 'Drôle', texte: 'Quelle bêtise as-tu faite que tu raconteras encore dans dix ans ?' },
  // ----- Gratitude -----
  { id: 'b54', theme: 'Gratitude', texte: 'Trois choses pour lesquelles tu es reconnaissante ce mois-ci.' },
  { id: 'b55', theme: 'Gratitude', texte: 'Qu\'est-ce qui s\'est mieux passé que prévu ?' },
  { id: 'b56', theme: 'Gratitude', texte: 'Quelle chance as-tu eue ce mois-ci ?' },
  { id: 'b57', theme: 'Gratitude', texte: 'Qu\'est-ce qui, chez toi, rend ta vie plus douce en ce moment ?' },
  // ----- Le mois prochain -----
  { id: 'b58', theme: 'Le mois prochain', texte: 'Quelle petite chose ferais-tu différemment le mois prochain ?' },
  { id: 'b59', theme: 'Le mois prochain', texte: 'Quel moment du mois prochain veux-tu protéger dans ton agenda ?' },
  { id: 'b60', theme: 'Le mois prochain', texte: 'Écris un mot à la toi de la fin du mois prochain.' },
];
