# Lumos

Rappels photo temporaires, en français. Application statique installable, sans compte, sans dépendance d’exécution et sans serveur applicatif.

## Au quotidien

- **Prendre une photo** demande la caméra système sur iPhone, iPad et Android, avec une préférence pour l’objectif arrière. Le navigateur décide de l’interface et peut proposer un sélecteur. Confirmez le cliché et attendez « Photo enregistrée ». Selon le téléphone et l’application photo, une copie peut rester dans la galerie. Lumos supprime uniquement sa copie locale. Sur ordinateur, le viseur web reste disponible.
- **Importer** accepte plusieurs images décodables par le navigateur. Les photos de la galerie restent intactes.
- **Préciser** après la prise, ou ouvrir une vignette plus tard, permet de renseigner un objet, son emplacement, une note et un album. Validez avec **Enregistrer**. Touchez la photo pour l’agrandir.
- **Rechercher** combine les mots, sans tenir compte des accents ni des majuscules. Dans Rappels, la recherche porte sur les champs saisis, le nom du fichier, la date affichée et le nom de l’album. Dans Albums, elle porte sur les noms d’albums. Aucune analyse visuelle automatique.
- **Albums → Créer un album** avant une série de photos. Tant que l’album est ouvert, les captures et imports y sont ajoutés. La flèche de téléchargement dans l’album exporte un ZIP. La flèche dans une fiche exporte un seul original.
- **Conserver 3 jours** change la durée des prochains ajouts hors album. Hors album, la fiche permet de changer celle d’une seule photo. Au choix, 1, 3, 6 ou 12 heures ou de 1 à 30 jours de 24 heures à partir de l’ajout. Modifier la fiche ne redémarre jamais le délai.

La vue principale privilégie le déclenchement. La recherche et les albums restent accessibles sans imposer de classement préalable. **Sur cet appareil → À quoi sert Lumos ?** ou le bouton **?** près de « Aucun rappel » présente des exemples et les limites du stockage local. Les rappels sont visuels, sans notifications.

## Installation sur iPhone

Lors de la création de la base locale sur mobile, une invitation non bloquante propose l’installation. Elle disparaît au premier geste et ne revient pas au rechargement. Effacer les données du site ou ouvrir un nouveau navigateur peut la faire réapparaître. Le guide reste accessible dans **Sur cet appareil → Ajouter à l’écran d’accueil**.

1. Ouvrir le site HTTPS dans Safari. Choisir **Partager → Sur l’écran d’accueil**, puis ouvrir Lumos depuis l’icône.
2. Effectuer le premier chargement de cette installation en ligne. Vérifier la mention de disponibilité hors connexion dans **Sur cet appareil** avant de partir.
3. Utiliser de préférence toujours la même installation. Safari et l’application installée peuvent avoir des espaces de stockage distincts.

## Confidentialité et limites

Les fichiers, vignettes, notes, albums et préférences résident dans IndexedDB sur cet appareil. Le service worker met en cache uniquement les fichiers statiques. Le chargement et la mise à jour du site impliquent des requêtes HTTP vers l’hébergeur, qui reçoit les informations réseau habituelles. Lumos n’envoie ni photos ni saisies.

### Mesure d’audience

Sur GitHub Pages, [GoatCounter](https://hrialan-lumos.goatcounter.com/) compte un chargement visible par document en ligne. Dix types d’actions sont également comptés. Hors ligne et sur localhost, aucun événement n’est envoyé. Aucun rattrapage des actions hors ligne.

| Événement | Déclenchement |
| --- | --- |
| `camera_open` | Clic sur « Prendre une photo », même en cas d’annulation |
| `photo_saved` | Enregistrement réussi depuis le parcours de capture |
| `photo_import` | Import réussi d’au moins une image, une fois par lot |
| `album_created` | Création enregistrée |
| `photo_deleted` | Suppression individuelle confirmée, hors expiration et suppression d’album |
| `photo_export` | Lancement du téléchargement individuel, hors ZIP |
| `search` | Première saisie non vide, jusqu’à effacement ou réinitialisation de la recherche |
| `retention_changed` | Modification enregistrée de la durée par défaut, d’une photo ou d’un album |
| `install_guide` | Ouverture du guide d’installation |
| `help_open` | Ouverture de l’aide |

Le script [count.v5.js](https://gc.zgo.at/count.v5.js) est chargé de façon asynchrone avec vérification d’intégrité. Le compteur reçoit un chemin fixe `/lumos/` et le titre `Lumos` pour une visite, ou uniquement un nom prédéfini et le marqueur d’événement pour une action. Il reçoit également un indicateur de robot, une valeur aléatoire anti-cache et les informations techniques de connexion (adresse IP et agent utilisateur). Aucun contenu utilisateur, paramètre d’URL, référent ou dimension d’écran n’est transmis. Un bloqueur de contenu peut empêcher le comptage sans affecter l’application.

### Stockage local

- La suppression retire de la base la fiche, sa vignette et les octets de l’original, dans une transaction. Contrôle au démarrage, au retour au premier plan et par minuterie pendant l’utilisation. Si le navigateur est fermé ou suspendu, le nettoyage attend la reprise. L’horloge de l’appareil fait foi. Aucun effacement physique sécurisé du support n’est garanti.
- Choisissez la durée de l’album à sa création, par exemple 30 jours pour une location. Dans l’album, touchez la date sous les boutons de capture pour modifier cette durée. L’échéance est calculée depuis la création de l’album et s’applique aux photos actuelles et futures. Un déplacement dans un album respecte aussi le plafond de 30 jours depuis l’ajout initial de la photo. En retirant une photo, choisissez une durée individuelle depuis cet ajout. Les anciens albums gardent les dates individuelles tant qu’aucune durée commune n’est enregistrée. Supprimer manuellement un album supprime aussi son contenu après confirmation.
- Les quotas dépendent du navigateur et de l’espace libre. Navigation privée, effacement des données, désinstallation ou éviction par le système peuvent faire perdre les rappels et le cache hors connexion. Aucun mécanisme de restauration. Exporter à temps les éléments importants.
- Le stockage local ne constitue pas un coffre chiffré. Toute personne ayant accès à la session peut ouvrir Lumos. Les sites de la même origine partagent l’accès à IndexedDB. Sur GitHub Pages, plusieurs projets du même compte peuvent avoir la même origine. Préférer une origine dédiée si d’autres projets hébergent du code non fiable.
- Les originaux importés sont les fichiers fournis par le sélecteur, éventuelles métadonnées comprises. Sur mobile, Lumos conserve le fichier renvoyé par le système. Sur ordinateur, le viseur web produit un JPEG issu du flux vidéo. Les exports restent en dehors de Lumos après expiration. Le ZIP sans compression préfixe chaque nom par un numéro pour éviter les doublons. Pour un gros album, la mémoire disponible et la limite ZIP classique de 4 Gio peuvent imposer des exports individuels.

## Développement

Depuis la racine du dépôt, avec Python 3, sans compilation ni installation de dépendances pour l’application.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory public
```

Ouvrir http://localhost:8000/ sur le même ordinateur. La caméra et le service worker nécessitent HTTPS ou localhost. Une adresse HTTP du réseau local sur l’iPhone ne suffit pas. Pour tester une modification locale après installation, désinscrire le service worker et vider le cache de ressources dans les outils du navigateur, sans effacer IndexedDB, ou changer la version dans public/sw.js.

## Tests avec images fictives

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install playwright
python -m playwright install chromium webkit
python tests/smoke.py
WEBKIT=1 python tests/smoke.py
python tests/updates.py
WEBKIT=1 python tests/updates.py
```

Le script lance son propre serveur sur le port local disponible et utilise un profil temporaire. Il contrôle le rendu sans débordement à 320, 390, 768 et 1280 px, le rechargement hors ligne, la capture simulée, la durée, la fiche, la recherche, les albums, les imports multiples, les exports à l’octet près, la suppression et les expirations pendant l’utilisation puis au rechargement. Captures de contrôle dans /tmp/lumos-*.png. Le test mobile simule la réponse du sélecteur système avec une image fictive. Le test du viseur web sur ordinateur utilise un flux synthétique. Le test updates.py simule deux publications successives pendant une prise de vue et une saisie, puis contrôle le fonctionnement hors ligne.

Sur un iPhone et un téléphone Android réels, compléter par un essai d’installation, d’autorisation ou de refus de la caméra, de rotation, de reprise après verrouillage, d’import depuis Photos et d’ouverture du ZIP dans Fichiers. Utiliser une feuille de test fictive.

## Déploiement GitHub Pages

1. Dans le dépôt GitHub, ouvrir **Settings → Pages → Build and deployment**, choisir **GitHub Actions**. Pour un hébergement gratuit standard, utiliser un dépôt public contenant uniquement le code et les ressources de l’application.
2. Pousser sur la branche **main**. Le workflow `.github/workflows/pages.yml` publie uniquement `public/` et inscrit une version `1.0.<numéro d’exécution>` dans la balise HTML `lumos-version`. Le cache utilise cette version et l’identifiant du commit. En développement, la page indique `dev`. Un lancement manuel est aussi possible depuis Actions.
3. Après réussite, ouvrir l’URL indiquée par le job de déploiement. Pour ce dépôt, l’adresse attendue sans domaine personnalisé est https://hrialan.github.io/lumos/.

Lumos recherche les mises à jour à l’ouverture, au retour au premier plan, à la reconnexion et toutes les 15 minutes en utilisation. Une fois les ressources téléchargées, la nouvelle version prend le relais et la page se recharge après deux secondes d’inactivité. Une capture, une fiche ouverte, un import, un export, une recherche ou un album ouvert reportent le rechargement. Les photos dans IndexedDB sont indépendantes du cache de l’interface.

Dans **Sur cet appareil**, la version affichée est celle du document ouvert. **Forcer la mise à jour** demande une nouvelle copie du service worker et de toutes les ressources avec un identifiant unique. La page se recharge après activation, même si le numéro de version est identique. Une connexion est nécessaire. Si le téléchargement échoue, l’ancienne version reste utilisable et les rappels locaux sont conservés.

Le premier passage depuis une version antérieure à ce mécanisme peut nécessiter de rouvrir Lumos en ligne. Ne pas effacer les données du site pour forcer une mise à jour.

Toutes les références sont relatives pour fonctionner dans un sous-répertoire. Si un fichier statique est ajouté, l’inclure dans la liste de public/sw.js pour le rendre accessible hors connexion.

## Vérifier le compteur sans créer de visite

Avec Playwright installé, le test suivant simule le site publié et intercepte les requêtes. Le navigateur vérifie la même empreinte d’intégrité qu’en production.

```sh
curl -fsSL https://gc.zgo.at/count.v5.js -o /tmp/lumos-count.v5.js
python tests/analytics.py /tmp/lumos-count.v5.js
WEBKIT=1 python tests/analytics.py /tmp/lumos-count.v5.js
```
