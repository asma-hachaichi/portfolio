/* Asma Hachaichi — portfolio. Progressive enhancement only: every piece of
   content is in the HTML and readable with this file absent. */
(function () {
  'use strict';

  window.__site = true; // tells the inline head script that enhancement is running

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hasIO = 'IntersectionObserver' in window;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* Theme: System, Light or Dark ------------------------------------------
     The page follows the visitor's system setting until they pick Light or
     Dark with the switch; picking System goes back to following it. Only an
     explicit Light or Dark is stored, and the inline script in <head> applies
     it before first paint. */
  (function theme() {
    var root = document.documentElement;
    var wantsLight = window.matchMedia('(prefers-color-scheme: light)');
    var options = $$('.theme-switch input');
    var metas = $$('meta[name="theme-color"]');
    var BAR = { dark: '#0f0c29', light: '#f6f4fd' }; // browser toolbar colour per theme

    function chosen() {
      var value = root.getAttribute('data-theme');
      return value === 'light' || value === 'dark' ? value : null;
    }
    function save(value) {
      try {
        if (value) localStorage.setItem('theme', value);
        else localStorage.removeItem('theme');
      } catch (e) { /* storage blocked: the choice lasts for this page only */ }
    }
    function apply(value) {
      if (value === 'light' || value === 'dark') root.setAttribute('data-theme', value);
      else root.removeAttribute('data-theme');
      render();
    }
    function render() {
      var choice = chosen();
      options.forEach(function (option) {
        option.checked = option.value === (choice || 'system');
      });
      metas.forEach(function (meta) {
        var own = /light/.test(meta.getAttribute('media') || '') ? 'light' : 'dark';
        meta.setAttribute('content', BAR[choice || own]);
      });
      document.dispatchEvent(new CustomEvent('themechange'));
    }

    options.forEach(function (option) {
      option.addEventListener('change', function () {
        if (!option.checked) return;
        apply(option.value);
        save(chosen());
      });
    });
    // The system setting changed (for example at sunset). The stylesheet has
    // already followed it if the choice is System; tell the hero animation.
    if (wantsLight.addEventListener) wantsLight.addEventListener('change', render);
    // Another tab of this site changed the theme: follow it.
    window.addEventListener('storage', function (e) {
      if (e.key !== 'theme' && e.key !== null) return;
      var stored = null;
      try { stored = localStorage.getItem('theme'); } catch (err) { /* ignore */ }
      apply(stored);
    });

    render();
  })();

  /* Mobile navigation ---------------------------------------------------- */
  (function nav() {
    var header = $('#nav');
    var toggle = $('.nav-toggle');
    if (!header || !toggle) return;

    function set(open) {
      header.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    }
    toggle.addEventListener('click', function () {
      set(!header.classList.contains('open'));
    });
    header.addEventListener('click', function (e) {
      if (e.target.closest('.nav-links a')) set(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('open')) {
        set(false);
        toggle.focus();
      }
    });
  })();

  /* Highlight the section being read ------------------------------------- */
  (function activeSection() {
    if (!hasIO) return;
    var links = {};
    $$('.nav-links a[href^="#"]').forEach(function (a) {
      links[a.getAttribute('href').slice(1)] = a;
    });
    // Watch every section, so the highlight clears in sections the menu does not list.
    var sections = $$('main > section[id]');
    if (!sections.length || !Object.keys(links).length) return;

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        Object.keys(links).forEach(function (id) {
          if (id === entry.target.id) links[id].setAttribute('aria-current', 'true');
          else links[id].removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { io.observe(s); });
  })();

  /* Reveal on scroll, and count-up numbers ------------------------------- */
  function countUp(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    if (!isFinite(target) || reduce.matches) return;
    el.style.minWidth = el.offsetWidth + 'px'; // reserve the final width: no layout shift
    var start = null;
    var duration = 1100;
    function frame(now) {
      if (start === null) start = now;
      var p = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(frame);
    }
    el.textContent = '0';
    requestAnimationFrame(frame);
  }

  (function reveal() {
    var items = $$('[data-reveal]');
    if (!hasIO) {
      items.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        $$('[data-count]', entry.target).forEach(countUp);
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  })();

  /* Terminal: type the question, then let the tool output arrive ---------- */
  (function terminal() {
    var term = $('[data-term]');
    if (!term || reduce.matches) return;
    var typed = $('[data-type]', term);
    var steps = $$('[data-step]', term);
    if (!typed) return;

    // The full text stays in the DOM (hidden) so the box never changes size.
    var full = typed.textContent;
    var shown = document.createElement('span');
    var rest = document.createElement('span');
    var caret = document.createElement('span');
    rest.className = 'rest';
    rest.textContent = full;
    caret.className = 'caret';
    caret.setAttribute('aria-hidden', 'true');
    typed.textContent = '';
    typed.appendChild(shown);
    typed.appendChild(caret);
    typed.appendChild(rest);
    typed.setAttribute('aria-label', full);
    steps.forEach(function (el) { el.classList.add('wait'); });

    var timers = [];
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

    function finish() {
      timers.forEach(clearTimeout);
      shown.textContent = full;
      rest.textContent = '';
      steps.forEach(function (el) { el.classList.remove('wait'); });
    }

    function showSteps(i) {
      if (i >= steps.length) {
        steps[steps.length - 1].appendChild(caret);
        return;
      }
      var el = steps[i];
      el.classList.remove('wait');
      el.classList.add('show');
      var text = el.textContent;
      // Tool calls take a beat; the JSON body streams quickly.
      var delay = /datalint/.test(text) ? 520 : /▲/.test(text) ? 0 : text.trim() ? 70 : 260;
      later(function () { showSteps(i + 1); }, delay);
    }

    function type(i) {
      if (i > full.length) {
        later(function () { showSteps(0); }, 420);
        return;
      }
      shown.textContent = full.slice(0, i);
      rest.textContent = full.slice(i);
      later(function () { type(i + 1); }, 22 + Math.random() * 38);
    }

    function start() { later(function () { type(0); }, 600); }

    if (hasIO) {
      var io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { io.disconnect(); start(); }
      }, { threshold: 0.3 });
      io.observe(term);
    } else {
      start();
    }

    // If the visitor turns on reduced motion mid-animation, show everything now.
    var onChange = function () { if (reduce.matches) { finish(); caret.remove(); } };
    if (reduce.addEventListener) reduce.addEventListener('change', onChange);
  })();

  /* Hero background: a drifting graph of nodes with pulses hopping along
     the edges, like tool calls moving through an agent system. -------------- */
  (function heroCanvas() {
    var canvas = $('.hero-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var hero = canvas.parentElement;
    if (!ctx) return;

    var LINK = 150;
    var w = 0, h = 0, nodes = [], pulses = [];
    var raf = 0, last = 0, sincePulse = 0;
    var onScreen = true, pointer = null;

    // Colours come from the stylesheet's theme tokens, so the animation
    // follows the light/dark theme. Re-read whenever the theme changes.
    var color = {};
    function readColors() {
      var style = getComputedStyle(document.documentElement);
      function token(name, fallback) { return style.getPropertyValue(name).trim() || fallback; }
      color.line = token('--canvas-line-rgb', '167, 139, 250');
      color.pointer = token('--canvas-pointer-rgb', '196, 181, 253');
      color.node = token('--canvas-node-rgb', '196, 181, 253');
      color.nodeAlpha = parseFloat(token('--canvas-node-alpha', '0.75')) || 0.75;
      color.pulseCore = token('--canvas-pulse-core-rgb', '237, 233, 254');
      color.pulse = token('--canvas-pulse-rgb', '167, 139, 250');
    }

    function rand(a, b) { return a + Math.random() * (b - a); }

    function makeNode() {
      return { x: rand(0, w), y: rand(0, h), vx: rand(-0.12, 0.12), vy: rand(-0.12, 0.12), r: rand(1.1, 2.4) };
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = hero.clientWidth;
      h = hero.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var want = Math.max(24, Math.min(84, Math.round((w * h) / 15000)));
      while (nodes.length < want) nodes.push(makeNode());
      nodes.length = want;
      nodes.forEach(function (n) {
        if (n.x > w) n.x = rand(0, w);
        if (n.y > h) n.y = rand(0, h);
      });
    }

    function neighbour(from, not) {
      var options = [];
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n === from || n === not) continue;
        var dx = n.x - from.x, dy = n.y - from.y;
        if (dx * dx + dy * dy < LINK * LINK) options.push(n);
      }
      return options.length ? options[Math.floor(Math.random() * options.length)] : null;
    }

    function spawnPulse() {
      var a = nodes[Math.floor(Math.random() * nodes.length)];
      var b = neighbour(a, null);
      if (b) pulses.push({ a: a, b: b, t: 0, hops: 1 + Math.floor(Math.random() * 4) });
    }

    function draw(dt) {
      ctx.clearRect(0, 0, w, h);
      var i, j, n, m, dx, dy, d;

      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        n.x += n.vx * dt * 0.06;
        n.y += n.vy * dt * 0.06;
        if (n.x < -20) n.x = w + 20; else if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = h + 20; else if (n.y > h + 20) n.y = -20;
      }

      ctx.lineWidth = 1;
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        for (j = i + 1; j < nodes.length; j++) {
          m = nodes[j];
          dx = n.x - m.x; dy = n.y - m.y;
          d = dx * dx + dy * dy;
          if (d < LINK * LINK) {
            ctx.strokeStyle = 'rgba(' + color.line + ',' + (0.26 * (1 - Math.sqrt(d) / LINK)).toFixed(3) + ')';
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();
          }
        }
        if (pointer) {
          dx = n.x - pointer.x; dy = n.y - pointer.y;
          d = Math.sqrt(dx * dx + dy * dy);
          if (d < 190) {
            ctx.strokeStyle = 'rgba(' + color.pointer + ',' + (0.4 * (1 - d / 190)).toFixed(3) + ')';
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      ctx.fillStyle = 'rgba(' + color.node + ',' + color.nodeAlpha + ')';
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, 6.2832);
        ctx.fill();
      }

      for (i = pulses.length - 1; i >= 0; i--) {
        var p = pulses[i];
        p.t += dt / 850;
        if (p.t >= 1) {
          var next = p.hops > 1 ? neighbour(p.b, p.a) : null;
          if (next) { p.a = p.b; p.b = next; p.t = 0; p.hops--; }
          else { pulses.splice(i, 1); continue; }
        }
        var x = p.a.x + (p.b.x - p.a.x) * p.t;
        var y = p.a.y + (p.b.y - p.a.y) * p.t;
        var glow = ctx.createRadialGradient(x, y, 0, x, y, 12);
        glow.addColorStop(0, 'rgba(' + color.pulseCore + ',0.95)');
        glow.addColorStop(0.25, 'rgba(' + color.pulse + ',0.55)');
        glow.addColorStop(1, 'rgba(' + color.pulse + ',0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, 12, 0, 6.2832);
        ctx.fill();
      }
    }

    function frame(now) {
      var dt = Math.min(50, now - (last || now));
      last = now;
      sincePulse += dt;
      if (sincePulse > 650 && pulses.length < 6) { sincePulse = 0; spawnPulse(); }
      draw(dt);
      raf = requestAnimationFrame(frame);
    }

    function sync() {
      var shouldRun = onScreen && !document.hidden && !reduce.matches;
      if (shouldRun && !raf) { last = 0; raf = requestAnimationFrame(frame); }
      else if (!shouldRun && raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    readColors();
    document.addEventListener('themechange', readColors);
    resize();
    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    });
    document.addEventListener('visibilitychange', sync);
    if (reduce.addEventListener) reduce.addEventListener('change', sync);
    if (hasIO) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
        sync();
      }).observe(hero);
    }
    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var rect = hero.getBoundingClientRect();
      pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    });
    hero.addEventListener('pointerleave', function () { pointer = null; });
    sync();
  })();

  /* Cards: a soft glow that follows the pointer --------------------------- */
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || !e.target.closest) return;
    var card = e.target.closest('.card');
    if (!card) return;
    var rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
    card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
  }, { passive: true });

  /* Project pages: open screenshots in a lightbox ------------------------- */
  (function lightbox() {
    var links = $$('.step-shot, .shots a');
    if (!links.length || typeof HTMLDialogElement === 'undefined') return;

    var dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    dialog.setAttribute('aria-label', 'Screenshot viewer');
    dialog.innerHTML =
      '<img alt="">' +
      '<div class="lightbox-bar"><span></span><div>' +
      '<button type="button" data-prev aria-label="Previous screenshot">&larr;</button>' +
      '<button type="button" data-next aria-label="Next screenshot">&rarr;</button>' +
      '<button type="button" data-close>Close</button>' +
      '</div></div>';
    document.body.appendChild(dialog);

    var img = $('img', dialog);
    var caption = $('.lightbox-bar span', dialog);
    var index = 0;

    function show(i) {
      index = (i + links.length) % links.length;
      var link = links[index];
      var title = link.getAttribute('data-caption') || '';
      img.src = link.href;
      img.alt = title;
      caption.textContent = (index + 1) + ' / ' + links.length + '  ' + title;
    }

    links.forEach(function (link, i) {
      link.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        show(i);
        dialog.showModal();
      });
    });
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
      else if (e.target.closest('[data-prev]')) show(index - 1);
      else if (e.target.closest('[data-next]')) show(index + 1);
    });
    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    });
    dialog.addEventListener('close', function () { links[index].focus(); });
  })();
  /* Project pages: play the demo video in a dialog. Without JavaScript the
     button is a plain link to the video file. ------------------------------ */
  (function demoVideo() {
    var triggers = $$('a[data-video]');
    if (!triggers.length || typeof HTMLDialogElement === 'undefined') return;

    var dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    dialog.setAttribute('aria-label', 'Demo video');
    dialog.innerHTML =
      '<video controls playsinline preload="none"></video>' +
      '<div class="lightbox-bar"><span></span><div><button type="button" data-close>Close</button></div></div>';
    document.body.appendChild(dialog);

    var video = $('video', dialog);
    var caption = $('.lightbox-bar span', dialog);
    var opener = null;

    triggers.forEach(function (trigger) {
      trigger.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        opener = trigger;
        var src = trigger.getAttribute('href');
        if (video.getAttribute('src') !== src) video.setAttribute('src', src);
        caption.textContent = trigger.getAttribute('data-title') || '';
        dialog.showModal();
        var playing = video.play();
        if (playing && playing.catch) playing.catch(function () {});
      });
    });
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
    });
    dialog.addEventListener('close', function () {
      video.pause();
      if (opener) opener.focus();
    });
  })();
})();
