/* ENELDO Mercado Natural Tandil · recorrido por scroll
   - Todo el contenido es visible sin JS (y sin .motion).
   - Con GSAP + ScrollTrigger y sin prefers-reduced-motion: el scroll mueve la cámara.
   - El nombre de la parada y la barra de progreso funcionan siempre que haya GSAP;
     sin GSAP, el nombre se actualiza con IntersectionObserver. */
(function () {
  'use strict';

  var root = document.documentElement;
  var gsap = window.gsap;
  var ST = window.ScrollTrigger;
  var label = document.querySelector('[data-stop-label]');
  var progressBar = document.querySelector('[data-progress]');
  var stopNum = document.querySelector('[data-stop-num]');
  var STOPS = ['La vereda', 'Adentro', 'El granel', 'La góndola', 'Los rubros', 'Cómo comprar', 'La comunidad', 'Preguntas', 'La caja'];
  var currentStop = '';

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  var tourLinks = $$('.tour a');
  function setStop(name) {
    if (!label || !name || name === currentStop) return;
    currentStop = name;
    label.textContent = name;
    var i = STOPS.indexOf(name);
    if (stopNum) stopNum.textContent = String(i + 1);
    tourLinks.forEach(function (a, j) {
      if (j === i) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
  }
  setStop('La vereda');

  /* ---------- Menú del recorrido (funciona con o sin GSAP) ---------- */
  var tourBtn = $('.nav__stop');
  var tour = $('#recorrido');
  function setTour(open) {
    if (!tourBtn || !tour) return;
    tourBtn.setAttribute('aria-expanded', String(open));
    tour.hidden = !open;
  }
  if (tourBtn && tour) {
    tourBtn.addEventListener('click', function () { setTour(tour.hidden); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !tour.hidden) { setTour(false); tourBtn.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (!tour.hidden && !e.target.closest('.nav__tour, .tour')) setTour(false);
    });
    tour.addEventListener('click', function (e) { if (e.target.closest('a')) setTour(false); });
  }

  /* ---------- Armá tu pedido: los chips escriben el mensaje de WhatsApp ---------- */
  var pedido = $('[data-pedido]');
  var waBtn = $('[data-wa-build]');
  if (pedido && waBtn) {
    var preview = $('[data-preview]', pedido);
    var previewBox = preview.parentNode;
    var WA = 'https://wa.me/5492494515051?text=';
    pedido.addEventListener('change', function () {
      var picks = $$('input:checked', pedido).map(function (i) { return i.value; });
      var msg = '¡Hola Eneldo! Quiero hacer un pedido para retirar.';
      if (picks.length) {
        var list = picks.length > 1 ? picks.slice(0, -1).join(', ') + ' y ' + picks[picks.length - 1] : picks[0];
        msg += ' Me interesa: ' + list + '.';
      }
      preview.textContent = msg;
      waBtn.href = WA + encodeURIComponent(msg);
      previewBox.classList.remove('is-updated');
      void previewBox.offsetWidth; // reinicia la animación corta del globo
      previewBox.classList.add('is-updated');
    });
  }

  /* ---------- Sin GSAP: layout estático + nombre de parada con IO ---------- */
  if (!gsap || !ST) {
    root.classList.remove('motion');
    if (progressBar) progressBar.parentNode.style.display = 'none';
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) setStop(e.target.getAttribute('data-stop')); });
      }, { rootMargin: '-50% 0px -50% 0px' });
      $$('[data-stop]').forEach(function (el) { io.observe(el); });
    }
    return;
  }

  gsap.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true }); // la barra de URL del celular no recalcula ni produce saltos

  var hasMotion = root.classList.contains('motion');

  /* ---------- Scroll suave con inercia: solo mouse/trackpad (en touch el scroll nativo ya es fluido) ---------- */
  var lenis = null;
  if (hasMotion && window.Lenis && window.matchMedia('(pointer: fine)').matches) {
    lenis = new window.Lenis({ lerp: 0.11, wheelMultiplier: 0.95 });
    lenis.on('scroll', ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  function scrollToY(y) {
    if (lenis) lenis.scrollTo(y, { duration: 1.4, easing: function (t) { return 1 - Math.pow(1 - t, 4); } });
    else window.scrollTo({ top: y, behavior: hasMotion ? 'smooth' : 'auto' });
  }

  /* ---------- Barra de progreso del recorrido ---------- */
  if (progressBar) {
    ST.create({
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      refreshPriority: -2,
      onUpdate: function (self) { gsap.set(progressBar, { scaleX: self.progress }); }
    });
  }

  /* ---------- Nombre de la parada actual ---------- */
  $$('[data-stop]').forEach(function (el) {
    // En modo motion la vereda y la entrada comparten escenario: las maneja el timeline de la intro.
    if (hasMotion && el.closest('.intro')) return;
    ST.create({
      trigger: el,
      start: 'top center',
      end: 'bottom center',
      refreshPriority: -1, // se calcula después de los pins (comunidad) para no desfasarse
      onToggle: function (self) { if (self.isActive) setStop(el.getAttribute('data-stop')); }
    });
  });

  /* ---------- Cómo comprar: la línea une el primer y el último paso (también en reduced motion, estática) ---------- */
  var rail = $('[data-steps]');
  var line = rail && $('.pasos__line', rail);
  var nums = rail ? $$('.paso__num', rail) : [];
  function measureLine() {
    if (!line || nums.length < 2) return;
    var r = rail.getBoundingClientRect();
    var a = nums[0].getBoundingClientRect();
    var b = nums[nums.length - 1].getBoundingClientRect();
    line.style.top = (a.top + a.height / 2 - r.top) + 'px';
    line.style.height = (b.top + b.height / 2 - (a.top + a.height / 2)) + 'px';
  }
  if (line) {
    rail.classList.add('has-steps');
    measureLine();
    ST.addEventListener('refreshInit', measureLine);
  }

  if (!hasMotion) return; // reduced motion: sin animaciones

  /* ======================================================================
     Paradas 1 y 2: la cámara entra por la puerta de la fachada
     ====================================================================== */
  var intro = $('.intro');
  var vImg = $('.intro__img--vereda');
  var aScene = $('.scene--adentro');
  var aImg = $('.intro__img--adentro');
  var heroCopy = $('.scene__copy--hero');
  var aCopy = $('.scene__copy--adentro');

  // Punto de la puerta en la foto de la fachada (fracción del ancho/alto de la imagen).
  var DOOR = { x: 0.66, y: 0.68 };
  var OBJ_POS_X = 0.42; // igual que object-position en CSS

  // Convierte el punto de la imagen (object-fit: cover) a % de la caja visible.
  function doorPoint() {
    var r = vImg.getBoundingClientRect();
    var w = vImg.offsetWidth || r.width;
    var h = vImg.offsetHeight || r.height;
    var iw = vImg.naturalWidth || 1400;
    var ih = vImg.naturalHeight || 2100;
    var s = Math.max(w / iw, h / ih);
    var dw = iw * s, dh = ih * s;
    var x = (w - dw) * OBJ_POS_X + DOOR.x * dw;
    var y = (h - dh) * 0.5 + DOOR.y * dh;
    return { x: (x / w) * 100, y: (y / h) * 100 };
  }
  function origin() { var p = doorPoint(); return p.x.toFixed(2) + '% ' + p.y.toFixed(2) + '%'; }
  function circle(rad) { var p = doorPoint(); return 'circle(' + rad + '% at ' + p.x.toFixed(2) + '% ' + p.y.toFixed(2) + '%)'; }

  var introTl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: intro,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
      invalidateOnRefresh: true,
      onUpdate: function (self) { setStop(self.progress < 0.5 ? 'La vereda' : 'Adentro'); },
      onLeaveBack: function () { setStop('La vereda'); }
    }
  });

  introTl
    .to(heroCopy, { autoAlpha: 0, y: -40, duration: 0.16, ease: 'power1.in' }, 0)
    .fromTo(vImg,
      { scale: 1, transformOrigin: origin },
      { scale: 3.6, transformOrigin: origin, duration: 0.62, ease: 'power2.in' }, 0)
    .fromTo(aScene,
      { clipPath: function () { return circle(0); } },
      { clipPath: function () { return circle(150); }, duration: 0.36, ease: 'power2.inOut' }, 0.32)
    .fromTo(aImg, { scale: 1.3 }, { scale: 1, duration: 0.5, ease: 'power2.out' }, 0.32)
    .fromTo(aCopy, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.16, ease: 'power2.out' }, 0.66)
    .to({}, { duration: 0.18 }); // pausa: dejar leer "Adentro" antes de seguir

  // Saltos del recorrido: "vereda" y "adentro" viven dentro del escenario fijo, así que vamos al tramo correcto.
  function stopY(id) {
    var st = introTl.scrollTrigger;
    if (id === 'vereda') return 0;
    if (id === 'adentro') return st.start + (st.end - st.start) * 0.86;
    var el = document.getElementById(id);
    return el ? el.getBoundingClientRect().top + window.pageYOffset - 70 : 0;
  }
  $$('[data-go]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      scrollToY(stopY(a.getAttribute('data-go')));
    });
  });

  /* ======================================================================
     Parada 3: granel. La foto se acerca mientras entra; el texto aparece.
     ====================================================================== */
  gsap.fromTo('[data-zoom]', { scale: 1.22 }, {
    scale: 1,
    ease: 'none',
    scrollTrigger: { trigger: '.granel__media', start: 'top bottom', end: 'center center', scrub: true }
  });
  gsap.from('.granel__copy > *', {
    y: 32, autoAlpha: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out',
    scrollTrigger: { trigger: '.granel__copy', start: 'top 82%', toggleActions: 'play none none reverse' }
  });

  /* ======================================================================
     Parada 4: góndola. La sección queda fija y el scroll vertical recorre el pasillo en horizontal.
     Si todas las tarjetas entran en pantalla (monitores muy anchos) no se fija: no hay nada que recorrer.
     ====================================================================== */
  var gSec = $('.gondola');
  var track = $('[data-track]');
  var gBar = $('[data-gprogress]');
  function gDist() { return Math.max(0, track.scrollWidth - document.documentElement.clientWidth); }
  if (gSec && track) {
    gSec.classList.add('is-pinned');
    if (gDist() > 40) {
      track.removeAttribute('tabindex'); // ya no es una fila con scroll propio
      var gTween = gsap.to(track, {
        x: function () { return -gDist(); },
        ease: 'none',
        scrollTrigger: {
          trigger: '.gondola__pin',
          start: 'top top',
          end: function () { return '+=' + gDist(); },
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate: function (self) { if (gBar) gsap.set(gBar, { scaleX: self.progress }); }
        }
      });
      // Teclado: al tabular a una tarjeta fuera de pantalla, el scroll la trae a la vista.
      track.addEventListener('focusin', function (e) {
        var li = e.target.closest('.g-card');
        var st = gTween.scrollTrigger;
        if (!li || !st) return;
        var pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
        var p = Math.min(1, Math.max(0, (li.offsetLeft - pad) / gDist()));
        var y = st.start + p * (st.end - st.start);
        if (lenis) lenis.scrollTo(y, { immediate: true }); else window.scrollTo(0, y);
      });
      // Las tarjetas llegan a la góndola escalonadas, una sola vez.
      gsap.from('.g-card', {
        y: 48, autoAlpha: 0, duration: 0.8, stagger: 0.07, ease: 'power3.out',
        scrollTrigger: { trigger: gSec, start: 'top 75%', once: true }
      });
    } else {
      gSec.classList.remove('is-pinned');
    }
  }

  /* ======================================================================
     Parada 5: rubros. Parallax en la banda y los rubros entran escalonados.
     ====================================================================== */
  gsap.fromTo('[data-parallax]', { yPercent: -18 }, {
    yPercent: 0,
    ease: 'none',
    scrollTrigger: { trigger: '.rubros__band', start: 'top bottom', end: 'bottom top', scrub: true }
  });
  // El número clave cuenta hasta 5.000 una sola vez, cuando entra en pantalla.
  var counter = $('[data-count]');
  if (counter) {
    var target = +counter.getAttribute('data-count');
    var fmt = new Intl.NumberFormat('es-AR');
    var n = { v: 0 };
    counter.textContent = '0';
    ST.create({
      trigger: counter, start: 'top 85%', once: true,
      onEnter: function () {
        gsap.fromTo(n, { v: 0 }, { v: target, duration: 1.6, ease: 'power3.out', onUpdate: function () {
          counter.textContent = fmt.format(Math.round(n.v / 10) * 10);
        } });
      }
    });
  }

  gsap.set('.tile', { autoAlpha: 0, y: 36 });
  ST.batch('.tile', {
    start: 'top 92%',
    onEnter: function (b) { gsap.to(b, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.06, ease: 'power3.out', overwrite: true }); },
    onLeaveBack: function (b) { gsap.to(b, { autoAlpha: 0, y: 36, duration: 0.3, overwrite: true }); }
  });

  /* ======================================================================
     Parada 6: cómo comprar. La línea se dibuja con el scroll y cada paso se enciende al alcanzarlo.
     ====================================================================== */
  if (line) {
    gsap.fromTo('[data-line]', { scaleY: 0 }, {
      scaleY: 1,
      ease: 'none',
      scrollTrigger: { trigger: line, start: 'top 65%', end: 'bottom 65%', scrub: 0.4 }
    });
    nums.forEach(function (num) {
      ST.create({
        trigger: num, start: 'center 65%',
        onEnter: function () { num.parentNode.classList.add('is-lit'); },
        onLeaveBack: function () { num.parentNode.classList.remove('is-lit'); }
      });
    });
  }

  /* ======================================================================
     Parada 7: comunidad. Se fija la escena y el texto se "enciende" palabra por palabra.
     ====================================================================== */
  var manifesto = $('[data-reveal-words]');
  if (manifesto) {
    splitWords(manifesto);
    var words = $$('.w', manifesto);
    var comTl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.comunidad__pin', start: 'top top', end: '+=130%', pin: true, scrub: 0.5 }
    });
    comTl.fromTo(words, { opacity: 0.14 }, { opacity: 1, stagger: 0.05, duration: 0.3 }, 0);
    var total = comTl.duration();
    comTl
      .fromTo('[data-spin]', { rotate: -40 }, { rotate: 160, duration: total }, 0)
      .fromTo('.comunidad__media img', { scale: 1.12 }, { scale: 1, duration: total }, 0);
  }

  /* ======================================================================
     Parada 9: caja. La foto se abre como una puerta de mostrador.
     ====================================================================== */
  gsap.fromTo('.caja__media',
    { clipPath: 'inset(14% 12% 14% 12% round 16px)' },
    {
      clipPath: 'inset(0% 0% 0% 0% round 16px)',
      ease: 'none',
      scrollTrigger: { trigger: '.caja__media', start: 'top 90%', end: 'center 55%', scrub: true }
    });
  gsap.fromTo('[data-unveil]', { scale: 1.18 }, {
    scale: 1,
    ease: 'none',
    scrollTrigger: { trigger: '.caja__media', start: 'top bottom', end: 'bottom 60%', scrub: true }
  });

  // El pin del mapa cae una sola vez sobre el local: marca dónde retirar el pedido.
  var pin = $('[data-pin]');
  if (pin) {
    gsap.fromTo(pin, { autoAlpha: 0, y: -18, scale: 0.7 }, {
      autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out',
      scrollTrigger: { trigger: '[data-mapa]', start: 'top 85%', once: true }
    });
  }

  // Recalcular posiciones cuando terminan de cargar las imágenes (evita saltos en recargas a mitad de página).
  window.addEventListener('load', function () { ST.refresh(); });

  /* Divide el texto en palabras conservando <em>. */
  function splitWords(el) {
    Array.prototype.slice.call(el.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var s = document.createElement('span');
          s.className = 'w';
          s.textContent = part;
          frag.appendChild(s);
        });
        el.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        splitWords(node);
      }
    });
  }
})();
