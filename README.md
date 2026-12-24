# Lumos

**Photos éphémères** is a French-language, installable web app for temporary photos. It runs without an account, application server or runtime dependencies.

## Quick photos and albums

The header keeps **Aide** and **Réglages** available in both tabs. **Stockage local uniquement** below the grid opens the privacy information directly. The same information is available under **Réglages → Stockage et confidentialité**.

**Photos → Prendre une photo** saves a quick reference such as a parking spot. On iPhone, iPad and Android the browser requests the system camera, preferring the rear lens. It may show a picker instead. Confirm the shot and wait for **Photo enregistrée**. The system may keep a separate gallery copy. Desktop uses the web viewfinder.

**Albums → Créer un album → Prise en série** keeps the viewfinder open for a walkthrough. For example, create an album named “État des lieux”, choose its lifetime, then tap the shutter for each room. Each shot is saved separately to IndexedDB. The counter and thumbnail confirm successful saves in this session. A failed shot can be retried. **Terminé** stops the camera and returns to the album. Backgrounding the app also closes the viewfinder. If the browser denies camera access, **Ouvrir le sélecteur** lets you add one photo at a time.

- **Importer** accepts multiple browser-decodable images and adds them to the open album or the quick photo grid. Gallery originals are untouched. Use the download arrow to export an album as a ZIP or a single original from its detail view.
- **Préciser** or a thumbnail opens a photo's title, location, note and album. Tap the image to enlarge it. Choose **Enregistrer** to save changes. Assigning an album moves the photo out of the quick photo grid.
- **Rechercher** in **Photos** also finds album photos by title, location, note, filename, displayed date or album name. In **Albums** it matches album names. Inside an album it searches only its photos. All words must match, ignoring accents and case. There is no visual analysis.
- **Conserver 3 jours** changes the default for new quick photos. Individual photos outside albums can also have their own lifetime of 1, 3, 6 or 12 hours or 1–30 days of 24 hours. Editing never resets the clock. Photos expire without notifications. Open **Aide** for examples and local storage limitations.

## Installation sur iPhone

Lors de la création de la base locale sur mobile, une invitation non bloquante propose l’installation. Elle disparaît au premier geste et ne revient pas au rechargement. Effacer les données du site ou ouvrir un nouveau navigateur peut la faire réapparaître. Le guide reste accessible dans **Réglages → Installer Lumos**.

1. Ouvrir le site HTTPS dans Safari. Choisir **Partager → Sur l’écran d’accueil**, puis ouvrir Lumos depuis l’icône.
2. Effectuer le premier chargement de cette installation en ligne. Vérifier la mention de disponibilité hors connexion dans **Réglages** avant de partir.
3. Utiliser de préférence toujours la même installation. Safari et l’application installée peuvent avoir des espaces de stockage distincts.

## Confidentialité et limites

Les fichiers, vignettes, notes, albums et préférences résident dans IndexedDB sur cet appareil. Le service worker met en cache uniquement les fichiers statiques. Le chargement et la mise à jour du site impliquent des requêtes HTTP vers l’hébergeur, qui reçoit les informations réseau habituelles. Lumos n’envoie ni photos ni saisies.

### Mesure d’audience

Sur GitHub Pages, [GoatCounter](https://hrialan-lumos.goatcounter.com/) compte un chargement visible par document en ligne. Dix types d’actions sont également comptés. Hors ligne et sur localhost, aucun événement n’est envoyé. Aucun rattrapage des actions hors ligne.

| Événement | Déclenchement |
| --- | --- |
| `camera_open` | Tap on “Prendre une photo” or “Prise en série”, including cancellations |
| `photo_saved` | Once per successfully saved camera shot, including each shot in a series |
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
- Les quotas dépendent du navigateur et de l’espace libre. Navigation privée, effacement des données, désinstallation ou éviction par le système peuvent faire perdre les photos et le cache hors connexion. Aucun mécanisme de restauration. Exporter à temps les éléments importants.
- Le stockage local ne constitue pas un coffre chiffré. Toute personne ayant accès à la session peut ouvrir Lumos. Les sites de la même origine partagent l’accès à IndexedDB. Sur GitHub Pages, plusieurs projets du même compte peuvent avoir la même origine. Préférer une origine dédiée si d’autres projets hébergent du code non fiable.
- System captures and imports retain the file supplied by the picker, including any metadata. The web viewfinder, including **Prise en série** on mobile, saves JPEG frames at the video stream's resolution. This can be lower than the system camera's photo resolution. Exports survive expiration. Uncompressed ZIP entries have numbered prefixes to avoid duplicate names. Memory limits and the classic ZIP limit of 4 GiB may require individual exports.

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

The album test uses a synthetic camera stream and simulates a failed write and denied camera access. On real iPhone and Android devices, use a test sheet to check installation, camera permissions, rotation, image detail, backgrounding and resuming after locking, gallery imports and opening the ZIP in the file manager.

## Déploiement GitHub Pages

1. Dans le dépôt GitHub, ouvrir **Settings → Pages → Build and deployment**, choisir **GitHub Actions**. Pour un hébergement gratuit standard, utiliser un dépôt public contenant uniquement le code et les ressources de l’application.
2. Pousser sur la branche **main**. Le workflow `.github/workflows/pages.yml` publie uniquement `public/` et inscrit une version `1.0.<numéro d’exécution>` dans la balise HTML `lumos-version`. Le cache utilise cette version et l’identifiant du commit. En développement, la page indique `dev`. Un lancement manuel est aussi possible depuis Actions.
3. Après réussite, ouvrir l’URL indiquée par le job de déploiement. Pour ce dépôt, l’adresse attendue sans domaine personnalisé est https://hrialan.github.io/lumos/.

Lumos recherche les mises à jour à l’ouverture, au retour au premier plan, à la reconnexion et toutes les 15 minutes en utilisation. Une fois les ressources téléchargées, la nouvelle version prend le relais et la page se recharge après deux secondes d’inactivité. Une capture, une fiche ouverte, un import, un export, une recherche ou un album ouvert reportent le rechargement. Les photos dans IndexedDB sont indépendantes du cache de l’interface.

Dans **Réglages**, la version affichée est celle du document ouvert. **Forcer la mise à jour** demande une nouvelle copie du service worker et de toutes les ressources avec un identifiant unique. La page se recharge après activation, même si le numéro de version est identique. Une connexion est nécessaire. Si le téléchargement échoue, l’ancienne version reste utilisable et les photos locales sont conservées.

Le premier passage depuis une version antérieure à ce mécanisme peut nécessiter de rouvrir Lumos en ligne. Ne pas effacer les données du site pour forcer une mise à jour.

Toutes les références sont relatives pour fonctionner dans un sous-répertoire. Si un fichier statique est ajouté, l’inclure dans la liste de public/sw.js pour le rendre accessible hors connexion.

## Vérifier le compteur sans créer de visite

Avec Playwright installé, le test suivant simule le site publié et intercepte les requêtes. Le navigateur vérifie la même empreinte d’intégrité qu’en production.

```sh
curl -fsSL https://gc.zgo.at/count.v5.js -o /tmp/lumos-count.v5.js
python tests/analytics.py /tmp/lumos-count.v5.js
WEBKIT=1 python tests/analytics.py /tmp/lumos-count.v5.js
```
