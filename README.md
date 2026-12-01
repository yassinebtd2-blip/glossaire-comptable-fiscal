# Glossaire comptable et fiscal EN → FR

Application web progressive (PWA) avec deux onglets :

- **Glossaire** : 591 termes comptables et fiscaux anglais avec leur traduction française (terminologie canadienne : ARC, Revenu Québec, NCECF, IFRS, TPS/TVH/TVQ).
- **CMA** : 474 termes de l'examen CMA (parties 1 et 2, sections 1A à 2F) et 164 abréviations, avec les variantes Canada / France. Données dans `cma.js`.

**Fonctions**
- Recherche instantanée en anglais ou en français (avec ou sans accents)
- 8 catégories : comptabilité générale, états financiers et ratios, impôt sur le revenu, taxes à la consommation, audit, paie, comptabilité de gestion, finance et sociétés
- Favoris enregistrés sur l'appareil
- Prononciation (synthèse vocale du navigateur) : terme anglais, traduction française et, au choix, la définition
- Thème clair, sombre ou automatique
- Installable sur téléphone et ordinateur, fonctionne hors ligne

**Modifier les termes** : les données sont dans `src/` (`d1.js`, `d2.js`, `d3.js`). Après modification, régénérer `data.js` :

```sh
{ echo "var T = [];"; cat src/d1.js src/d2.js src/d3.js; echo "window.TERMS = T;"; } > data.js
```

Puis augmenter la version du cache dans `sw.js` (`gcf-v1` → `gcf-v2`).

Les traductions sont fournies à titre indicatif ; consulter les textes officiels pour un usage professionnel.
