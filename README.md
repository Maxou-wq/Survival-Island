# Survival Island, prototype 0.1

## Mise en ligne depuis le navigateur (sans Terminal)
1. Décompressez le zip (double-clic).
2. Sur github.com, créez un dépôt **public** (Pages est gratuit pour les dépôts publics).
3. Dans **Settings → Pages → Source**, choisissez **GitHub Actions**.
4. **Add file → Upload files** : glissez `src`, `index.html`, `package.json`, `vite.config.js`, `README.md`, puis **Commit**.
5. Le dossier `.github` est masqué sur Mac. Faites **Add file → Create new file**, nommez-le `.github/workflows/build.yml`, collez le contenu du fichier (Cmd+Maj+. dans le Finder pour le voir), puis **Commit** sur `main`.
6. Onglet **Actions** : attendez la coche verte. L'adresse du jeu est affichée dans l'étape `deploy`.

## Tester
Ordinateur avec clavier et souris. ZQSD, Maj, Espace, E, Échap (pause).
- Arbre ou rocher : 3 récoltes puis il disparaît.
- Buisson à baies : nourriture. Face à la mer : boire (simplification de prototype).
- Sauvegarde automatique toutes les 5 s, liée au navigateur et à l'adresse du site.
- Rechargez la page pour vérifier position, inventaire, statistiques et ressources épuisées.

## Organisation
`src/world.js` (île, modèles, dinosaure), `src/player.js` (FPS, collisions), `src/main.js` (rendu, récolte, HUD, sauvegarde).
