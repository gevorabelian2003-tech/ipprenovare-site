# Articles programmés

Les articles de ce dossier ne sont PAS visibles sur le site : la commande de build de netlify.toml retire
ce dossier du site publié (et des règles 404 servent de second filet). Le dépôt GitHub étant public, ils y
restent lisibles. Chaque jour, GitHub Actions (.github/workflows/publication-programmee.yml) lance
.github/scripts/publier_programmes.py : tout article de calendrier.json dont la date est arrivée
est déplacé à la racine, ajouté en tête de blog.html et dans sitemap.xml.

Dans les fichiers HTML programmés, utiliser les repères {{DATE_ISO}}, {{DATE_FR}} et {{MOIS_ANNEE}} :
ils sont remplacés par la vraie date de mise en ligne.

Carte des chantiers (realisations.html) : chaque fiche de chantier porte data-page="<slug>" ; à la
publication de cette page, le robot place le lien « Lire le chantier en détail » dans la fiche. La répartition par commune est indicative (vie privée des clients),
comme l'indique la note sous la carte. Pour ajouter des chantiers à la carte : relancer le script
de génération de la carte (voir le commentaire en tête de la section dans realisations.html).

Filet de sécurité : si une page programmée contient un lien vers une page pas encore en ligne (par
exemple après un report de date), le robot met ce lien en attente au moment de la publication (le texte
reste, sans lien) puis le rétablit tout seul le jour où le robot publie la page visée. Un lien vers une
page qui n'est ni en ligne ni dans calendrier.json (faute de frappe) est signalé comme une erreur.

Pour décaler une publication : changer sa "date" (AAAA-MM-JJ) dans calendrier.json et pousser.

ATTENTION, après chaque publication automatique, GitHub a une version plus récente que ce dossier :
- toujours faire `git pull` avant de modifier quoi que ce soit ici ;
- ne plus déployer à la main (glisser-déposer ou `netlify deploy`) : cela remettrait en ligne l'état
  local et ferait disparaître les articles publiés entre-temps. Le site se met à jour tout seul après push ;
- une fois un article publié, on modifie le fichier à la racine, plus celui de _programmes/.

Si une publication échoue (date mal écrite, fichier absent, commune inconnue…), le job GitHub passe
au rouge et GitHub envoie un e-mail ; les autres articles du jour sont quand même publiés.
Le dépôt étant public, GitHub désactive un workflow programmé après 60 jours sans activité : avant
de programmer de nouveaux articles, vérifier dans l'onglet Actions qu'il est actif (« Enable workflow »).
Les articles créés par /admin (Decap CMS) s'affichent au-dessus des articles programmés dans le blog.

Test sans risque : `python .github/scripts/publier_programmes.py --date 2027-01-15` simule ce jour-là
sans rien écrire (ajouter --ecrire pour écrire vraiment). L'heure réelle de passage du robot varie :
GitHub retarde souvent les tâches programmées de plusieurs heures, la date de publication reste celle du jour.
Pour publier tout de suite : onglet Actions du dépôt GitHub, « Publication programmée des articles »,
bouton « Run workflow » (après avoir mis une date passée).
