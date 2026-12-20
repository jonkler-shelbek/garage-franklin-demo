/* Garage Franklin v0.4 : statut du moment (E05), voyants du tableau de bord, mouvement GSAP (E26, E30) : entrée en scène du premier écran, profondeur, relevé, plaque.
   La page est complète sans ce fichier : il ne fait qu'ajouter. */
(() => {
  'use strict';

  /* 1. Ouvert ou fermé, d'après les horaires habituels, à l'heure de Paris. */
  const PLAGES = { // minutes depuis minuit ; 1 = lundi … 5 = vendredi
    1: [[480, 750], [840, 1140]],
    2: [[480, 750], [840, 1140]],
    3: [[480, 750], [840, 1140]],
    4: [[480, 750], [840, 1140]],
    5: [[480, 750], [840, 1140]],
  };
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const NB = ' ';
  const heure = (m) => Math.floor(m / 60) + NB + 'h' + (m % 60 ? NB + String(m % 60).padStart(2, '0') : ''); // taste-skill-ignore : minutes d'une heure (9 h 05), pas une numérotation

  function maintenantParis(d) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Paris', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
    }).formatToParts(d);
    const v = (t) => parts.find((p) => p.type === t).value;
    return { jour: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(v('weekday')), min: Number(v('hour')) * 60 + Number(v('minute')) };
  }

  function statut({ jour, min }) {
    for (const [debut, fin] of PLAGES[jour] || []) {
      if (min >= debut && min < fin) return { ouvert: true, texte: 'Ouvert · jusqu’à ' + heure(fin) };
      if (min < debut) return { ouvert: false, texte: 'Fermé · ouvre à ' + heure(debut) };
    }
    for (let k = 1; k <= 7; k += 1) {
      const j = (jour + k) % 7;
      if (PLAGES[j]) return { ouvert: false, texte: 'Fermé · ouvre ' + JOURS[j] + ' à ' + heure(PLAGES[j][0][0]) };
    }
    return { ouvert: false, texte: 'Fermé' };
  }

  function afficherStatut() {
    const ici = maintenantParis(new Date());
    const s = statut(ici);
    // Sur la semaine dessinée de venir.html : le jour en cours, et l'heure s'il est entre 8 h et 19 h.
    document.querySelectorAll('[data-jour]').forEach((el) => {
      const auj = Number(el.dataset.jour) === ici.jour;
      el.classList.toggle('is-aujourdhui', auj);
      const piste = el.querySelector('.jour-piste');
      let m = piste.querySelector('.maintenant');
      if (auj && ici.min >= 480 && ici.min <= 1140) {
        if (!m) { m = document.createElement('span'); m.className = 'maintenant'; piste.appendChild(m); }
        m.style.left = (Math.min(21, Math.floor((ici.min - 480) / 30)) / 22) * 100 + '%'; // une diode par demi-heure
      } else if (m) m.remove();
    });
    document.querySelectorAll('[data-etat]').forEach((el) => {
      el.querySelector('[data-etat-texte]').textContent = s.texte;
      el.dataset.ouvert = s.ouvert ? 'oui' : 'non';
      el.hidden = false;
    });
  }
  afficherStatut();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) afficherStatut(); });
  setInterval(afficherStatut, 60000);

  /* 2. Les voyants du tableau de bord (entretien.html). Sans script : la liste complète, chaque voyant et sa phrase.
     Avec : chaque voyant devient un bouton, sa phrase s'affiche sous le tableau. */
  const calme = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tableau = document.querySelector('[data-voyants]');
  if (tableau) {
    const ecran = document.querySelector('[data-voyant-texte]');
    const boutons = [...tableau.querySelectorAll('li')].map((li) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'voyant';
      b.setAttribute('aria-controls', 'voyant-texte');
      b.dataset.texte = li.querySelector('p').textContent;
      li.querySelector('p').remove();
      while (li.firstChild) b.appendChild(li.firstChild);
      li.appendChild(b);
      return b;
    });
    const choisir = (b) => {
      boutons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      ecran.textContent = b.dataset.texte;
    };
    boutons.forEach((b) => b.addEventListener('click', () => choisir(b)));
    tableau.classList.add('is-tableau');
    ecran.hidden = false;
    choisir(boutons[0]);
    // Au contact, tous les voyants s'allument puis s'éteignent, comme dans la voiture : une fois, quand le tableau entre à l'écran.
    if ('IntersectionObserver' in window && !calme.matches) {
      tableau.classList.add('is-eteint');
      const io = new IntersectionObserver((e) => {
        if (!e.some((x) => x.isIntersecting)) return;
        io.disconnect();
        tableau.classList.replace('is-eteint', 'is-contact');
        setTimeout(() => tableau.classList.remove('is-contact'), 900);
      }, { threshold: 0.6 });
      io.observe(tableau);
    }
  }

  /* 3. Mouvement (GSAP). Rien n'est caché avant que GSAP ne soit là ; sans lui, la page est déjà complète. */
  const gsap = window.gsap;
  if (!gsap) return;
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // Filet : si l'onglet est gelé ou mis en arrière-plan pendant l'entrée, on pose l'état final au retour.
    const intro = [];
    const finir = () => intro.forEach((t) => t.progress(1));
    const auRetour = () => { if (!document.hidden) finir(); };
    document.addEventListener('visibilitychange', auRetour);
    document.addEventListener('resume', finir);
    const filet = setTimeout(finir, 1200);
    // Entrée en scène (0,7 s en tout, une fois) : photo, panneau et boutons, titre, écran.
    // La photo se découvre (500 ms : marge sous les 600 ms d'E30 quand le décodage de l'image ralentit) par un masque diagonal qui suit l'angle de la bande de sécurité, en se resserrant.
    intro.push(gsap.fromTo('[data-reveal]', { clipPath: 'polygon(0% 0%, 0% 0%, -12% 100%, -12% 100%)' }, { clipPath: 'polygon(0% 0%, 112% 0%, 100% 100%, -12% 100%)', duration: 0.5, ease: 'expo.out', clearProps: 'clipPath' }));
    intro.push(gsap.from('[data-reveal] img, [data-reveal] > svg', { scale: 1.14, duration: 0.5, ease: 'power2.out', clearProps: 'scale' }));
    // Le panneau bleu se déplie de gauche à droite, le titre monte ligne à ligne dans son masque (28 px au plus).
    // Chaque élément a fini 600 ms au plus après le chargement, état de départ compris (E30).
    intro.push(gsap.fromTo('[data-panneau]', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.45, delay: 0.08, ease: 'expo.out', clearProps: 'clipPath' }));
    intro.push(gsap.from('[data-titre] .ligne-h1 > span', { y: 28, opacity: 0, duration: 0.44, delay: 0.08, ease: 'power3.out', stagger: 0.08, clearProps: 'transform,opacity' }));
    intro.push(gsap.from('.une-panneau [data-suite]:not(.une-actions)', { y: 16, opacity: 0, duration: 0.38, delay: 0.2, ease: 'power3.out', clearProps: 'transform,opacity' }));
    // L'écran de diagnostic s'allume : son contour passe à l'orange puis s'éteint ; les lectures ne disparaissent jamais.
    intro.push(gsap.from('[data-fiche]', { boxShadow: 'inset 0 0 0 2px rgba(255, 107, 26, 1), 0 0 28px -4px rgba(255, 107, 26, 0.7)', immediateRender: false, duration: 0.45, delay: 0.4, ease: 'power2.out', clearProps: 'boxShadow' }));
    intro.push(gsap.from('[data-cases] i', { '--p': '0%', duration: 0.2, ease: 'power2.out', stagger: 0.04, delay: 0.25, clearProps: '--p' }));
    intro.push(gsap.from('.une .etat-texte', { scale: 1.35, rotation: -9, duration: 0.28, delay: 0.3, ease: 'back.out(2.2)', clearProps: 'transform' }));
    // Les boutons arrivent avec le panneau qui se déplie : aucun mouvement propre, cliquables dès le départ.

    // Profondeur, ordinateur seulement : la photo suit le pointeur (10 px au plus) et le défilement (24 px au plus, dans son cadre).
    const scene = document.querySelector('.une');
    const fond = document.querySelector('[data-reveal] img, [data-reveal] > svg');
    const ordi = window.matchMedia('(min-width: 1080px) and (hover: hover) and (pointer: fine)');
    if (scene && fond && ordi.matches) {
      const panneau = scene.querySelector('[data-panneau]');
      const fx = gsap.quickTo(fond, 'x', { duration: 0.6, ease: 'power3.out' });
      const fy = gsap.quickTo(fond, 'y', { duration: 0.6, ease: 'power3.out' });
      const px = panneau && gsap.quickTo(panneau, 'x', { duration: 0.6, ease: 'power3.out' });
      // la profondeur ne commence qu'après l'entrée en scène : la séquence reste sous 1,2 s (E30)
      const pret = performance.now() + 1200;
      scene.addEventListener('pointermove', (e) => {
        if (performance.now() < pret) return;
        const r = scene.getBoundingClientRect();
        const dx = (e.clientX - r.left) / r.width - 0.5;
        const dy = (e.clientY - r.top) / r.height - 0.5;
        fx(dx * -20); fy(dy * -12);
        if (px) px(dx * 8);
      });
      scene.addEventListener('pointerleave', () => { fx(0); fy(0); if (px) px(0); });
      const ST = window.ScrollTrigger;
      if (ST) {
        gsap.registerPlugin(ST);
        // le cadre de la photo glisse moins vite que la page : la photo s'enfonce de 24 px pendant que le premier écran sort
        // yPercent : se compose avec le x/y du pointeur sans l'écraser
        gsap.to(fond, { yPercent: () => 2400 / fond.offsetHeight, ease: 'none', scrollTrigger: { trigger: scene, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true } });
      }
    }
    const compter = (el, duration, delay) => {
      const v = { n: 0 };
      const ecrire = () => { el.textContent = v.n.toFixed(1).replace('.', ','); };
      ecrire();
      intro.push(gsap.to(v, { n: 4.9, duration, delay, ease: 'power3.out', onUpdate: ecrire }));
    };

    const nettoyer = () => { clearTimeout(filet); document.removeEventListener('visibilitychange', auRetour); document.removeEventListener('resume', finir); };
    if (!('IntersectionObserver' in window)) return nettoyer;
    // Chaque section : titre, texte, image, décalés de 70 ms, une seule fois, quand elle entre à l'écran.
    const groupes = [...document.querySelectorAll('[data-entree]')].filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.92);
    // une figure et un bloc cliquable (.porte) bougent d'un bloc : un transform sur la plaque enfermerait le lien étiré
    // dans la plaque pendant l'entrée (photo non cliquable) ; un groupe de texte bouge partie par partie
    const parts = (el) => (el.children.length > 1 && !el.matches('figure, .porte') ? [...el.children] : el);
    groupes.forEach((el) => gsap.set(parts(el), { opacity: 0, y: 16 }));
    const io = new IntersectionObserver((entrees) => {
      entrees.forEach((x) => {
        if (!x.isIntersecting) return;
        io.unobserve(x.target);
        intro.push(gsap.to(parts(x.target), { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out', stagger: { amount: 0.21 }, overwrite: true, clearProps: 'opacity,transform' }));
        // Les photos se découvrent de bas en haut, comme un pont qui monte, et se resserrent (600 ms au plus, E30)
        const photos = x.target.matches('.ordre-photo, .faq-photo') ? [x.target] : x.target.querySelectorAll('.ordre-photo, .faq-photo');
        if (photos.length) {
          intro.push(gsap.fromTo(photos, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'expo.out', stagger: 0.08, clearProps: 'clipPath' }));
          intro.push(gsap.from([...photos].map((f) => f.querySelector('img')), { scale: 1.14, duration: 0.6, ease: 'power3.out', stagger: 0.08, clearProps: 'transform' }));
        }
        // Les grands numéros glissent de 20 px ; le relevé sort de l'imprimante ; la plaque se pose.
        const nums = x.target.querySelectorAll('.ordre-num');
        if (nums.length) intro.push(gsap.from(nums, { y: 20, opacity: 0, duration: 0.5, delay: 0.1, ease: 'power3.out', clearProps: 'transform,opacity' }));
        const ticket = x.target.querySelector('.ticket');
        if (ticket) intro.push(gsap.fromTo(ticket, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'power2.out', clearProps: 'clipPath' }));
        const plaque = x.target.querySelector('.plaque');
        if (plaque) intro.push(gsap.from(plaque.children, { scale: 1.04, rotation: -2, duration: 0.4, ease: 'back.out(1.6)', stagger: 0.08, clearProps: 'transform' }));
        const plages = x.target.querySelectorAll('.plage');
        if (plages.length) intro.push(gsap.fromTo(plages, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.35, stagger: 0.02, ease: 'power2.out', clearProps: 'clipPath' })); // E30 : séquence de 0,53 s
        const note = x.target.querySelector('.avis-chiffre [data-note]');
        if (!note) return;
        // Grande note : elle compte jusqu'à 4,9 pendant que les barres se remplissent (E30 : 600 ms au plus par élément).
        compter(note, 0.55, 0);
        intro.push(gsap.from(x.target.querySelectorAll('.barre i'), { scaleX: 0, duration: 0.5, delay: 0.1, stagger: 0.03, ease: 'power3.out', clearProps: 'transform' }));
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    groupes.forEach((el) => io.observe(el));
    return () => { io.disconnect(); nettoyer(); };
  });

  /* 4. Retours au geste : icône floutée pendant qu'elle change, bas de page qui résiste puis revient. */
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const coupe = new AbortController();
    const ecoute = { signal: coupe.signal };
    document.querySelectorAll('.faq summary').forEach((s) => s.addEventListener('click', () => {
      gsap.fromTo(s.querySelector('.ico'), { filter: 'blur(3px)', opacity: 0.5 }, { filter: 'blur(0px)', opacity: 1, duration: 0.24, ease: 'power2.out', overwrite: true, clearProps: 'filter,opacity' });
    }, ecoute));

    // Bouts de page élastiques, à la molette et au pavé tactile (au doigt, le téléphone le fait déjà).
    // La page suit le geste image par image, de moins en moins ; dès qu'il cesse, elle revient sans dépasser.
    const MAX = 24; // E30 : jamais plus de 28 px de déplacement
    const fixes = document.querySelectorAll('main, .pied');
    const toutes = document.querySelectorAll('.demo, .tete, main, .pied');
    let tire = 0; // ce que le geste demande : positif en bas, négatif en haut
    let pose = 0; // ce qui est affiché
    let dernier = 0;
    let actif = false;
    const suivre = (t, dt) => {
      const s = Math.min(dt, 50) / 1000;
      tire *= Math.exp(-s * (performance.now() - dernier < 70 ? 3 : 11));
      pose += (tire - pose) * (1 - Math.exp(-s * 28));
      if (Math.abs(pose) < 0.3 && Math.abs(tire) < 0.3) {
        tire = 0; pose = 0; actif = false;
        gsap.ticker.remove(suivre); gsap.set(toutes, { clearProps: 'transform' });
        return;
      }
      gsap.set(pose < 0 ? toutes : fixes, { y: -pose });
    };
    window.addEventListener('wheel', (e) => {
      if (e.ctrlKey || !e.deltaY) return;
      const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      const bas = d > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const haut = d < 0 && window.scrollY <= 0;
      if (!bas && !haut && !tire) return;
      dernier = performance.now();
      if (bas || haut) tire += d * 0.45 * (1 - Math.min(1, Math.abs(tire) / MAX));
      else tire = Math.sign(tire) * Math.max(0, Math.abs(tire) - Math.abs(d)); // on repart dans l'autre sens
      tire = Math.max(-MAX, Math.min(MAX, tire)); // borne stricte, quel que soit le geste
      if (!actif) { actif = true; gsap.ticker.add(suivre); }
    }, { passive: true, signal: coupe.signal });
    return () => { coupe.abort(); gsap.ticker.remove(suivre); gsap.set(toutes, { clearProps: 'transform' }); };
  });
})();
