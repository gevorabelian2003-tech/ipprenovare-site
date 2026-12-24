/* Carte des chantiers (realisations.html)
   Fond de carte OpenStreetMap affiché sans bibliothèque (projection Web Mercator), chargé seulement quand
   la carte approche de l'écran. Deux vues : toute la zone (50 km autour de Nancy) et zoom sur le Grand Nancy.
   Un clic sur une commune filtre les fiches de chantiers ; « Voir les photos » ouvre la visionneuse.
   Tri par type de travaux (attribut data-travaux des fiches). Adresses directes, utilisées par les pages de service :
   #travaux-combles trie la liste, #chantier-xxx montre une fiche, #photos-chantier-xxx ouvre ses photos.
   Sans JavaScript, toutes les fiches restent affichées et les liens « photos » ouvrent la première photo. */
(function () {
    'use strict';
    var section = document.getElementById('carte-chantiers');
    var fond = document.getElementById('carte-fond');
    if (!section || !fond) return;

    function tableau(liste) { return Array.prototype.slice.call(liste); }
    var cartes = tableau(section.querySelectorAll('.chantier-carte'));
    var filtres = tableau(section.querySelectorAll('.carte-filtre[data-secteur]'));
    var boutonsTravaux = tableau(section.querySelectorAll('.carte-travail'));
    var boutonsVue = tableau(section.querySelectorAll('.carte-vue'));
    var titre = section.querySelector('.carte-panneau-titre');
    var liste = section.querySelector('.carte-cartes');
    var panneau = document.getElementById('chantiers-liste');
    var titreInitial = titre ? titre.innerHTML : '';

    var villes = [];
    try { villes = JSON.parse(fond.getAttribute('data-villes') || '[]'); } catch (err) { villes = []; }
    var agglo = villes.filter(function (v) { return v.agglo; });
    var idsAgglo = agglo.map(function (v) { return v.id; });
    var NANCY = [48.6921, 6.1844];

    var noms = {};
    filtres.forEach(function (f) { noms[f.getAttribute('data-secteur')] = f.getAttribute('data-nom'); });

    var secteurActif = 'tous';
    var travauxActif = 'tous';
    var vue = 'zone';
    var demarree = false;
    var largeurDessinee = 0;

    /* ---------- Filtre des fiches ---------- */
    function correspond(carte, secteur) {
        var s = carte.getAttribute('data-secteur');
        return secteur === 'tous' || s === secteur || (secteur === 'grand-nancy' && idsAgglo.indexOf(s) >= 0);
    }
    function aTravaux(carte, travaux) {
        return travaux === 'tous' || (' ' + (carte.getAttribute('data-travaux') || '') + ' ').indexOf(' ' + travaux + ' ') >= 0;
    }
    function compter(secteur) {
        return cartes.filter(function (c) { return correspond(c, secteur) && aTravaux(c, travauxActif); }).length;
    }

    function choisir(secteur, defiler) {
        secteurActif = secteur;
        var n = 0;
        cartes.forEach(function (c) {
            var visible = correspond(c, secteur) && aTravaux(c, travauxActif);
            c.hidden = !visible;
            if (visible) n++;
        });
        filtres.forEach(function (f) {
            var actif = f.getAttribute('data-secteur') === secteur;
            f.classList.toggle('actif', actif);
            f.setAttribute('aria-pressed', actif ? 'true' : 'false');
        });
        if (titre) {
            if (secteur === 'tous' && travauxActif === 'tous') {
                titre.innerHTML = titreInitial;
            } else {
                var nom = noms[secteur] || '';
                titre.textContent = '';
                var fort = document.createElement('strong');
                fort.textContent = n + ' chantier' + (n > 1 ? 's' : '');
                titre.appendChild(fort);
                var choix = boutonsTravaux.filter(function (b) { return b.getAttribute('data-travaux') === travauxActif; })[0];
                var phrase = choix && choix.getAttribute('data-phrase');
                if (phrase) titre.appendChild(document.createTextNode(' ' + phrase));
                var suite = secteur === 'tous' ? '' : secteur === 'grand-nancy' ? ' dans le Grand Nancy'
                    : ' dans le secteur ' + (/^[AEIOUÉÈÊ]/.test(nom) ? "d'" : 'de ') + nom;
                titre.appendChild(document.createTextNode(suite));
            }
        }
        if (liste) { liste.scrollTop = 0; liste.scrollLeft = 0; }
        boutonsTravaux.concat(filtres).forEach(function (b) {   // au téléphone, les boutons glissent sur une ligne : on amène ceux qui sont choisis à l'écran
            var r = b.parentNode;
            if (b.classList.contains('actif') && r.scrollWidth > r.clientWidth) r.scrollLeft += b.getBoundingClientRect().left - r.getBoundingClientRect().left;
        });
        marquer();
        if (defiler && panneau && window.matchMedia('(max-width: 900px)').matches) {
            panneau.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    function choisirTravaux(travaux, defiler) {
        travauxActif = travaux;
        boutonsTravaux.forEach(function (b) {
            var actif = b.getAttribute('data-travaux') === travaux;
            b.classList.toggle('actif', actif);
            b.setAttribute('aria-pressed', actif ? 'true' : 'false');
        });
        filtres.forEach(function (f) {   // seules restent les communes où il y a ce type de travaux
            var s = f.getAttribute('data-secteur'), n = compter(s);
            f.hidden = !n;
            f.textContent = (s === 'tous' ? 'Toutes' : f.getAttribute('data-nom')) + ' (' + n + ')';
        });
        changerVue('zone');
        choisir('tous', defiler);
    }

    function vuePour(secteur) {
        if (secteur === 'grand-nancy' || idsAgglo.indexOf(secteur) >= 0) return 'nancy';
        return 'zone';
    }

    filtres.forEach(function (f) {
        f.addEventListener('click', function () {
            var secteur = f.getAttribute('data-secteur');
            changerVue(vuePour(secteur));
            choisir(secteur, false);
        });
    });
    boutonsTravaux.forEach(function (b) {
        b.addEventListener('click', function () { choisirTravaux(b.getAttribute('data-travaux'), false); });
    });
    boutonsVue.forEach(function (b) {
        b.addEventListener('click', function () {
            var v = b.getAttribute('data-vue');
            if (v === 'nancy' && !compter('grand-nancy')) choisirTravaux('tous', false);
            changerVue(v);
            choisir(v === 'nancy' ? 'grand-nancy' : 'tous', false);
        });
    });

    /* ---------- Carte ---------- */
    function projeter(lat, lon, z) {
        var taille = 256 * Math.pow(2, z);
        var sinus = Math.sin(lat * Math.PI / 180);
        return [(lon + 180) / 360 * taille, (0.5 - Math.log((1 + sinus) / (1 - sinus)) / (4 * Math.PI)) * taille];
    }

    function bornes(largeur) {
        if (vue === 'nancy') {
            var la = agglo.map(function (v) { return v.lat; }), lo = agglo.map(function (v) { return v.lon; });
            return { sud: Math.min.apply(null, la) - 0.004, nord: Math.max.apply(null, la) + 0.004,
                     ouest: Math.min.apply(null, lo) - 0.023, est: Math.max.apply(null, lo) + 0.007, marge: 34 };  // un peu plus de place à gauche, pour les noms
        }
        if (largeur >= 480) {  // le cercle des 50 km en entier
            var dLat = 50 / 110.57, dLon = 50 / (111.32 * Math.cos(NANCY[0] * Math.PI / 180));
            return { sud: NANCY[0] - dLat, nord: NANCY[0] + dLat, ouest: NANCY[1] - dLon, est: NANCY[1] + dLon, marge: 8 };
        }
        var hors = villes.filter(function (v) { return !v.agglo; }).concat([{ lat: NANCY[0], lon: NANCY[1] }]);
        var las = hors.map(function (v) { return v.lat; }), los = hors.map(function (v) { return v.lon; });
        return { sud: Math.min.apply(null, las) - 0.07, nord: Math.max.apply(null, las) + 0.04,
                 ouest: Math.min.apply(null, los) - 0.09, est: Math.max.apply(null, los) + 0.12, marge: 16 };
    }

    function creerRepere(p, x, y) {
        var bouton = document.createElement('button');
        bouton.type = 'button';
        bouton.className = 'carte-pin cote-' + (p.cote || 'droite');
        bouton.setAttribute('data-secteur', p.id);
        bouton.style.left = x.toFixed(1) + 'px';
        bouton.style.top = y.toFixed(1) + 'px';
        var nombre = document.createElement('span');
        nombre.className = 'carte-pin-n';
        var nom = document.createElement('span');
        nom.className = 'carte-pin-nom';
        var long = document.createElement('span');
        long.className = 'long';
        long.textContent = p.nom;
        var court = document.createElement('span');
        court.className = 'court';
        court.textContent = p.court || p.nom;
        nom.appendChild(long);
        nom.appendChild(court);
        var precision = document.createElement('span');
        precision.className = 'sr-only';
        nom.appendChild(precision);
        bouton.appendChild(nombre);
        bouton.appendChild(nom);
        bouton.addEventListener('click', function () {
            if (p.id === 'grand-nancy') {
                changerVue('nancy');
                choisir('grand-nancy', false);
            } else if (secteurActif === p.id) {
                choisir(vue === 'nancy' ? 'grand-nancy' : 'tous', false);
            } else {
                choisir(p.id, true);
            }
        });
        return bouton;
    }

    function dessiner() {
        // Sécurité : sans la feuille de style de la carte (ancienne version en cache), on n'affiche rien.
        if (window.getComputedStyle(fond).position !== 'relative') return;
        var W = fond.clientWidth, H = fond.clientHeight;
        if (!W || !H) return;
        largeurDessinee = W;
        var b = bornes(W);
        var no0 = projeter(b.nord, b.ouest, 0), se0 = projeter(b.sud, b.est, 0);
        var zf = Math.log(Math.min((W - 2 * b.marge) / (se0[0] - no0[0]), (H - 2 * b.marge) / (se0[1] - no0[1]))) / Math.LN2;
        var z = Math.max(5, Math.min(15, Math.round(zf)));
        var s = Math.pow(2, zf - z);
        var no = projeter(b.nord, b.ouest, z), se = projeter(b.sud, b.est, z);
        var ox = (no[0] + se[0]) / 2 - W / (2 * s), oy = (no[1] + se[1]) / 2 - H / (2 * s);

        var tuiles = document.createElement('div');
        tuiles.className = 'carte-tuiles';
        var cote = 256 * s;
        for (var tx = Math.floor(ox / 256); tx <= Math.floor((ox + W / s) / 256); tx++) {
            for (var ty = Math.floor(oy / 256); ty <= Math.floor((oy + H / s) / 256); ty++) {
                var img = document.createElement('img');
                img.alt = '';
                img.decoding = 'async';
                img.draggable = false;
                img.referrerPolicy = 'strict-origin-when-cross-origin';
                img.src = 'https://tile.openstreetmap.org/' + z + '/' + tx + '/' + ty + '.png';
                img.style.left = Math.floor((tx * 256 - ox) * s) + 'px';
                img.style.top = Math.floor((ty * 256 - oy) * s) + 'px';
                img.style.width = img.style.height = (Math.ceil(cote) + 1) + 'px';
                tuiles.appendChild(img);
            }
        }

        var reperes = document.createElement('div');
        reperes.className = 'carte-reperes';
        function position(lat, lon) {
            var p = projeter(lat, lon, z);
            return [(p[0] - ox) * s, (p[1] - oy) * s];
        }
        var legende = section.querySelector('.carte-legende');
        if (vue === 'zone') {
            var centre = position(NANCY[0], NANCY[1]);
            var rayon = 50000 / (156543.03392 * Math.cos(NANCY[0] * Math.PI / 180) / Math.pow(2, z)) * s;
            var cercle = document.createElement('div');
            cercle.className = 'carte-zone';
            cercle.style.left = (centre[0] - rayon) + 'px';
            cercle.style.top = (centre[1] - rayon) + 'px';
            cercle.style.width = cercle.style.height = (2 * rayon) + 'px';
            reperes.appendChild(cercle);
            if (legende) { legende.textContent = "Zone d'intervention : 50 km autour de Nancy"; legende.classList.remove('sans-cercle'); }
            villes.filter(function (v) { return !v.agglo; }).forEach(function (v) {
                var xy = position(v.lat, v.lon);
                reperes.appendChild(creerRepere({ id: v.id, nom: v.nom, court: v.court, cote: v.coteZone }, xy[0], xy[1]));
            });
            var xyN = position(NANCY[0], NANCY[1]);
            reperes.appendChild(creerRepere({ id: 'grand-nancy', nom: 'Grand Nancy', court: 'Grand Nancy', cote: 'haut' }, xyN[0], xyN[1]));
        } else {
            agglo.forEach(function (v) {
                var xy = position(v.lat, v.lon);
                reperes.appendChild(creerRepere({ id: v.id, nom: v.nom, court: v.court, cote: v.coteNancy }, xy[0], xy[1]));
            });
        }

        tableau(fond.querySelectorAll('.carte-tuiles, .carte-reperes, .carte-chargement')).forEach(function (el) { el.parentNode.removeChild(el); });
        var attribution = fond.querySelector('.carte-attribution');
        fond.insertBefore(tuiles, attribution);
        fond.insertBefore(reperes, attribution);
        marquer();
    }

    function marquer() {
        tableau(fond.querySelectorAll('.carte-pin')).forEach(function (pin) {
            var id = pin.getAttribute('data-secteur');
            var actif = id === secteurActif ||
                (id === 'grand-nancy' && (secteurActif === 'grand-nancy' || idsAgglo.indexOf(secteurActif) >= 0));
            pin.classList.toggle('actif', actif);
            var n = compter(id);
            pin.hidden = !n;
            pin.style.setProperty('--d', '');
            if (n >= 3) pin.style.setProperty('--d', id === 'grand-nancy' ? '46px' : '40px');
            pin.querySelector('.carte-pin-n').textContent = n;
            pin.querySelector('.sr-only').textContent = ' (' + n + ' chantier' + (n > 1 ? 's' : '') + ')';
        });
        var legende = section.querySelector('.carte-legende');
        if (legende && demarree && vue === 'nancy') {
            var communes = agglo.filter(function (v) { return compter(v.id); }).length, total = compter('grand-nancy');
            legende.textContent = 'Zoom sur le Grand Nancy : ' + communes + ' commune' + (communes > 1 ? 's' : '') + ', ' + total + ' chantier' + (total > 1 ? 's' : '');
            legende.classList.add('sans-cercle');
        }
    }

    function changerVue(v) {
        boutonsVue.forEach(function (b) {
            var actif = b.getAttribute('data-vue') === v;
            b.classList.toggle('actif', actif);
            b.setAttribute('aria-pressed', actif ? 'true' : 'false');
        });
        if (v === vue) return;
        vue = v;
        if (demarree) dessiner();
    }

    function demarrer() {
        if (demarree) return;
        demarree = true;
        dessiner();
        var minuterie = null;
        window.addEventListener('resize', function () {
            clearTimeout(minuterie);
            minuterie = setTimeout(function () { if (fond.clientWidth !== largeurDessinee) dessiner(); }, 200);
        });
    }
    function apresChargement(f) {
        if (document.readyState === 'complete') f();
        else window.addEventListener('load', f);
    }
    // Le fond de carte ne se charge que lorsque la carte arrive vraiment à l'écran, après la page
    if ('IntersectionObserver' in window) {
        var observateur = new IntersectionObserver(function (entrees) {
            if (entrees.some(function (en) { return en.isIntersecting; })) {
                observateur.disconnect();
                apresChargement(function () {
                    if ('requestIdleCallback' in window) window.requestIdleCallback(demarrer, { timeout: 800 });
                    else setTimeout(demarrer, 200);
                });
            }
        }, { rootMargin: '0px', threshold: 0.15 });
        observateur.observe(fond);
    } else {
        apresChargement(demarrer);
    }

    /* ---------- Visionneuse ---------- */
    var boite = document.getElementById('lightbox-chantiers');
    if (!boite) return;
    var image = boite.querySelector('img');
    var legendePhoto = boite.querySelector('figcaption');
    var btnFermer = boite.querySelector('.lightbox-fermer');
    var btnPrec = boite.querySelector('.lightbox-prec');
    var btnSuiv = boite.querySelector('.lightbox-suiv');
    var photos = [];
    var i = 0;
    var dernierFocus = null;
    var fiche = null, hauteur = null;   // où revenir quand on referme

    function montrer(k) {
        i = (k + photos.length) % photos.length;
        image.src = photos[i].src;
        image.alt = photos[i].alt || '';
        legendePhoto.textContent = (photos[i].alt || '') + (photos.length > 1 ? ' (' + (i + 1) + '/' + photos.length + ')' : '');
        btnPrec.hidden = btnSuiv.hidden = photos.length < 2;
    }
    function ouvrir(l, k, touche) {
        photos = l;
        dernierFocus = document.activeElement;
        montrer(k || 0);
        boite.classList.add('ouvert');
        boite.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        btnFermer.focus();
        hauteur = window.pageYOffset;
        if (touche) history.pushState({ photo: 1 }, '');   // le bouton Retour du téléphone referme la photo
    }
    function fermer() {
        if (!boite.classList.contains('ouvert')) return;
        boite.classList.remove('ouvert');
        boite.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        image.removeAttribute('src');
        if (dernierFocus && dernierFocus.focus) dernierFocus.focus({ preventScroll: true });
        if (history.state && history.state.photo) history.back(); else replacer();
    }
    // Photo refermée : on retrouve la fiche du chantier, ou l'endroit de la page que l'on regardait
    function replacer() {
        if (hauteur === null) return;
        var h = hauteur, f = fiche;
        hauteur = null; fiche = null;
        window.requestAnimationFrame(function () {
            if (f) f.scrollIntoView({ block: 'center', inline: 'start', behavior: 'instant' });
            else window.scrollTo({ top: h, behavior: 'instant' });
        });
    }
    window.addEventListener('popstate', function () { if (hauteur !== null) { fermer(); replacer(); } });

    tableau(section.querySelectorAll('.chantier-photos')).forEach(function (a) {
        a.addEventListener('click', function (e) {
            var l;
            try { l = JSON.parse(a.getAttribute('data-photos') || '[]'); } catch (err) { l = []; }
            if (!l.length) return;
            e.preventDefault();
            fiche = a.closest('.chantier-carte');
            ouvrir(l, 0, e.isTrusted);
        });
    });

    /* ---------- Adresses directes ---------- */
    function suivreAdresse() {
        var ancre = '';
        try { ancre = decodeURIComponent(window.location.hash.slice(1)); } catch (err) { return; }
        var cible = /^(travaux|chantier|photos)-/.test(ancre) && document.getElementById(ancre);
        if (!cible || !section.contains(cible)) return;
        // #travaux-xxx : le repère est en haut de la liste, le navigateur y va tout seul ; ici, on trie
        if (/^travaux-/.test(ancre)) { choisirTravaux(ancre.slice(8), false); return; }
        if (travauxActif !== 'tous' || secteurActif !== 'tous') choisirTravaux('tous', false);
        cible.scrollIntoView({ block: 'center' });
        if (cible.classList.contains('chantier-photos')) cible.click();
    }
    window.addEventListener('hashchange', suivreAdresse);
    suivreAdresse();

    var vignettes = tableau(document.querySelectorAll('.galerie-grille .galerie-item'));
    vignettes.forEach(function (v) {
        function agrandir() {
            var vues = vignettes.filter(function (x) { return x.style.display !== 'none'; });
            ouvrir(vues.map(function (x) {
                return { src: x.querySelector('img').srcset.split(',').pop().trim().split(' ')[0], alt: x.querySelector('.galerie-titre').textContent };
            }), vues.indexOf(v), true);
        }
        v.tabIndex = 0;
        v.setAttribute('role', 'button');
        v.style.cursor = 'zoom-in';
        v.addEventListener('click', agrandir);
        v.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); agrandir(); } });
    });
    var x0 = null;   // au doigt : glisser pour changer de photo, comme dans l'album
    boite.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    boite.addEventListener('touchend', function (e) {
        if (x0 === null || photos.length < 2) return;
        var d = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(d) > 45) montrer(i + (d < 0 ? 1 : -1));
    }, { passive: true });
    btnFermer.addEventListener('click', fermer);
    btnPrec.addEventListener('click', function () { montrer(i - 1); });
    btnSuiv.addEventListener('click', function () { montrer(i + 1); });
    boite.addEventListener('click', function (e) { if (e.target === boite) fermer(); });
    document.addEventListener('keydown', function (e) {
        if (!boite.classList.contains('ouvert')) return;
        if (e.key === 'Escape') fermer();
        else if (e.key === 'ArrowLeft' && photos.length > 1) montrer(i - 1);
        else if (e.key === 'ArrowRight' && photos.length > 1) montrer(i + 1);
        else if (e.key === 'Tab') {
            var focusables = [btnFermer, btnPrec, btnSuiv].filter(function (b) { return !b.hidden; });
            var pos = focusables.indexOf(document.activeElement);
            e.preventDefault();
            var suivant = e.shiftKey ? pos - 1 : pos + 1;
            focusables[(suivant + focusables.length) % focusables.length].focus();
        }
    });
})();
