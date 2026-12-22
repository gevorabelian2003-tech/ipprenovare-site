/* =====================================================
   IPP RENOVARE - Script principal
   Toutes les interactions du site (menu, animations, formulaire, etc.)
   ===================================================== */

document.addEventListener('DOMContentLoaded', function () {

    /* --- 0. Barre d'action du bas : « Appeler » et « Devis gratuit » (téléphone et tablette) --- */
    const formulaireDevis = document.querySelector('#formulaire-devis');
    const barre = document.createElement('nav');
    // Page contact et page merci : seulement « Appeler », le formulaire est là ou déjà envoyé
    const seulAppel = !!formulaireDevis || /^\/merci/.test(window.location.pathname);
    barre.className = 'barre-action' + (seulAppel ? ' seule' : '');
    barre.setAttribute('aria-label', 'Nous contacter');
    barre.innerHTML = '<a href="tel:+33781222522" class="btn btn-secondaire"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.37 1.9.72 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.35 1.85.59 2.81.72A2 2 0 0 1 22 16.92z"/></svg> Appeler</a>'
        + (seulAppel ? '' : '<a href="/contact.html" class="btn btn-primaire">Devis gratuit</a>');
    document.body.appendChild(barre);

    // Elle s'efface quand un bouton téléphone est déjà entièrement à l'écran (haut de page, appel final)
    const reperes = document.querySelectorAll('.hero-boutons a[href^="tel:"], .banniere-actions a[href^="tel:"], .cta-actions a[href^="tel:"]');
    if ('IntersectionObserver' in window && reperes.length > 0) {
        barre.classList.add('cachee'); // cachée au départ, pour ne pas clignoter
        const visibles = new Set();
        const guetteur = new IntersectionObserver((entrees) => {
            entrees.forEach(e => { if (e.intersectionRatio >= 0.9) { visibles.add(e.target); } else { visibles.delete(e.target); } });
            barre.classList.toggle('cachee', visibles.size > 0);
        }, { threshold: [0, 0.9] });
        reperes.forEach(r => guetteur.observe(r));
    }

    /* --- 2. Menu mobile (bouton burger) --- */
    const burger = document.querySelector('.menu-burger');
    const navLiens = document.querySelector('.nav-liens');
    if (burger && navLiens) {
        navLiens.id = navLiens.id || 'menu-principal';
        burger.setAttribute('aria-controls', navLiens.id);
        burger.setAttribute('aria-expanded', 'false');
        const basculer = (ouvrir) => {
            navLiens.classList.toggle('ouvert', ouvrir);
            burger.classList.toggle('ouvert', ouvrir);
            burger.setAttribute('aria-expanded', String(ouvrir));
            burger.setAttribute('aria-label', ouvrir ? 'Fermer le menu' : 'Ouvrir le menu');
        };
        burger.addEventListener('click', () => {
            const ouvrir = !navLiens.classList.contains('ouvert');
            basculer(ouvrir);
            if (ouvrir) {
                const premier = navLiens.querySelector('a');
                if (premier) premier.focus();
            }
        });
        // Échap referme le menu et rend le focus au bouton
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && navLiens.classList.contains('ouvert')) {
                basculer(false);
                burger.focus();
            }
        });
        // Refermer le menu quand on clique sur un lien
        navLiens.querySelectorAll('a').forEach(lien => {
            lien.addEventListener('click', () => basculer(false));
        });
    }

    const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* --- 3c. Barre de progression de lecture (uniquement sur les articles) --- */
    const contenuArticle = document.querySelector('.article-contenu');
    if (contenuArticle && !mouvementReduit) {
        const progres = document.createElement('div');
        progres.className = 'progression-lecture';
        document.body.appendChild(progres);
        window.addEventListener('scroll', () => {
            const hauteurTotale = document.documentElement.scrollHeight - window.innerHeight;
            const progression = hauteurTotale > 0 ? (window.scrollY / hauteurTotale) * 100 : 0;
            progres.style.width = progression + '%';
        }, { passive: true });
    }

    /* --- 4. Chiffres du bandeau confiance : valeur affichée tout de suite --- */
    document.querySelectorAll('[data-compteur]').forEach(el => { el.textContent = parseInt(el.dataset.compteur, 10) + (el.dataset.suffixe || ''); });

    /* --- 5. Filtres de la galerie de réalisations --- */
    // (blog et galerie de réalisations ; les minuteries sont annulées à chaque clic)
    const filtreBoutons = document.querySelectorAll('.filtre-btn');
    const galerieItems = document.querySelectorAll('.galerie-grille [data-categorie], .blog-grille [data-categorie]');
    if (filtreBoutons.length > 0) {
        filtreBoutons.forEach(btn => {
            btn.setAttribute('aria-pressed', btn.classList.contains('actif') ? 'true' : 'false');
            btn.addEventListener('click', () => {
                const filtre = btn.dataset.filtre;
                filtreBoutons.forEach(b => {
                    b.classList.toggle('actif', b === btn);
                    b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
                });
                galerieItems.forEach(item => {
                    clearTimeout(item._minuteur);
                    if (filtre === 'tous' || item.dataset.categorie === filtre) {
                        item.style.display = '';
                        item._minuteur = setTimeout(() => { item.style.opacity = '1'; }, 10);
                    } else {
                        item.style.opacity = '0';
                        item._minuteur = setTimeout(() => { item.style.display = 'none'; }, 300);
                    }
                });
            });
        });
    }

    /* --- 6. Comparateur avant/après (slider sur photo de chantier) --- */
    document.querySelectorAll('.comparateur').forEach(comparateur => {
        const apres = comparateur.querySelector('.comparateur-apres');
        const poignee = comparateur.querySelector('.comparateur-poignee');
        let estActif = false;

        const deplacer = (clientX) => {
            const rect = comparateur.getBoundingClientRect();
            let pos = ((clientX - rect.left) / rect.width) * 100;
            pos = Math.max(0, Math.min(100, pos));
            apres.style.clipPath = `inset(0 0 0 ${pos}%)`;
            poignee.style.left = pos + '%';
        };

        comparateur.addEventListener('mousedown', (e) => { estActif = true; deplacer(e.clientX); });
        window.addEventListener('mousemove', (e) => { if (estActif) deplacer(e.clientX); });
        window.addEventListener('mouseup', () => { estActif = false; });

        comparateur.addEventListener('touchstart', (e) => { estActif = true; deplacer(e.touches[0].clientX); }, { passive: true });
        window.addEventListener('touchmove', (e) => { if (estActif) deplacer(e.touches[0].clientX); }, { passive: true });
        window.addEventListener('touchend', () => { estActif = false; });
    });

    /* --- 7. Formulaire de contact (validation côté navigateur) --- */
    const formulaire = document.querySelector('#formulaire-devis');
    if (formulaire) {
        const message = formulaire.querySelector('.formulaire-message');

        formulaire.addEventListener('submit', (e) => {
            // Vérification basique avant envoi
            const champsObligatoires = formulaire.querySelectorAll('[required]');
            let tousValides = true;
            champsObligatoires.forEach(champ => {
                if (!champ.value.trim()) {
                    champ.style.borderColor = 'var(--rouge)';
                    champ.setAttribute('aria-invalid', 'true');
                    tousValides = false;
                } else {
                    champ.style.borderColor = '';
                    champ.removeAttribute('aria-invalid');
                }
            });

            if (!tousValides) {
                e.preventDefault();
                if (message) {
                    message.className = 'formulaire-message erreur';
                    message.textContent = 'Merci de remplir tous les champs obligatoires.';
                }
            }
            // Si tous valides, le formulaire s'envoie (Netlify Forms gère la suite)
        });
    }

    /* --- 8. Marquer le lien actif dans la navigation --- */
    // (fonctionne avec /services, /services.html et / ; les pages service, article et ville allument leur rubrique)
    const nomPage = (window.location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
    const rubrique = /^service-/.test(nomPage) ? 'services' : /^article-/.test(nomPage) ? 'blog' : nomPage;
    document.querySelectorAll('.nav-liens a').forEach(lien => {
        const cible = ((lien.getAttribute('href') || '').split('#')[0].split('/').pop() || 'index').replace(/\.html$/, '');
        if (cible === rubrique) {
            lien.classList.add('actif');
            lien.setAttribute('aria-current', 'page');
        }
    });

});
