/* =====================================================
   IPP RENOVARE - Photos jointes à la demande de devis (contact.html)
   Règle : une demande ne doit jamais se perdre.
   1. Sans photo, la demande part comme avant : ce fichier ne touche à rien.
   2. Jusqu'à 3 photos, réduites sur l'appareil du visiteur avant l'envoi (la position GPS n'est pas gardée).
   3. Si l'envoi avec photos échoue, la demande repart aussitôt sans elles et la page « Merci » le dit.
   4. Si le visiteur quitte la page ou change d'application pendant l'envoi, le texte de sa demande part quand même.
   Sans JavaScript, le bloc reste caché : l'adresse e-mail est écrite sous le bouton d'envoi.
   ===================================================== */
document.addEventListener('DOMContentLoaded', function () {
    const formulaire = document.getElementById('formulaire-devis');
    const bloc = document.getElementById('bloc-photos');
    if (!formulaire || !bloc || !window.fetch || !window.AbortController || !HTMLCanvasElement.prototype.toBlob) return;

    const MAX = 3, COTE = 1600, POIDS = 600 * 1024;     // photos, pixels sur le grand côté, octets par photo
    const LECTURE = 15000, ENVOI = 45000, SECOURS = 10000;      // durées d'attente, en millisecondes
    const page = formulaire.getAttribute('action');
    const choix = bloc.querySelector('#choix-photos');
    const liste = bloc.querySelector('.photos-choisies');
    const etat = bloc.querySelector('.photos-etat');
    const bouton = formulaire.querySelector('button[type="submit"]');
    const texteBouton = bouton.textContent;
    const message = formulaire.querySelector('.formulaire-message');
    let photos = [], preparation = false, envoi = false, texteParti = false;

    // Les trois champs lus par l'hébergeur ne servent qu'à déclarer les photos : elles sont ajoutées à l'envoi
    formulaire.querySelectorAll('input[type="file"][name]').forEach(champ => { champ.disabled = true; });
    bloc.hidden = false;

    const pause = (duree) => new Promise(ok => setTimeout(ok, duree, null));
    const compte = () => photos.length > 1 ? photos.length + ' photos jointes à votre demande.' : photos.length ? 'Photo jointe à votre demande.' : '';

    // Pendant une préparation ou un envoi, on ne peut ni ajouter, ni retirer, ni envoyer une deuxième fois
    function regler() {
        const occupe = preparation || envoi;
        bouton.disabled = occupe;
        bouton.textContent = envoi ? 'Envoi en cours…' : texteBouton;
        choix.disabled = occupe || photos.length >= MAX;
        liste.querySelectorAll('button').forEach(b => { b.disabled = occupe; });
        bloc.classList.toggle('complet', photos.length >= MAX);
    }

    async function reduire(fichier) {
        const adresse = URL.createObjectURL(fichier);
        try {
            const image = new Image();
            image.src = adresse;
            await image.decode();
            const r = Math.min(1, COTE / Math.max(image.naturalWidth, image.naturalHeight));
            const toile = document.createElement('canvas');
            toile.width = Math.max(1, Math.round(image.naturalWidth * r));
            toile.height = Math.max(1, Math.round(image.naturalHeight * r));
            const c = toile.getContext('2d');
            c.fillStyle = '#fff';
            c.fillRect(0, 0, toile.width, toile.height);
            c.drawImage(image, 0, 0, toile.width, toile.height);
            let resultat = null;
            for (const qualite of [0.82, 0.7, 0.55, 0.4]) {
                resultat = await new Promise(ok => toile.toBlob(ok, 'image/jpeg', qualite));
                if (resultat && resultat.size <= POIDS) break;
            }
            return resultat;
        } catch (erreur) {
            return null;
        } finally {
            URL.revokeObjectURL(adresse);
        }
    }

    function montrer() {
        liste.textContent = '';
        photos.forEach((photo, i) => {
            const li = document.createElement('li'), vue = document.createElement('img'), retirer = document.createElement('button');
            vue.src = photo.vue;
            vue.alt = 'Photo ' + (i + 1);
            retirer.type = 'button';
            retirer.textContent = 'Retirer';
            retirer.setAttribute('aria-label', 'Retirer la photo ' + (i + 1));
            retirer.addEventListener('click', () => {
                URL.revokeObjectURL(photo.vue);
                photos.splice(i, 1);
                montrer();
                etat.textContent = compte() || 'Photo retirée.';
                (liste.querySelectorAll('button')[Math.min(i, photos.length - 1)] || choix).focus();
            });
            li.append(vue, retirer);
            liste.append(li);
        });
        regler();
    }

    choix.addEventListener('change', async () => {
        const fichiers = [...choix.files], auClavier = document.activeElement === choix;
        choix.value = '';
        if (!fichiers.length || preparation || envoi) return;
        preparation = true;
        regler();
        etat.textContent = 'Préparation des photos…';
        const remarques = [];
        for (const fichier of fichiers) {
            if (photos.length >= MAX) { remarques.push('3 photos au plus : envoyez-nous les autres par e-mail.'); break; }
            const blob = fichier.type.startsWith('image/') ? await Promise.race([reduire(fichier), pause(LECTURE)]) : null;
            if (blob) photos.push({ blob, vue: URL.createObjectURL(blob) });
            else remarques.push('« ' + fichier.name + ' » ne peut pas être jointe ici : envoyez-la par e-mail.');
        }
        preparation = false;
        montrer();
        etat.textContent = [compte(), ...remarques].filter(Boolean).join(' ');
        if (auClavier) (choix.disabled ? liste.querySelector('button') : choix).focus();
    });

    // Ajouté après la vérification des champs de script.js : si elle a arrêté l'envoi, on n'envoie rien
    formulaire.addEventListener('submit', async (e) => {
        if (preparation || envoi) { e.preventDefault(); return; }
        if (e.defaultPrevented || photos.length === 0) return;
        e.preventDefault();
        const demande = new FormData(formulaire);
        photos.forEach((photo, i) => demande.append('photo-' + (i + 1), photo.blob, 'photo-' + (i + 1) + '.jpg'));
        envoi = true;
        texteParti = false;
        regler();
        etat.textContent = 'Envoi des photos : gardez cette page ouverte un instant.';
        let partie = false;
        const arret = new AbortController(), minuterie = setTimeout(() => arret.abort(), ENVOI);
        try {
            partie = (await fetch(page, { method: 'POST', body: demande, signal: arret.signal })).ok;
        } catch (erreur) {
            partie = false;
        }
        clearTimeout(minuterie);
        if (!envoi) return;     // le visiteur a quitté la page entre-temps : le texte est déjà parti (voir plus bas)
        envoi = false;
        if (partie) {
            bouton.disabled = true;
            window.location.href = page;
        } else if (navigator.onLine === false) {
            regler();
            etat.textContent = compte();
            message.className = 'formulaire-message erreur';
            message.textContent = 'Pas de connexion internet. Votre texte et vos photos sont toujours là : réessayez dans un instant.';
            message.scrollIntoView({ block: 'center' });
        } else {
            // Envoi de secours, sans les photos, par le chemin habituel
            etat.textContent = 'Les photos ne passent pas : votre demande part sans elles.';
            bouton.disabled = true;
            formulaire.setAttribute('action', page + '#sans-photos');
            HTMLFormElement.prototype.submit.call(formulaire);
            setTimeout(remettre, SECOURS);      // le visiteur a arrêté le chargement : le bouton doit resservir
        }
    });

    // Le visiteur s'en va alors que les photos partent encore : on envoie au moins le texte (au pire, la demande arrive deux fois)
    function envoyerTexte() {
        if (!envoi || texteParti || !navigator.sendBeacon) return;
        texteParti = navigator.sendBeacon(page, new URLSearchParams(new FormData(formulaire)));
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') envoyerTexte(); });
    window.addEventListener('pagehide', () => { envoyerTexte(); envoi = false; });

    // Retour en arrière depuis la page « Merci » : tout est de nouveau utilisable, et l'avertissement ne reste pas collé à l'adresse
    function remettre() {
        formulaire.setAttribute('action', page);
        if (preparation || envoi) return;
        regler();
        etat.textContent = compte();
    }
    window.addEventListener('pageshow', remettre);
});
