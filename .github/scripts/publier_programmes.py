# -*- coding: utf-8 -*-
"""
Publication programmée des articles d'IPP Renovare.

Lancé chaque matin par GitHub Actions (.github/workflows/publication-programmee.yml).
Pour chaque article de _programmes/calendrier.json dont la date est arrivée (heure de Paris) :
  1. remplace les repères de date dans _programmes/<slug>.html et le place à la racine du site ;
  2. ajoute sa carte en tête de la grille de blog.html (juste après <!-- CMS:END -->) ;
  3. ajoute son adresse dans sitemap.xml ;
  4. note la publication dans le calendrier.
Python standard uniquement. Option --date AAAA-MM-JJ pour simuler un autre jour, --essai pour ne rien écrire.
"""
import json, os, re, sys, datetime

ICI = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.abspath(os.path.join(ICI, '..', '..'))
PROG = os.path.join(SITE, '_programmes')
CAL = os.path.join(PROG, 'calendrier.json')
BASE = 'https://ipprenovare.fr'
MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
        'septembre', 'octobre', 'novembre', 'décembre']


def aujourd_hui():
    for i, a in enumerate(sys.argv):
        if a == '--date' and i + 1 < len(sys.argv):
            return datetime.date.fromisoformat(sys.argv[i + 1])
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo('Europe/Paris')).date()
    except Exception:
        return (datetime.datetime.utcnow() + datetime.timedelta(hours=1)).date()


def lire(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def ecrire(p, s):
    with open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(s)


def carte(a, mois_annee):
    e = lambda t: t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    return (
        f'\n                <!-- Article SEO : {a["slug"]} -->\n'
        f'                <article class="article-carte fade-in" data-categorie="{a["categorie"]}">\n'
        f'                    <a href="{a["slug"]}.html" style="display: contents;">\n'
        f'                        <div class="article-image"><img src="assets/images/articles/{a["slug"]}-640.webp" alt="" width="640" height="360" loading="lazy" decoding="async"></div>\n'
        f'                        <div class="article-corps">\n'
        f'                            <span class="article-categorie">{e(a["categorie_libelle"])}</span>\n'
        f'                            <div class="article-meta">{mois_annee} · {e(a["meta"])}</div>\n'
        f'                            <h2 class="article-titre">{e(a["titre"])}</h2>\n'
        f'                            <p class="article-extrait">{e(a["extrait"])}</p>\n'
        f'                            <span class="article-lien">Lire l\'article →</span>\n'
        f'                        </div>\n'
        f'                    </a>\n'
        f'                </article>\n'
    )


def main():
    essai = '--essai' in sys.argv
    jour = aujourd_hui()
    cal = json.loads(lire(CAL))
    publies = []
    for a in cal['articles']:
        if a.get('statut') == 'publie':
            continue
        if datetime.date.fromisoformat(a['date']) > jour:
            continue
        src = os.path.join(PROG, a['slug'] + '.html')
        dst = os.path.join(SITE, a['slug'] + '.html')
        if not os.path.exists(src):
            print('ABSENT, ignoré :', src)
            continue
        if os.path.exists(dst):
            print('Déjà à la racine, ignoré :', dst)
            continue
        d = jour  # date réelle de mise en ligne
        jour_txt = '1er' if d.day == 1 else str(d.day)
        date_fr = f'{jour_txt} {MOIS[d.month - 1]} {d.year}'
        mois_annee = f'{MOIS[d.month - 1].capitalize()} {d.year}'
        html = lire(src)
        html = html.replace('{{DATE_ISO}}', d.isoformat()).replace('{{DATE_FR}}', date_fr).replace('{{MOIS_ANNEE}}', mois_annee)
        if '{{' in html:
            print('Repère non remplacé dans', a['slug'], ': publication annulée')
            continue
        blog = lire(os.path.join(SITE, 'blog.html'))
        if f'href="{a["slug"]}.html"' not in blog:
            if '<!-- CMS:END -->' not in blog:
                print('Repère CMS:END introuvable dans blog.html : arrêt')
                sys.exit(1)
            blog = blog.replace('<!-- CMS:END -->', '<!-- CMS:END -->' + carte(a, mois_annee), 1)
        sm = lire(os.path.join(SITE, 'sitemap.xml'))
        loc = f'{BASE}/{a["slug"]}.html'
        if loc not in sm:
            sm = sm.replace('</urlset>', f'    <url><loc>{loc}</loc><lastmod>{d.isoformat()}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>\n</urlset>', 1)
        if not essai:
            ecrire(dst, html)
            os.remove(src)
            ecrire(os.path.join(SITE, 'blog.html'), blog)
            ecrire(os.path.join(SITE, 'sitemap.xml'), sm)
            a['statut'] = 'publie'
            a['publie_le'] = d.isoformat()
        publies.append(a['slug'])
    if publies and not essai:
        ecrire(CAL, json.dumps(cal, ensure_ascii=False, indent=2) + '\n')
    restants = [a for a in cal['articles'] if a.get('statut') != 'publie']
    print(f'{jour} : {len(publies)} publié(s) {publies} ; {len(restants)} encore programmé(s)')


if __name__ == '__main__':
    main()
