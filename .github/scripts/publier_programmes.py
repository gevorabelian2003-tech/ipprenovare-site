# -*- coding: utf-8 -*-
"""
Publication programmée des articles d'IPP Renovare.

Lancé chaque jour par GitHub Actions (.github/workflows/publication-programmee.yml) ; GitHub peut
retarder l'exécution de plusieurs heures, la date de mise en ligne reste celle du jour (heure de Paris).
Pour chaque article de _programmes/calendrier.json dont la date est arrivée (heure de Paris) :
  1. remplace les repères de date dans _programmes/<slug>.html et le place à la racine du site ;
  2. ajoute sa carte en tête de la grille de blog.html (juste après <!-- CMS:END -->) ;
  3. ajoute son adresse dans sitemap.xml ;
  4. sur la carte des chantiers de realisations.html, ajoute le lien « Lire le chantier en détail »
     aux fiches liées à cette page (attribut data-page) ;
  5. ajoute la page dans la liste d'articles de llms.txt ;
  6. note la publication dans le calendrier (enregistré après chaque article).
Filet de sécurité : un lien vers une page du site pas encore en ligne est mis en attente (son texte
reste) puis rétabli automatiquement le jour où la page visée est publiée.
Toute anomalie (date illisible, fichier absent…) est signalée et fait échouer le job
à la fin, sans empêcher la publication des autres articles du jour.
Python standard uniquement. Options : --essai (ne rien écrire) ; --date AAAA-MM-JJ simule un autre jour
SANS rien écrire, sauf si l'on ajoute --ecrire.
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
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def lire_cal():
    with open(CAL, encoding='utf-8-sig') as f:
        return f.read()


def ecrire(p, s):
    with open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(s)


def insecables(t):
    """Espaces insécables devant : ; ? ! et dans les guillemets : un titre ne passe pas à la ligne juste avant."""
    return re.sub(r' (?=[:;!?»])', '&nbsp;', t.replace('« ', '«&nbsp;'))


def carte(a, mois_annee):
    e = lambda t: insecables(t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'))
    return (
        f'\n                <!-- Article SEO : {a["slug"]} -->\n'
        f'                <article class="article-carte fade-in" data-categorie="{a["categorie"]}">\n'
        f'                    <a class="article-carte-lien" href="{a["slug"]}.html">\n'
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


def activer_carte(real, slug):
    """Carte des chantiers de realisations.html : chaque fiche liée à cette page (data-page="<slug>")
    reçoit son lien « Lire le chantier en détail ». Renvoie (html, nombre de fiches activées)."""
    n = 0
    lien = f'<a class="chantier-detail" href="{slug}.html">Lire le chantier en détail</a>'
    def activer(m):
        nonlocal n
        bloc, k = re.subn(r'<span class="chantier-bientot"[^>]*>[^<]*</span>', lien, m.group(0))
        n += k
        return bloc
    real = re.sub(r'<article class="chantier-carte"[^>]*data-page="' + re.escape(slug) + r'"[^>]*>.*?</article>', activer, real, flags=re.S)
    return real, n


def retirer_liens_morts(html, slug, a_venir=()):
    """Filet de sécurité : un lien vers une page du site qui n'est pas (encore) en ligne est mis en
    attente : son texte reste, la balise du lien est gardée dans data-lien, et remettre_liens() la
    rétablit le jour où la page visée est publiée. Les pages publiées pendant ce même passage
    (a_venir) comptent comme en ligne. Renvoie (html, liste des pages concernées)."""
    morts = []
    def verifier(m):
        if m.group(1):  # commentaire HTML : laissé tel quel (un lien commenté n'est pas affiché)
            return m.group(0)
        balise, cible, texte = m.group(2), m.group(3).split('#')[0], m.group(4)
        if cible == slug + '.html' or cible in a_venir or os.path.exists(os.path.join(SITE, cible)):
            return m.group(0)
        morts.append(cible)
        return (f'<span data-lien-attente="{cible}" data-lien="{html_attr(balise)}">'
                f'{texte}</span><!--/lien-attente-->')
    html = re.sub(r'(<!--.*?-->)|(<a\s[^>]*?href="(?!https?:|mailto:|tel:|#|/)([^"/]+\.html(?:#[^"]*)?)"[^>]*>)(.*?)</a>',
                  verifier, html, flags=re.S)
    return html, morts


def html_attr(t):
    return t.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;').replace('>', '&gt;')


def html_texte(t):
    return t.replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&amp;', '&')


def remettre_liens(slug):
    """Rétablit, dans les pages de la racine, les liens mis en attente vers <slug>.html.
    Renvoie {chemin: (nouveau html, nombre de liens rétablis)}."""
    motif = re.compile(r'<span data-lien-attente="' + re.escape(slug + '.html')
                       + r'" data-lien="([^"]*)">(.*?)</span><!--/lien-attente-->', re.S)
    modifs = {}
    for nom in sorted(os.listdir(SITE)):
        if not nom.endswith('.html'):
            continue
        p = os.path.join(SITE, nom)
        try:
            s = lire(p)
        except (UnicodeDecodeError, OSError) as e:
            print(f'::warning::{nom} illisible ({e.__class__.__name__}) : ignoré pour le rétablissement des liens')
            continue
        if f'data-lien-attente="{slug}.html"' not in s:
            continue
        s2, k = motif.subn(lambda m: html_texte(m.group(1)) + m.group(2) + '</a>', s)
        if k:
            modifs[p] = (s2, k)
    return modifs


def ajout_llms(llms, a):
    """Ajoute la page dans la liste des articles de llms.txt (sous Projets ou Guides pratiques)."""
    loc = f'{BASE}/{a["slug"]}.html'
    if loc in llms:
        return llms
    nl = '\r\n' if '\r\n' in llms else '\n'
    titre = 'Projets' if a.get('categorie') == 'projet' else 'Guides pratiques'
    m = re.search(r'\*\*' + titre + r' :\*\*' + r'(?:' + re.escape(nl) + r'- [^\r\n]*)*', llms)
    if not m:
        return llms
    return llms[:m.end()] + f'{nl}- [{a["titre"]}]({loc})' + llms[m.end():]


def date_fr_de(d):
    return f'{"1er" if d.day == 1 else d.day} {MOIS[d.month - 1]} {d.year}'


OBLIGATOIRES = ('slug', 'date', 'categorie', 'categorie_libelle', 'meta', 'titre', 'extrait')


def preparer(a, jour):
    """Contrôles d'un article non publié. Renvoie (statut, détail) :
    ('attendre', None) si sa date n'est pas arrivée, ('erreur', message), ou ('ok', html daté)."""
    try:
        date_a = datetime.date.fromisoformat(str(a.get('date', '')).strip())
    except ValueError:
        return 'erreur', f'date illisible pour {a.get("slug", "?")} : « {a.get("date")} » (format attendu AAAA-MM-JJ)'
    if date_a > jour:
        return 'attendre', None
    manque = [k for k in OBLIGATOIRES if not str(a.get(k, '')).strip()]
    if manque:
        return 'erreur', f'{a.get("slug", "?")} : champ(s) manquant(s) {manque}'
    src = os.path.join(PROG, a['slug'] + '.html')
    if not os.path.exists(src):
        return 'erreur', f'{a["slug"]} : fichier _programmes/{a["slug"]}.html absent'
    if os.path.exists(os.path.join(SITE, a['slug'] + '.html')):
        return 'erreur', f'{a["slug"]} : une page du même nom existe déjà à la racine'
    d = jour  # date réelle de mise en ligne
    mois_annee = f'{MOIS[d.month - 1].capitalize()} {d.year}'
    html = lire(src)
    html = html.replace('{{DATE_ISO}}', d.isoformat()).replace('{{DATE_FR}}', date_fr_de(d)).replace('{{MOIS_ANNEE}}', mois_annee)
    if '{{' in html:
        return 'erreur', f'{a["slug"]} : repère {{{{…}}}} non remplacé'
    return 'ok', html


def main():
    # --date AAAA-MM-JJ simule un autre jour SANS rien écrire, sauf si l'on ajoute --ecrire
    essai = '--essai' in sys.argv or ('--date' in sys.argv and '--ecrire' not in sys.argv)
    jour = aujourd_hui()
    cal = json.loads(lire_cal())
    erreurs, publies = [], []
    # pages publiées pendant ce passage : comptent comme en ligne pour les liens entre elles
    a_venir = {a['slug'] + '.html' for a in cal['articles']
               if a.get('statut') != 'publie' and preparer(a, jour)[0] == 'ok'}
    # toutes les pages encore programmées (un lien vers l'une d'elles sera rétabli à sa publication)
    programmes = {str(a.get('slug', '')) + '.html' for a in cal['articles'] if a.get('statut') != 'publie'}
    for a in cal['articles']:
        if a.get('statut') == 'publie':
            continue
        etat, detail = preparer(a, jour)
        if etat == 'attendre':
            continue
        if etat == 'erreur':
            erreurs.append(detail)
            continue
        html = detail
        src = os.path.join(PROG, a['slug'] + '.html')
        dst = os.path.join(SITE, a['slug'] + '.html')
        d = jour  # date réelle de mise en ligne
        mois_annee = f'{MOIS[d.month - 1].capitalize()} {d.year}'
        blog = lire(os.path.join(SITE, 'blog.html'))
        if f'href="{a["slug"]}.html"' not in blog:
            if '<!-- CMS:END -->' not in blog:
                erreurs.append('repère <!-- CMS:END --> introuvable dans blog.html')
                break
            blog = blog.replace('<!-- CMS:END -->', '<!-- CMS:END -->' + carte(a, mois_annee), 1)
        html, morts = retirer_liens_morts(html, a['slug'], a_venir)
        for m in morts:
            if m in programmes:
                print(f'::warning::Lien vers {m} mis en attente dans {a["slug"]} (page pas encore en ligne) : '
                      f'il sera rétabli automatiquement le jour où le robot publiera {m}.')
            else:
                erreurs.append(f'{a["slug"]} : lien vers {m}, page absente du site et du calendrier '
                               f'(faute de frappe ?) : le texte est gardé sans lien, à corriger')
        real_p = os.path.join(SITE, 'realisations.html')
        real, n_cartes = activer_carte(lire(real_p), a['slug']) if os.path.exists(real_p) else (None, 0)
        sm = lire(os.path.join(SITE, 'sitemap.xml'))
        loc = f'{BASE}/{a["slug"]}.html'
        if loc not in sm:
            if '</urlset>' not in sm:
                erreurs.append('balise </urlset> introuvable dans sitemap.xml')
                break
            sm = sm.replace('</urlset>', f'    <url><loc>{loc}</loc><lastmod>{d.isoformat()}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>\n</urlset>', 1)
        # blog.html (et realisations.html si une fiche a changé) sont modifiés aujourd'hui : date à jour
        for page in ['blog.html'] + (['realisations.html'] if n_cartes else []):
            sm = re.sub(r'(<loc>' + re.escape(f'{BASE}/{page}') + r'</loc>\s*<lastmod>)[^<]*',
                        r'\g<1>' + d.isoformat(), sm, count=1)
        llms_p = os.path.join(SITE, 'llms.txt')
        llms = ajout_llms(lire(llms_p), a) if os.path.exists(llms_p) else None
        if not essai:
            ecrire(dst, html)
            os.remove(src)
            ecrire(os.path.join(SITE, 'blog.html'), blog)
            ecrire(os.path.join(SITE, 'sitemap.xml'), sm)
            if n_cartes:
                ecrire(real_p, real)
            if llms is not None:
                ecrire(llms_p, llms)
            # liens mis en attente vers cette page dans des pages déjà en ligne : rétablis
            for p_lien, (s_lien, k) in remettre_liens(a['slug']).items():
                ecrire(p_lien, s_lien)
                print(f'{k} lien(s) vers {a["slug"]}.html rétabli(s) dans {os.path.basename(p_lien)}')
            a['statut'] = 'publie'
            a['publie_le'] = d.isoformat()
            ecrire(CAL, json.dumps(cal, ensure_ascii=False, indent=2) + '\n')  # enregistré tout de suite
        publies.append(a['slug'])
    restants = [a for a in cal['articles'] if a.get('statut') != 'publie' and a.get('slug') not in publies]
    print(f'{jour} : {len(publies)} publié(s) {publies} ; {len(restants)} encore programmé(s)' + (' [ESSAI : rien écrit]' if essai else ''))
    if erreurs:
        for e in erreurs:
            print('::error::' + e)
        sys.exit(1)


if __name__ == '__main__':
    main()
