# Articles programmés

Les articles de ce dossier ne sont PAS visibles sur le site (bloqués en 404 par netlify.toml).
Chaque matin, GitHub Actions (.github/workflows/publication-programmee.yml) lance
.github/scripts/publier_programmes.py : tout article de calendrier.json dont la date est arrivée
est déplacé à la racine, ajouté en tête de blog.html et dans sitemap.xml.

Dans les fichiers HTML programmés, utiliser les repères {{DATE_ISO}}, {{DATE_FR}} et {{MOIS_ANNEE}} :
ils sont remplacés par la vraie date de mise en ligne.

Champs facultatifs d'un article du calendrier :
- "ville_carte" (ex. "nancy") et "titre_carte" : le lien de la page est ajouté dans la liste de cette
  commune sur la carte des chantiers de realisations.html. La répartition est indicative (vie privée des
  clients), comme l'indique la note sous la carte.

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
sans rien écrire (ajouter --ecrire pour écrire vraiment).
Pour publier tout de suite : onglet Actions du dépôt GitHub, « Publication programmée des articles »,
bouton « Run workflow » (après avoir mis une date passée).
