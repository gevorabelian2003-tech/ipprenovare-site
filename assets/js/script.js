/* =====================================================
   IPP RENOVARE - Script principal
   Toutes les interactions du site (menu, animations, formulaire, etc.)
   ===================================================== */

document.addEventListener('DOMContentLoaded', function () {

    /* --- 0. Barre d'action du bas : « Appeler » et « Devis gratuit » (téléphone et tablette) --- */
    const formulaireDevis = document.querySelector('#formulaire-devis');
    const barre = document.createElement('nav');
    // Page contact : « Appeler » et « Écrire », le formulaire est déjà là. Page merci : seulement « Appeler »
    const seulAppel = !formulaireDevis && /^\/merci/.test(window.location.pathname);
    barre.className = 'barre-action' + (seulAppel ? ' seule' : '');
    barre.setAttribute('aria-label', 'Nous contacter');
    barre.innerHTML = '<a href="tel:+33781222522" class="btn btn-secondaire"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.37 1.9.72 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.35 1.85.59 2.81.72A2 2 0 0 1 22 16.92z"/></svg> Appeler</a>'
        + (seulAppel ? '' : formulaireDevis
            ? '<a href="mailto:ipprenovare@gmail.com?subject=Demande%20de%20devis%20(site%20internet)" class="btn btn-secondaire"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="m22 6-10 7L2 6"/></svg> Écrire</a>'
            : '<a href="/contact.html" class="btn btn-primaire">Devis gratuit</a>');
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

    /* --- 6. Comparateur avant/après : on glisse le doigt ou la souris sur la photo, ou les flèches du clavier --- */
    document.querySelectorAll('.comparateur').forEach(zone => {
        const curseur = zone.querySelector('input[type="range"]');
        if (!curseur) return;
        let depart = null, actif = false;
        const poser = (valeur) => {
            const v = Math.max(0, Math.min(100, valeur));
            curseur.value = v;
            zone.style.setProperty('--coupe', v + '%');
        };
        const suivre = (e) => {
            const cadre = zone.getBoundingClientRect();
            poser((e.clientX - cadre.left) / cadre.width * 100);
        };
        curseur.addEventListener('input', () => poser(Number(curseur.value)));
        zone.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            depart = { x: e.clientX, y: e.clientY };
            actif = e.pointerType === 'mouse';
            if (actif) { zone.setPointerCapture(e.pointerId); suivre(e); e.preventDefault(); curseur.focus({ preventScroll: true }); }
        });
        zone.addEventListener('pointermove', (e) => {
            if (!depart) return;
            // Au doigt : la photo ne bouge que si le geste part sur le côté, sinon c'est la page qui défile
            const dx = Math.abs(e.clientX - depart.x), dy = Math.abs(e.clientY - depart.y);
            if (!actif && dx > 6 && dx > dy) actif = true;
            if (actif) suivre(e);
        });
        zone.addEventListener('pointerup', (e) => {
            if (!depart) return;
            const appui = Math.abs(e.clientX - depart.x) < 10 && Math.abs(e.clientY - depart.y) < 10;
            if (actif || appui) suivre(e);
            depart = null; actif = false;
        });
        zone.addEventListener('pointercancel', () => { depart = null; actif = false; });
    });

    /* --- 7. Formulaire de contact (validation côté navigateur) --- */
    const formulaire = document.querySelector('#formulaire-devis');
    if (formulaire) {
        const message = formulaire.querySelector('.formulaire-message');

        // On vient d'une page de service : ce service est déjà choisi dans la liste (modifiable, rien n'est enregistré)
        const prestation = formulaire.querySelector('#prestation');
        const venu = document.referrer.startsWith(window.location.origin + '/') && document.referrer.match(/\/service-([a-z-]+)(?:\.html)?(?:[?#].*)?$/);
        if (prestation && venu && !prestation.value && [...prestation.options].some(o => o.value === venu[1])) prestation.value = venu[1];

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
