# Articles programmés

Les articles de ce dossier ne sont PAS visibles sur le site (bloqués en 404 par netlify.toml).
Chaque matin, GitHub Actions (.github/workflows/publication-programmee.yml) lance
.github/scripts/publier_programmes.py : tout article de calendrier.json dont la date est arrivée
est déplacé à la racine, ajouté en tête de blog.html et dans sitemap.xml.

Dans les fichiers HTML programmés, utiliser les repères {{DATE_ISO}}, {{DATE_FR}} et {{MOIS_ANNEE}} :
ils sont remplacés par la vraie date de mise en ligne.
