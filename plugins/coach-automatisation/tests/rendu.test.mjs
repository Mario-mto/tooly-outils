import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rendreEcran, echapper, doitSonner, NOMS_ETAPES, cibleRevenir, revenirDemandeConfirmation, enAttente, texteConfirmation } from '../page/rendu.mjs';
import { ACCUEIL, ETAPE, TRAVAIL, BANDEAU, VALIDEE, FIN, ATTENTE, RELANCE, QUIZ, CHOIX, TEXTE } from './ecrans-exemples.mjs';

const TIRET_LONG = '\u2014';
const compter = (texte, motif) => texte.split(motif).length - 1;
const reponse = (ecran, carte, champs) => ({ [`${ecran.n}-${carte}`]: { ecran: ecran.n, carte, le: '2026-10-22T13:00:00Z', ...champs } });

test('echapper neutralise les caractères HTML', () => {
  assert.equal(echapper('<b>&"'), '&lt;b&gt;&amp;&quot;');
  assert.equal(echapper(null), '');
});

test('NOMS_ETAPES nomme les neuf étapes', () => {
  assert.equal(NOMS_ETAPES.length, 9);
  assert.equal(NOMS_ETAPES[0], 'Installation');
  assert.equal(NOMS_ETAPES[3], 'Ça vaut le coup ?');
  assert.equal(NOMS_ETAPES[8], 'La fiche');
});

test('un quiz sans réponse montre la question et quatre options, sans la correction', () => {
  const html = rendreEcran(ETAPE, {});
  assert.ok(html.includes(echapper(QUIZ.question)));
  assert.equal(compter(html, 'data-carte="quiz-valeur"'), 4);
  assert.ok(!html.includes(echapper(QUIZ.expliqueBonne)));
});

test('un quiz juste montre l\'explication et marque la bonne option', () => {
  const html = rendreEcran(ETAPE, reponse(ETAPE, 'quiz-valeur', { choix: 1, juste: true }));
  assert.ok(html.includes(echapper(QUIZ.expliqueBonne)));
  assert.match(html, /class="[^"]*\bbonne\b/);
  assert.ok(html.includes('disabled'));
});

test('un quiz faux sans mot du coach montre que le coach écrit', () => {
  const html = rendreEcran(ETAPE, reponse(ETAPE, 'quiz-valeur', { choix: 0, juste: false }));
  assert.ok(html.includes(echapper(QUIZ.expliqueFausse)));
  assert.match(html, /class="[^"]*\bfausse\b/);
  assert.match(html, /le coach écrit/i);
});

test('un quiz faux avec mot du coach affiche le mot, échappé', () => {
  const ecran = { ...ETAPE, cartes: [{ ...QUIZ, motCoach: 'Pense à ton rapport <du lundi> & au client.' }] };
  const html = rendreEcran(ecran, reponse(ecran, 'quiz-valeur', { choix: 0, juste: false }));
  assert.ok(html.includes('Pense à ton rapport &lt;du lundi&gt; &amp; au client.'));
  assert.doesNotMatch(html, /le coach écrit/i);
});

test('le bouton Continuer n\'apparaît qu\'une fois toutes les cartes répondues', () => {
  assert.ok(!rendreEcran(ETAPE, {}).includes('data-action="continuer"'));
  const html = rendreEcran(ETAPE, reponse(ETAPE, 'quiz-valeur', { choix: 1, juste: true }));
  assert.ok(html.includes('data-action="continuer"'));
});

test('Continuer déjà cliqué : le bouton laisse place à l\'attente du coach', () => {
  const reponses = { ...reponse(ETAPE, 'quiz-valeur', { choix: 1, juste: true }), [`${ETAPE.n}-continuer`]: { ecran: ETAPE.n, continuer: true } };
  const html = rendreEcran(ETAPE, reponses);
  assert.ok(!html.includes('data-action="continuer"'));
  assert.match(html, /le coach prépare la suite/i);
});

test('le bloc pour ta tâche affiche les critères et le verdict', () => {
  const html = rendreEcran(ETAPE, {});
  assert.ok(html.includes('Fréquence'));
  assert.ok(html.includes('Ça vaut le coup'));
});

test('l\'en-tête nomme l\'étape en cours et le parcours', () => {
  const html = rendreEcran(ETAPE, {});
  assert.ok(html.includes('Étape 3 sur 8'));
  assert.ok(html.includes(echapper('Ça vaut le coup ?')));
  assert.ok(html.includes('Rapport hebdo des retards Zoho'));
});

test('une carte de choix met la recommandée en premier et marque l\'option choisie', () => {
  const ecran = { ...ETAPE, cartes: [CHOIX] };
  assert.match(rendreEcran(ecran, {}), /Recommandé/);
  const html = rendreEcran(ecran, reponse(ecran, 'temps', { choix: 1 }));
  assert.match(html, /class="[^"]*\bchoisie\b/);
});

test('une carte texte offre une zone et un bouton Envoyer, puis montre le texte envoyé', () => {
  const ecran = { ...ETAPE, cartes: [TEXTE] };
  const vide = rendreEcran(ecran, {});
  assert.ok(vide.includes('<textarea'));
  assert.ok(vide.includes('data-action="envoyer"'));
  const html = rendreEcran(ecran, reponse(ecran, 'description', { texte: 'Je compile <les retards>' }));
  assert.ok(!html.includes('<textarea'));
  assert.ok(html.includes('Je compile &lt;les retards&gt;'));
});

test('un écran travail rend une ligne par action avec la classe de son état', () => {
  const html = rendreEcran(TRAVAIL, {});
  assert.equal(compter(html, '<li class="fait"'), 1);
  assert.equal(compter(html, '<li class="en-cours"'), 1);
  assert.equal(compter(html, '<li class="a-faire"'), 1);
  assert.match(html, /Chrome/);
  assert.match(html, /mot de passe/);
});

test('le bandeau montre le texte à taper et C\'est fait, puis disparaît une fois fait', () => {
  const html = rendreEcran(BANDEAU, {});
  assert.ok(html.includes('/chrome'));
  assert.ok(html.includes('data-bandeau="chrome"'));
  assert.ok(html.includes('data-action="copier"'));
  const fait = rendreEcran(BANDEAU, { [`${BANDEAU.n}-bandeau-chrome`]: { ecran: BANDEAU.n, bandeau: 'chrome', fait: true } });
  assert.ok(!fait.includes('data-bandeau="chrome"'));
});

test('l\'écran validé montre les concepts avec leur statut et Continuer', () => {
  const html = rendreEcran(VALIDEE, {});
  assert.match(html, /Du premier coup/);
  assert.match(html, /Au deuxième essai/);
  assert.match(html, /À revoir/);
  assert.ok(html.includes('Découper'));
  assert.ok(html.includes('data-action="continuer"'));
});

test('l\'écran de fin compte les concepts acquis et montre le résumé', () => {
  const html = rendreEcran(FIN, {});
  assert.match(html, /2<\/span>\s*<span>concepts sur 3 acquis/);
  assert.match(html, /class="rev"/);
  assert.ok(html.includes('Flux Zoho Flow'));
  assert.ok(html.includes('data-action="copier"'));
  const sec = rendreEcran({ ...FIN, fin: { ...FIN.fin, construit: null } }, {});
  assert.ok(!sec.includes('Ce que tu as construit'));
});

test('l\'accueil pose le défi puis montre la promesse et On commence', () => {
  const avant = rendreEcran(ACCUEIL, {});
  assert.ok(avant.includes('data-carte="defi"'));
  assert.ok(!avant.includes('data-action="continuer"'));
  const apres = rendreEcran(ACCUEIL, reponse(ACCUEIL, 'defi', { choix: 0, juste: false }));
  assert.ok(apres.includes('data-compteur="40"'));
  assert.ok(apres.includes('data-action="continuer"'));
  assert.doesNotMatch(apres, /le coach écrit/i);
});

test('un écran sans type connu, ou absent, rend l\'écran d\'attente', () => {
  assert.match(rendreEcran({ n: 4, type: 'inconnu' }, {}), /data-ecran="attente"/);
  assert.match(rendreEcran(null, {}), /data-ecran="attente"/);
  assert.match(rendreEcran(ATTENTE, null), /data-ecran="attente"/);
});

test('un texte du coach avec balise n\'est jamais interprété', () => {
  const html = rendreEcran({ ...ETAPE, titre: '<img src=x onerror=alert(1)>' }, {});
  assert.ok(!html.includes('<img src=x'));
});

test('aucun rendu ne contient de tiret long, même si le coach en écrit un', () => {
  const piege = { ...ETAPE, explication: `Avant ${TIRET_LONG} après` };
  for (const ecran of [ACCUEIL, ETAPE, TRAVAIL, BANDEAU, VALIDEE, FIN, ATTENTE, RELANCE, piege]) {
    assert.ok(!rendreEcran(ecran, {}).includes(TIRET_LONG), `écran ${ecran.type}`);
  }
});

test('doitSonner : une sonnerie par écran, plus le mot du coach sur un quiz raté', () => {
  const juste = reponse(ETAPE, 'quiz-valeur', { choix: 1, juste: true });
  const faux = reponse(ETAPE, 'quiz-valeur', { choix: 0, juste: false });
  assert.equal(doitSonner(ETAPE, juste, { type: 'carte', carte: 'quiz-valeur', juste: true }), false);
  assert.equal(doitSonner(ETAPE, faux, { type: 'carte', carte: 'quiz-valeur', juste: false }), true);
  assert.equal(doitSonner(ETAPE, juste, { type: 'continuer' }), true);
  assert.equal(doitSonner(BANDEAU, {}, { type: 'bandeau' }), true);
});

test('doitSonner : pas de mot du coach à l\'accueil ni s\'il est déjà écrit', () => {
  const faux = reponse(ACCUEIL, 'defi', { choix: 0, juste: false });
  assert.equal(doitSonner(ACCUEIL, faux, { type: 'carte', carte: 'defi', juste: false }), false);
  const ecrit = { ...ETAPE, cartes: [{ ...QUIZ, motCoach: 'Déjà écrit.' }] };
  assert.equal(doitSonner(ecrit, reponse(ecrit, 'quiz-valeur', { choix: 0, juste: false }), { type: 'carte', carte: 'quiz-valeur', juste: false }), false);
});

test("doitSonner : un choix ou un texte ne sonne plus, Continuer et Revenir sonnent", () => {
  const ecran = { ...ETAPE, cartes: [CHOIX, TEXTE] };
  const deux = { ...reponse(ecran, 'temps', { choix: 0 }), ...reponse(ecran, 'description', { texte: 'ma tâche' }) };
  assert.equal(doitSonner(ecran, deux, { type: 'carte', carte: 'description' }), false);
  assert.equal(doitSonner(ecran, deux, { type: 'continuer' }), true);
  assert.equal(doitSonner(ecran, deux, { type: 'revenir' }), true);
});

const LIEN = 'https://chromewebstore.google.com/detail/claude/fcoeoabgfenejglbffodgkkbkcdhcgfn';

test("une adresse dans l'explication devient un lien court et un bouton Copier le lien", () => {
  const ecran = { ...ETAPE, parcours: { ...ETAPE.parcours, etape: 0 }, explication: `Installe l'extension : ${LIEN}. Puis connecte-toi.` };
  const html = rendreEcran(ecran, {});
  assert.ok(html.includes(`<a class="lien" href="${LIEN}" target="_blank" rel="noopener">chromewebstore.google.com</a>`), html);
  assert.ok(html.includes(`data-action="copier" data-texte="${LIEN}">Copier le lien</button>`));
  assert.ok(!html.includes(`${LIEN}.`), 'le point final reste hors du lien');
});

test('une adresse dans une ligne de Pour ta tâche et dans le travail devient aussi un lien', () => {
  const ecran = { ...TRAVAIL, pourTaTache: { lignes: [{ label: 'Extension', valeur: LIEN }], verdict: null }, travail: [{ texte: `Ouvrir https://flow.zoho.com?a=1&b=2`, etat: 'en-cours' }] };
  const html = rendreEcran(ecran, {});
  assert.ok(html.includes(`href="${LIEN}"`));
  assert.ok(html.includes('href="https://flow.zoho.com?a=1&amp;b=2"'));
});

test("une adresse piégée ne sort pas de l'attribut", () => {
  const html = rendreEcran({ ...ETAPE, explication: 'Va sur https://x.com/"onmouseover="alert(1) maintenant' }, {});
  assert.ok(!html.includes('"onmouseover="'));
  assert.ok(!/href="[^"]*"onmouseover/.test(html));
});

test("l'écran relance numérote les commandes à taper dans Claude Code, chacune avec Copier", () => {
  const html = rendreEcran(RELANCE, {});
  assert.match(html, /data-ecran="relance"/);
  assert.ok(html.includes(echapper(RELANCE.titre)));
  assert.ok(html.indexOf('data-texte="/clear"') < html.indexOf('data-texte="/coach-automatisation:coach"'), 'ordre des commandes');
  assert.ok(html.includes('Relance le coach : il reprend où tu en étais.'.replace(/'/g, '&#39;')));
  assert.ok(html.includes('fenêtre de Claude Code'), 'dit où taper');
  assert.ok(html.includes('data-texte="/coach-automatisation:progression"'), 'commande de progression toujours rappelée');
  assert.ok(html.includes('Ta progression est sauvegardée'));
  assert.ok(!html.includes('data-action="continuer"'), 'pas de Continuer : le coach est coupé');
  assert.ok(!html.includes('data-action="bandeau"'), "pas de C'est fait non plus");
});

test("l'écran relance échappe les commandes et tolère une liste absente", () => {
  const html = rendreEcran({ ...RELANCE, commandes: [{ aTaper: '<b>x</b>', texte: '"y"' }] }, {});
  assert.ok(!html.includes('<b>x</b>'));
  assert.match(rendreEcran({ ...RELANCE, commandes: null }, {}), /data-ecran="relance"/);
});

test('le résumé pour Mario dit de le coller dans un message Cliq, à la fin comme à la pause', () => {
  const fin = rendreEcran(FIN, {});
  assert.ok(fin.includes('message Cliq à Mario'));
  assert.ok(fin.includes('Copier le résumé'));
  const pause = rendreEcran({ ...RELANCE, resume: 'Parcours : <b>test</b>' }, {});
  assert.ok(pause.includes('Le résumé pour Mario'));
  assert.ok(pause.includes('message Cliq à Mario'));
  assert.ok(pause.includes('data-texte="Parcours : &lt;b&gt;test&lt;/b&gt;"'));
  assert.ok(!rendreEcran(RELANCE, {}).includes('Le résumé pour Mario'));
  assert.ok(!rendreEcran({ ...RELANCE, resume: null }, {}).includes('Le résumé pour Mario'));
});

const avecCartes = (n, etape, cartes) => ({ ...ETAPE, n, parcours: { ...ETAPE.parcours, etape }, cartes });
const HISTO = { 5: avecCartes(5, 2, [CHOIX]), 6: avecCartes(6, 2, [QUIZ]), 7: { ...TRAVAIL, n: 7, cartes: [] } };

test('un choix reste modifiable et Continuer apparaît une fois tout répondu', () => {
  const ecran = { ...ETAPE, cartes: [CHOIX] };
  const html = rendreEcran(ecran, reponse(ecran, 'temps', { choix: 1 }));
  assert.ok(!/data-carte="temps"[^>]*disabled/.test(html));
  assert.ok(html.includes('data-action="continuer"'));
});

test('après Continuer, le choix se fige et le coach prépare la suite', () => {
  const ecran = { ...ETAPE, cartes: [CHOIX] };
  const html = rendreEcran(ecran, { ...reponse(ecran, 'temps', { choix: 1 }), ...reponse(ecran, 'continuer', { continuer: true }) });
  assert.match(html, /data-carte="temps"[^>]*disabled/);
  assert.match(html, /prépare la suite/);
});

test('cibleRevenir saute les quiz et les écrans sans cartes, et lit des clés en chaînes', () => {
  const ecran = avecCartes(8, 3, [CHOIX]);
  assert.deepEqual(cibleRevenir(ecran, HISTO), { n: 5, etape: 2 });
  assert.deepEqual(cibleRevenir(ecran, { '5': HISTO[5] }), { n: 5, etape: 2 });
  assert.equal(cibleRevenir(avecCartes(5, 2, [CHOIX]), HISTO), null);
});

test('revenirDemandeConfirmation : étape passée, écran validé, ou étape 6 et plus', () => {
  assert.equal(revenirDemandeConfirmation(avecCartes(8, 2, [CHOIX]), { n: 5, etape: 2 }), false);
  assert.equal(revenirDemandeConfirmation(avecCartes(8, 3, [CHOIX]), { n: 5, etape: 2 }), true);
  assert.equal(revenirDemandeConfirmation({ ...VALIDEE, n: 8 }, { n: 5, etape: 3 }), true);
  assert.equal(revenirDemandeConfirmation(avecCartes(8, 6, [CHOIX]), { n: 5, etape: 6 }), true);
});

test('Revenir apparaît avec une cible, jamais en lecture, en attente ou sans cible', () => {
  const ecran = avecCartes(8, 3, [CHOIX]);
  assert.ok(rendreEcran(ecran, {}, { historique: HISTO }).includes('data-action="revenir"'));
  assert.ok(!rendreEcran(ecran, {}, { historique: HISTO, lecture: true }).includes('data-action="revenir"'));
  assert.ok(!rendreEcran(ecran, reponse(ecran, 'revenir', { vers: 'ecran', cible: 5 }), { historique: HISTO }).includes('data-action="revenir"'));
  assert.ok(!rendreEcran(ecran, {}, { historique: {} }).includes('data-action="revenir"'));
});

test('la barre rend cliquables les étapes cochées à partir de 1, pas en lecture', () => {
  const ecran = avecCartes(8, 4, [CHOIX]);
  const html = rendreEcran(ecran, {}, { historique: HISTO });
  for (const i of [1, 2, 3]) assert.ok(html.includes(`data-action="etape" data-etape="${i}"`));
  assert.ok(!html.includes('data-etape="0"'));
  assert.ok(!html.includes('data-etape="4"'));
  assert.ok(!rendreEcran(ecran, {}, { historique: HISTO, lecture: true }).includes('data-action="etape"'));
});

test('la confirmation dit ce qui sera à refaire, sans fenêtre du navigateur', () => {
  const a4 = avecCartes(8, 4, [CHOIX]);
  assert.equal(texteConfirmation(a4, { vers: 'etape', etape: 2 }), "Revenir à l'étape 2, Décrire ? Les étapes 3 et 4 seront à refaire.");
  assert.match(texteConfirmation(avecCartes(8, 7, []), { vers: 'etape', etape: 2 }), /^Revenir à l'étape 2, Décrire \? Les étapes 3 à 7 seront à refaire\. Ce qui a été construit/);
  assert.equal(texteConfirmation({ ...VALIDEE, n: 8 }, { vers: 'ecran', cible: { n: 5, etape: 3 } }), "Revenir à la question d'avant ?");
  const html = rendreEcran(a4, {}, { historique: HISTO, confirmation: { vers: 'etape', etape: 2 } });
  assert.ok(html.includes('data-action="revenir-oui"') && html.includes('data-action="revenir-non"'));
  assert.ok(!html.includes('data-action="revenir"'));
});

test('un texte envoyé se modifie, prérempli et échappé', () => {
  const ecran = { ...ETAPE, cartes: [TEXTE] };
  const rep = reponse(ecran, 'description', { texte: 'a < b & "c"' });
  assert.ok(rendreEcran(ecran, rep).includes('data-action="modifier" data-carte="description"'));
  const edit = rendreEcran(ecran, rep, { edition: { description: true } });
  assert.ok(edit.includes('<textarea'));
  assert.ok(edit.includes('a &lt; b &amp; &quot;c&quot;'));
  assert.ok(!rendreEcran(ecran, rep, { lecture: true }).includes('data-action="modifier"'));
});

test('enAttente : Continuer, bandeau fait ou Revenir', () => {
  const ecran = { ...ETAPE, cartes: [CHOIX] };
  assert.equal(enAttente(ecran, {}), false);
  assert.equal(enAttente(ecran, reponse(ecran, 'continuer', { continuer: true })), true);
  assert.equal(enAttente(ecran, reponse(ecran, 'revenir', { vers: 'etape', etape: 1 })), true);
});

test("après un retour par la barre, Revenir ne repart jamais en avant", () => {
  const histo = { 18: avecCartes(18, 3, [CHOIX]), 20: avecCartes(20, 4, [CHOIX]), 21: avecCartes(21, 2, [CHOIX]) };
  const reps = reponse(histo[20], 'revenir', { vers: 'etape', etape: 2 });
  assert.equal(cibleRevenir(avecCartes(21, 2, [CHOIX]), histo, reps), null);
  const avecAvant = { ...histo, 15: avecCartes(15, 1, [CHOIX]) };
  assert.deepEqual(cibleRevenir(avecCartes(21, 2, [CHOIX]), avecAvant, reps), { n: 15, etape: 1 });
});

test("après un retour d'une question, Revenir remonte plus haut au lieu d'osciller", () => {
  const histo = { 4: avecCartes(4, 2, [CHOIX]), 5: avecCartes(5, 2, [CHOIX]), 6: avecCartes(6, 2, [CHOIX]) };
  const reps = reponse(histo[6], 'revenir', { vers: 'ecran', cible: 5 });
  assert.deepEqual(cibleRevenir(avecCartes(7, 2, [CHOIX]), histo, reps), { n: 4, etape: 2 });
});

test("Revenir ne vise jamais un écran de l'étape 0 une fois l'installation passée", () => {
  const histo = { 2: avecCartes(2, 1, [CHOIX]), 4: avecCartes(4, 0, [CHOIX]) };
  assert.deepEqual(cibleRevenir(avecCartes(6, 1, [CHOIX]), histo, {}), { n: 2, etape: 1 });
  assert.deepEqual(cibleRevenir(avecCartes(5, 0, [CHOIX]), { 2: histo[2] }, {}), { n: 2, etape: 1 }, "depuis l'étape 0, le premier écran reste visable");
});

test('confirmation ouverte : ni Continuer, ni carte modifiable', () => {
  const ecran = avecCartes(8, 4, [CHOIX]);
  const html = rendreEcran(ecran, reponse(ecran, 'temps', { choix: 0 }), { historique: HISTO, confirmation: { vers: 'etape', etape: 2 } });
  assert.ok(!html.includes('data-action="continuer"'));
  assert.match(html, /data-carte="temps"[^>]*disabled/);
});

test('écran déjà envoyé : pas de confirmation, même ouverte', () => {
  const ecran = avecCartes(8, 4, [CHOIX]);
  const envoye = { ...reponse(ecran, 'temps', { choix: 0 }), ...reponse(ecran, 'continuer', { continuer: true }) };
  assert.ok(!rendreEcran(ecran, envoye, { historique: HISTO, confirmation: { vers: 'etape', etape: 2 } }).includes('data-action="revenir-oui"'));
});

test("un texte en cours de modification cache Continuer jusqu'à Enregistrer", () => {
  const ecran = { ...ETAPE, cartes: [TEXTE] };
  const rep = reponse(ecran, 'description', { texte: 'ancien' });
  assert.ok(rendreEcran(ecran, rep).includes('data-action="continuer"'));
  assert.ok(!rendreEcran(ecran, rep, { edition: { description: true } }).includes('data-action="continuer"'));
});
