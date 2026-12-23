# Demi-Mot

Deux jeux de soirée sur un seul téléphone :
- **Undercover**, de 3 à 12 joueurs ;
- **Mot de passe**, à 2, 4, 6 ou 8 joueurs, en duo.

## Mettre en ligne
1. Dans l'organisation GitHub `nr-app`, créer un dépôt public nommé `demi-mot`.
2. « uploading an existing file » : déposer tous les fichiers (pas le zip), puis « Commit changes ».
3. Settings > Pages > Branch : `main` et `/ (root)`, puis Save.
4. Le jeu est sur `https://nr-app.github.io/demi-mot/`.

## Modifier le jeu
- Les mots sont dans `mots.js`, une paire par ligne : `mot A | mot B`. La liste `SIMPLES`, plus bas, ajoute des mots pour Mot de passe.
- Après une modification, ouvrir l'appli une fois avec internet, la fermer complètement, puis la rouvrir.

## Stats et connexion Google
- Remplir `firebase-config.js` avec les valeurs du projet Firebase de Demi-Mot. Sans cela, le jeu marche sans stats.
- Publier les règles Firestore dans la console Firebase.
- La page de l'organisateur est `stats.html`.
