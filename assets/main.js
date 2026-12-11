/* ============================================================
   Portfolio V3 – Frontend-Logik
   Datenquelle: data/manifest.js (window.PORTFOLIO), erzeugt von
   manifest-erzeugen.mjs. Jedes Bild ist ein Objekt:
     k = Daumen (Contact Sheet), m = Mittel (Slideshows),
     v = Voll (Lightbox), b/h = Breite/Höhe in Pixeln.

   Contact-Sheet-Regel: Querformatbilder füllen das Projekt-Format
   (16/9 oder 3/2) als Cover. Hochkantbilder werden mittig in
   voller Kachelhöhe gezeigt, flankiert von Fortsetzungen des
   gleichen Bildes, die zu den Seiten leicht ausblenden.
   In der Lightbox ist jedes Bild immer aufrecht und unbeschnitten.
   ============================================================ */

const PORTFOLIO = window.PORTFOLIO;

/* ------------------------------------------------------------
   Große Slideshow im "Schiebe-Stil" (Hero / Intro):
   - Vorwärts: das neue Bild legt sich von rechts über das alte
   - Rückwärts: das oberste Bild schiebt nach rechts raus
   ------------------------------------------------------------ */
const SLIDE_DAUER_MS = 900;

function baueSlideshow(container, bilder, dauerMs = 6000) {
    const slides = bilder.map((bild) => {
        /* Mittel-Version für die große Slideshow */
        if (bild.b && bild.h && bild.h > bild.b) {
            /* Hochkant: Bild in voller Hero-Hoehe zeigen, die Seiten
               mit beschnittenen Kopien fuellen (wie die Filmstreifen-
               kacheln). Der Schleier liegt per CSS ueber der Kopien-
               ebene, die Wiederholung uebernimmt background-repeat. */
            const sld = document.createElement('div');
            sld.className = 'slide';
            const kopien = document.createElement('div');
            kopien.className = 'slide-kopien';
            kopien.style.backgroundImage =
                'url("' + bild.k.replace(/"/g, '%22') + '")';
            sld.appendChild(kopien);
            const mitte = document.createElement('img');
            mitte.src = bild.m;
            mitte.alt = '';
            mitte.className = 'slide-mitte';
            sld.appendChild(mitte);
            container.appendChild(sld);
            return sld;
        }
        const img = document.createElement('img');
        img.src = bild.m;
        img.alt = '';
        img.className = 'slide';
        container.appendChild(img);
        return img;
    });

    if (slides.length < 2) return () => {};

    let index = 0;
    let normalisieren = null;
    slides[0].style.zIndex = 2;

    function wechsle(richtung) {
        const von = slides[index];
        index = (index + richtung + slides.length) % slides.length;
        const zu = slides[index];

        if (normalisieren) { clearTimeout(normalisieren); normalisieren = null; }

        if (richtung > 0) {
            zu.style.transition = 'none';
            zu.style.transform = 'translateX(100%)';
            zu.style.zIndex = 3;
            von.style.zIndex = 2;
            void zu.offsetWidth;
            zu.style.transition = 'transform ' + SLIDE_DAUER_MS + 'ms cubic-bezier(0.4, 0, 0.2, 1)';
            zu.style.transform = 'translateX(0)';
        } else {
            zu.style.transition = 'none';
            zu.style.transform = 'translateX(0)';
            zu.style.zIndex = 2;
            von.style.zIndex = 3;
            void von.offsetWidth;
            von.style.transition = 'transform ' + SLIDE_DAUER_MS + 'ms cubic-bezier(0.4, 0, 0.2, 1)';
            von.style.transform = 'translateX(100%)';
        }

        normalisieren = setTimeout(() => {
            slides.forEach((s, i) => {
                s.style.transition = 'none';
                s.style.transform = 'translateX(0)';
                s.style.zIndex = (i === index) ? 2 : 1;
            });
            normalisieren = null;
        }, SLIDE_DAUER_MS + 60);
    }

    let timer = setInterval(() => wechsle(1), dauerMs);

    function neuStarten() {
        clearInterval(timer);
        timer = setInterval(() => wechsle(1), dauerMs);
    }

    const zoneLinks = document.createElement('div');
    zoneLinks.className = 'nav-zone nav-links';
    zoneLinks.addEventListener('click', () => { wechsle(-1); neuStarten(); });

    const zoneRechts = document.createElement('div');
    zoneRechts.className = 'nav-zone nav-rechts';
    zoneRechts.addEventListener('click', () => { wechsle(1); neuStarten(); });

    container.appendChild(zoneLinks);
    container.appendChild(zoneRechts);

    return () => clearInterval(timer);
}

/* ------------------------------------------------------------
   Mini-Slideshow in einer Contact-Sheet-Kachel (Hover),
   weicher Crossfade mit den Daumen-Versionen.
   ------------------------------------------------------------ */
function starteMiniSlideshow(bildContainer, bilder) {
    const minis = bilder.map((bild, i) => {
        const img = document.createElement('img');
        img.src = bild.k; /* Daumen-Version für die kleine Kachel */
        img.alt = '';
        img.className = 'mini' + (i === 0 ? ' aktiv' : '');
        bildContainer.appendChild(img);
        return img;
    });

    let index = 0;
    const timer = setInterval(() => {
        minis[index].classList.remove('aktiv');
        index = (index + 1) % minis.length;
        minis[index].classList.add('aktiv');
    }, 1100);

    return () => {
        clearInterval(timer);
        minis.forEach(m => m.remove());
    };
}

/* ------------------------------------------------------------
   Auto-Scroll: Beim ersten Runterscrollen vom Hero springt die
   Seite sanft unter die Slideshow (einmal pro Seitenaufruf).
   Der Scroll-Hinweis blendet sich danach aus.
   ------------------------------------------------------------ */
function initAutoScroll() {
    let hatGescrollt = false;
    const hinweis = document.querySelector('.scroll-hinweis');
    window.addEventListener('wheel', (e) => {
        if (!hatGescrollt && window.scrollY < 10 && e.deltaY > 10) {
            hatGescrollt = true;
            if (hinweis) hinweis.classList.add('versteckt');
            document.getElementById('inhalt').scrollIntoView({ behavior: 'smooth' });
        }
    }, { passive: true });
}

/* ------------------------------------------------------------
   Lightbox:
   - Klick am linken Bildschirmrand  -> vorheriges Bild
   - Klick am rechten Bildschirmrand -> nächstes Bild
   - Klick überall sonst             -> Lightbox schließen
   - Pfeiltasten + Escape funktionieren ebenfalls
   ------------------------------------------------------------ */
const lightbox = {
    el: null,
    img: null,
    zaehler: null,
    bilder: [],
    index: 0,
};

function initLightbox() {
    lightbox.el = document.getElementById('lightbox');
    if (!lightbox.el) return; /* Textseiten ohne Lightbox */
    lightbox.img = document.getElementById('lightbox-bild');
    lightbox.zaehler = document.getElementById('lightbox-zaehler');

    /* Seitenränder blättern, jeder andere Klick schließt */
    document.querySelector('.lb-zone.links').addEventListener('click', (e) => {
        e.stopPropagation();
        wechsleLightbox(-1);
    });
    document.querySelector('.lb-zone.rechts').addEventListener('click', (e) => {
        e.stopPropagation();
        wechsleLightbox(1);
    });
    lightbox.el.addEventListener('click', schliesseLightbox);

    document.addEventListener('keydown', (e) => {
        if (lightbox.el.hidden) return;
        if (e.key === 'Escape') schliesseLightbox();
        if (e.key === 'ArrowLeft') wechsleLightbox(-1);
        if (e.key === 'ArrowRight') wechsleLightbox(1);
    });
}

function oeffneLightbox(bilder, index) {
    lightbox.bilder = bilder;
    lightbox.index = index;
    lightbox.el.hidden = false;
    requestAnimationFrame(() => lightbox.el.classList.add('offen'));
    document.body.style.overflow = 'hidden';
    zeigeLightboxBild();
}

function schliesseLightbox() {
    lightbox.el.classList.remove('offen');
    lightbox.el.hidden = true;
    document.body.style.overflow = '';
}

function wechsleLightbox(richtung) {
    const n = lightbox.bilder.length;
    lightbox.index = (lightbox.index + richtung + n) % n;
    zeigeLightboxBild();
}

function zeigeLightboxBild() {
    const bild = lightbox.bilder[lightbox.index];
    lightbox.img.src = bild.m; /* größte vorhandene Version für die Lightbox */
    lightbox.zaehler.textContent =
        (lightbox.index + 1) + ' / ' + lightbox.bilder.length;
}

/* ------------------------------------------------------------
   Landingpage
   ------------------------------------------------------------ */
function initLanding() {
    baueSlideshow(document.getElementById('hero-slides'), PORTFOLIO.landing.slideshow);

    const einleitung = document.getElementById('einleitung');
    einleitung.innerHTML = `
        <h1>${PORTFOLIO.landing.titel}</h1>
        <span class="meta">${PORTFOLIO.landing.untertitel}</span>
        <p>${PORTFOLIO.landing.text}</p>
    `;

    const raster = document.getElementById('contact-sheet');
    PORTFOLIO.projekte.forEach(p => raster.appendChild(baueProjektKachel(p)));
    baueRasterlinien(raster);
}

function baueProjektKachel(projekt) {
    const karte = document.createElement('a');
    karte.className = 'karte';
    karte.href = 'projekt.html?p=' + encodeURIComponent(projekt.slug);

    const bildContainer = document.createElement('div');
    bildContainer.className = 'karte-bild';
    if (projekt.format) bildContainer.style.aspectRatio = projekt.format;

    const cover = document.createElement('img');
    cover.src = projekt.cover; /* Daumen-Version */
    cover.alt = projekt.titel;
    bildContainer.appendChild(cover);
    karte.appendChild(bildContainer);

    let aufraeumen = null;
    karte.addEventListener('mouseenter', () => {
        if (!aufraeumen) aufraeumen = starteMiniSlideshow(bildContainer, projekt.slideshow);
    });
    karte.addEventListener('mouseleave', () => {
        if (aufraeumen) { aufraeumen(); aufraeumen = null; }
    });

    projekt.slideshow.forEach(bild => { new Image().src = bild.k; });

    const info = document.createElement('div');
    info.className = 'karte-info';
    info.innerHTML = `<span>${projekt.titel}</span><span>${projekt.datum}</span>`;
    karte.appendChild(info);

    return karte;
}

/* ------------------------------------------------------------
   Projektseite
   ------------------------------------------------------------ */
function istHochkant(bild) {
    return !!(bild.b && bild.h && bild.b < bild.h);
}

function formatZahl(format) {
    const teile = String(format || '3/2').split('/').map(Number);
    return teile.length === 2 && teile[1] ? teile[0] / teile[1] : 1.5;
}

function initProjekt() {
    const slug = new URLSearchParams(location.search).get('p');
    const p = PORTFOLIO.projekte.find(x => x.slug === slug) || PORTFOLIO.projekte[0];
    if (!p) return;

    document.title = 'L.v.M | ' + p.titel;

    baueSlideshow(document.getElementById('hero-slides'), p.slideshow);

    document.getElementById('proj-titel').textContent = p.titel;
    document.getElementById('proj-meta').textContent =
        p.datum + (p.auftraggeber ? '  ·  ' + p.auftraggeber : '');
    document.getElementById('proj-text').textContent = p.text;

    const raster = document.getElementById('foto-raster');
    const hmRaster = document.getElementById('hm-raster');
    const alleBilder = [];

    p.bilder.forEach(bild => raster.appendChild(baueFotoKachel(p, bild, alleBilder)));
    alleBilder.push(...p.bilder);

    if (p.hm && p.hm.length) {
        p.hm.forEach(bild => hmRaster.appendChild(baueFotoKachel(p, bild, alleBilder)));
        alleBilder.push(...p.hm);
        document.getElementById('hm-block').classList.add('sichtbar');
    }

    baueRasterlinien(raster);
    if (p.hm && p.hm.length) {
        baueRasterlinien(hmRaster);
        /* Auf-/Zuklappen des +-Abschnitts als resize melden, damit
           die Linien nachziehen; unsichtbar gezeichnet wird nicht
           (siehe baueRasterlinien). */
        const hmDetails = hmRaster.closest('details');
        if (hmDetails) {
            hmDetails.addEventListener('toggle', () => {
                window.dispatchEvent(new Event('resize'));
            });
        }
    }

    initProjektNav(p);
}

/* ------------------------------------------------------------
   Projekt-Navigation (unten Mitte): gefüllter Kreis = das
   aktuelle Projekt, kleinere Punkte links und rechts springen
   direkt zum vorherigen bzw. nächsten Projekt (nur wenn
   vorhanden). Erscheint erst unter dem Hero, wie der
   Theme-Schalter.
   ------------------------------------------------------------ */
function initProjektNav(p) {
    const index = PORTFOLIO.projekte.indexOf(p);
    if (index < 0) return;

    const navi = document.createElement('nav');
    navi.className = 'projekt-navi';
    navi.setAttribute('aria-label', 'Projektnavigation');

    /* kleiner Punkt mit Sprung zum Projekt, nur wenn es existiert */
    const sprung = (projekt, klasse) => {
        if (!projekt) return;
        const punkt = document.createElement('a');
        punkt.className = 'punkt ' + klasse;
        punkt.href = 'projekt.html?p=' + encodeURIComponent(projekt.slug);
        punkt.title = projekt.titel;
        navi.appendChild(punkt);
    };

    sprung(PORTFOLIO.projekte[index - 1], 'links');

    const aktuell = document.createElement('div');
    aktuell.className = 'punkt aktuell';
    aktuell.setAttribute('aria-hidden', 'true');
    navi.appendChild(aktuell);

    sprung(PORTFOLIO.projekte[index + 1], 'rechts');
    document.body.appendChild(navi);

    /* erst zeigen, wenn der Hero weit genug durchgescrollt ist */
    const hero = document.querySelector('.hero');
    const pruefen = () => {
        const schwelle = hero.offsetTop + hero.offsetHeight - window.innerHeight * 0.75;
        navi.classList.toggle('sichtbar', window.scrollY > schwelle);
    };
    window.addEventListener('scroll', pruefen, { passive: true });
    pruefen();
}

/* Hellgraue Rasterlinien hinter dem Contact Sheet: obere und
   untere Kante jeder Zeile, laufend über die gesamte Bild-
   schirmbreite. Weil alle Karten einer Zeile auf gleiche Höhe
   gestreckt werden (siehe style.css), gibt es pro Zeile
   genau eine Linie. Die Ebene liegt hinter allen Kacheln,
   sichtbar ist sie nur, wo kein Bild liegt. */
function baueRasterlinien(raster) {
    const linien = document.createElement('div');
    linien.className = 'raster-linien';
    document.body.appendChild(linien);

    const zeichnen = () => {
        linien.innerHTML = '';
        /* Zugeklappter +-Abschnitt: der Browser blendet den Inhalt
           aus, aber je nach Browser (Chrome: content-visibility)
           bleibt das Raster trotzdem messbar und die Kanten lägen
           an falscher Stelle. Den Klappzustand deshalb direkt
           prüfen; oben werden alte Linien immer gelöscht. */
        const klapp = raster.closest('details');
        if (klapp && !klapp.open) return;
        if (!raster.offsetParent) return;
        const bilder = raster.querySelectorAll('.karte-bild');
        if (!bilder.length) return;

        /* Bildkanten sammeln; pixelgleiche Kanten verschmelzen */
        const kanten = new Set();
        bilder.forEach(bild => {
            const r = bild.getBoundingClientRect();
            kanten.add(Math.round(r.top + window.scrollY));
            kanten.add(Math.round(r.bottom + window.scrollY));
        });

        [...kanten].sort((a, b) => a - b).forEach(y => {
            const l = document.createElement('div');
            l.className = 'linie-waagerecht';
            l.style.top = y + 'px';
            linien.appendChild(l);
        });
    };

    zeichnen();
    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(zeichnen).observe(raster);
    }
    window.addEventListener('resize', zeichnen);
    window.addEventListener('load', zeichnen);
}

/* Eine Kachel im Contact Sheet */
function baueFotoKachel(projekt, bild, alleBilder) {
    const karte = document.createElement('div');
    karte.className = 'karte';

    const bildContainer = document.createElement('div');
    bildContainer.className = 'karte-bild';
    bildContainer.style.aspectRatio = projekt.format || '3/2';

    /* Focus-Bild-Rahmen (nur für Hochkant, siehe unten) */
    let clip = null;

    if (istHochkant(bild) && Math.floor(formatZahl(projekt.format) / (bild.b / bild.h)) >= 2) {
        /* Filmstreifen mit exakter Breitenfüllung:
           1. Kopienanzahl T = floor(Kachelverhältnis / Bildverhältnis):
              der Streifen endet bei voller Bildhöhe so knapp wie
              möglich VOR den Kachelrändern (T >= 2, sonst Cover wie
              bei Querformat).
           2. Dann werden Fokus UND Kopien gemeinsam hochskaliert,
              bis die Breite perfekt füllt:
              - T ungerade: äußere Kopien enden exakt am Rand.
              - T gerade:   äußere Kopien enden mit ihrer Mitte am Rand.
              Folge: alle Bilder ragen oben und unten etwas über die
              Kachel hinaus und werden dort beschnitten (gewollt). */
        bildContainer.classList.add('streifen');

        /* Entscheidungsregel (minimiert den Zuschnitt):
           - ceil(q) UNGERADE und Restbruchteil >= 0.5:
             Volle Höhe halten. Der Streifen schießt um höchstens
             25% einer Kopienbreite pro Seite über und wird seitlich
             beschnitten. Das Fokus-Bild bleibt komplett sichtbar.
           - sonst (inkl. Restbruchteil < 0.5, ganzzahligem q ohne
             jeden Beschnitt und geradem ceil(q)):
             Verbund so skalieren, dass die Breite exakt füllt,
             oben und unten wird beschnitten. */
        const rBild = bild.b / bild.h;
        const q = formatZahl(projekt.format) / rBild;
        const T = Math.floor(q);
        const frac = q - T;
        const volleHoehe = (T % 2 === 0) && (frac >= 0.5);

        const breite = volleHoehe ? (100 / q) : (100 / T); /* % der Kachelbreite */
        const hoehe = volleHoehe ? 100 : (100 * q / T);    /* % der Kachelhöhe */

        const kopieHinzufuegen = (zentrumProzent) => {
            const kopie = document.createElement('img');
            kopie.src = bild.k;
            kopie.alt = '';
            kopie.className = 'kopie';
            kopie.style.width = breite + '%';
            kopie.style.height = hoehe + '%';
            kopie.style.left = zentrumProzent + '%';
            bildContainer.appendChild(kopie);
        };

        if (volleHoehe) {
            /* Ungerade Anzahl ganzer Kopien, symmetrisch um die Mitte;
               der seitliche Überlauf wird vom Rahmen beschnitten */
            const a = T / 2;
            for (let j = 1; j <= a; j++) {
                kopieHinzufuegen(50 + j * breite);
                kopieHinzufuegen(50 - j * breite);
            }
        } else if (T % 2 === 1) {
            /* ungerade: ganze Kopien, die exakt am Rand aufhören */
            const a = (T - 1) / 2;
            for (let j = 1; j <= a; j++) {
                kopieHinzufuegen(50 + j * breite);
                kopieHinzufuegen(50 - j * breite);
            }
        } else {
            /* gerade: ganze Kopien plus Halb-Kopien, deren Mitte
               exakt am Kachelrand liegt */
            const a = T / 2 - 1;
            for (let j = 1; j <= a; j++) {
                kopieHinzufuegen(50 + j * breite);
                kopieHinzufuegen(50 - j * breite);
            }
            kopieHinzufuegen(0);
            kopieHinzufuegen(100);
        }

        /* Focus-Bild: gleiche Größe wie die Kopien, liegt in einem
           eigenen Clip-Rahmen über der Kachel, damit es beim Hover
           zoomen kann, ohne die Kachel zu skalieren */
        clip = document.createElement('div');
        clip.className = 'mitte-clip';

        const mitte = document.createElement('img');
        mitte.src = bild.k;
        mitte.alt = '';
        mitte.className = 'mitte';
        mitte.style.width = breite + '%';
        mitte.style.height = hoehe + '%';
        clip.appendChild(mitte);
    } else {
        /* Querformat: Cover-Beschnitt ins Projekt-Format */
        const img = document.createElement('img');
        img.src = bild.k;
        img.alt = '';
        bildContainer.appendChild(img);
    }

    karte.appendChild(bildContainer);
    /* Focus-Bild NACH dem Kopien-Rahmen anhängen, damit es im
       Normalzustand sichtbar über ihm liegt */
    if (clip) karte.appendChild(clip);

    karte.addEventListener('click', () => {
        oeffneLightbox(alleBilder, alleBilder.indexOf(bild));
    });

    return karte;
}

/* ------------------------------------------------------------
   Theme-Schalter: kleiner Kippschalter unten rechts. Das
   Farbschema selbst (Standard: Browser-Präferenz) wird schon
   im <head> festgelegt, hier wird nur getoggelt und in
   localStorage gespeichert. Sichtbar erst unter dem Hero.
   ------------------------------------------------------------ */
function initThemenSchalter() {
    const schalter = document.createElement('button');
    schalter.className = 'thema-schalter';
    schalter.type = 'button';
    schalter.setAttribute('aria-label', 'Farbschema wechseln');

    const knopf = document.createElement('span');
    knopf.className = 'knopf';
    schalter.appendChild(knopf);
    document.body.appendChild(schalter);

    schalter.addEventListener('click', () => {
        const neu = document.documentElement.dataset.thema === 'dunkel' ? 'hell' : 'dunkel';
        document.documentElement.dataset.thema = neu;
        try { localStorage.setItem('thema', neu); } catch (e) {}
    });

    /* erst zeigen, wenn der Hero weit genug durchgescrollt ist,
       damit er die Slideshow nicht stört; Textseiten ohne Hero
       zeigen den Schalter sofort */
    const hero = document.querySelector('.hero');
    if (!hero) {
        schalter.classList.add('sichtbar');
        return;
    }
    const pruefen = () => {
        const schwelle = hero.offsetTop + hero.offsetHeight - window.innerHeight * 0.75;
        schalter.classList.toggle('sichtbar', window.scrollY > schwelle);
    };
    window.addEventListener('scroll', pruefen, { passive: true });
    pruefen();
}

/* ------------------------------------------------------------
   Scrollleiste
   Die native Leiste ist per CSS ausgeblendet (sie reserviert
   sonst dauerhaft einen hellen Streifen am rechten Rand).
   Stattdessen schwebt eine dünne Bar über dem Inhalt:
   sichtbar nur kurz nach dem Scrollen, ziehbar per Drag.
   ------------------------------------------------------------ */
function initScrollLeiste() {
    const daumen = document.createElement('div');
    daumen.className = 'scroll-daumen';
    document.body.appendChild(daumen);

    let timer = null;
    let gezogen = false;

    /* Position und Länge an den Scrollstand anpassen.
       'aktiv' schaltet die unsichtbare Greiffläche scharf,
       sobald die Seite überhaupt scrollbar ist. */
    function aktualisiere() {
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        if (max <= 4) {
            daumen.classList.remove('aktiv', 'sichtbar');
            return false;
        }
        daumen.classList.add('aktiv');
        const anteil = Math.min(1, Math.max(0, window.scrollY / max));
        const hoehe = Math.max(36, window.innerHeight * window.innerHeight / doc.scrollHeight);
        daumen.style.height = hoehe + 'px';
        daumen.style.transform =
            'translateY(' + (anteil * (window.innerHeight - hoehe)) + 'px)';
        return true;
    }

    /* kurz zeigen, nach einer Ruhepause wieder ausblenden */
    function zeige() {
        if (gezogen) return;
        daumen.classList.add('sichtbar');
        clearTimeout(timer);
        timer = setTimeout(() => daumen.classList.remove('sichtbar'), 900);
    }

    /* Bar lassen sich ziehen: gedrückt halten und bewegen */
    daumen.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        daumen.setPointerCapture(e.pointerId);
        daumen.classList.add('gezogen');
        gezogen = true;
        const startY = e.clientY;
        const startScroll = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const strecke = Math.max(1, window.innerHeight - daumen.offsetHeight);
        const bewege = (ev) => {
            window.scrollTo(0, startScroll + (ev.clientY - startY) * (max / strecke));
        };
        const lasse = () => {
            gezogen = false;
            daumen.classList.remove('gezogen');
            daumen.removeEventListener('pointermove', bewege);
            daumen.removeEventListener('pointerup', lasse);
            daumen.removeEventListener('pointercancel', lasse);
            zeige(); /* nach dem Loslassen wie gehabt ausblenden */
        };
        daumen.addEventListener('pointermove', bewege);
        daumen.addEventListener('pointerup', lasse);
        daumen.addEventListener('pointercancel', lasse);
    });

    window.addEventListener('scroll', () => { if (aktualisiere()) zeige(); }, { passive: true });
    window.addEventListener('resize', () => { if (aktualisiere()) zeige(); });
    aktualisiere();
}

/* ------------------------------------------------------------
   Start
   ------------------------------------------------------------ */
document.addEventListener('DOMContentLoaded', () => {
    const seite = document.body.dataset.seite;

    /* Textseiten (Impressum/Datenschutz) brauchen weder Auto-Scroll
       noch Lightbox, nur Farbschema und Schalter */
    if (seite !== 'recht') {
        initAutoScroll();
        initLightbox();
    }
    initThemenSchalter();
    initScrollLeiste();

    if (seite === 'landing') initLanding();
    if (seite === 'projekt') initProjekt();
});
