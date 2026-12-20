// Sistem animasi GSAP, scroll-reveal (sekali), shared-element tabs, magnetic CTA & focus trap
// Compositor-only (transform/opacity), zero CLS, patuh penuh prefers-reduced-motion.
window.DWMotion = (() => {
  const g = () => window.gsap;
  const reduced = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = () =>
    window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function canRun() {
    return Boolean(g()) && !reduced();
  }

  let revealObserver = null;
  let activeTrapEl = null;
  let lastFocusedEl = null;

  // ---- Shared-Element Indicator: Sidebar Nav ----
  function moveNavSlider(activeBtn, immediate = false) {
    const slider = document.getElementById('navSlider');
    const nav = document.getElementById('navMain');
    if (!slider || !nav || !activeBtn) return;
    if (window.innerWidth <= 900) return;

    const top = activeBtn.offsetTop;
    const height = activeBtn.offsetHeight;
    if (!canRun() || immediate) {
      slider.style.transform = `translateY(${top}px)`;
      slider.style.height = `${height}px`;
      return;
    }
    g().to(slider, {
      y: top,
      height,
      duration: 0.34,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }

  // ---- Shared-Element Indicator: Segmented Control Tabs ----
  function moveSegSlider(activeBtn, immediate = false) {
    if (!activeBtn) return;
    const group = activeBtn.closest('.seg-group');
    if (!group) return;
    let slider = group.querySelector('.seg-slider');
    if (!slider) {
      slider = document.createElement('span');
      slider.className = 'seg-slider';
      slider.setAttribute('aria-hidden', 'true');
      group.prepend(slider);
    }
    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;
    if (!width) return;

    if (!canRun() || immediate) {
      slider.style.transform = `translateX(${left}px)`;
      slider.style.width = `${width}px`;
      return;
    }
    g().to(slider, {
      x: left,
      width,
      duration: 0.28,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }

  // ---- Hero Entrance (maksimal 3 elemen utama, stagger ringan) ----
  function heroEntrance(heroEl) {
    if (!heroEl || !canRun()) return;
    const parts = [
      heroEl.querySelector('.eco-top'),
      heroEl.querySelector('.eco-stage'),
      heroEl.querySelector('.eco-foot'),
    ].filter(Boolean);
    if (!parts.length) return;
    g().killTweensOf(parts);
    g().fromTo(
      parts,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.42,
        stagger: 0.065,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      }
    );
  }

  // ---- Scroll-Triggered Reveal (viewport once, zero CLS) ----
  function ensureRevealObserver() {
    if (revealObserver) return revealObserver;
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          revealObserver.unobserve(el);
          if (el.dataset.revealed === '1') return;
          el.dataset.revealed = '1';
          if (canRun()) {
            g().fromTo(
              el,
              { opacity: 0, y: 14 },
              {
                opacity: 1,
                y: 0,
                duration: 0.42,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              }
            );
          } else {
            el.style.opacity = '';
            el.style.transform = '';
          }
          el.classList.add('is-revealed');
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -24px 0px' }
    );
    return revealObserver;
  }

  function observeReveals(scopeEl = document) {
    const items = scopeEl.querySelectorAll('[data-reveal]');
    if (!items.length) return;
    if (!canRun() || !('IntersectionObserver' in window)) {
      items.forEach((el) => {
        el.dataset.revealed = '1';
        el.classList.add('is-revealed');
      });
      return;
    }
    const obs = ensureRevealObserver();
    items.forEach((el) => {
      if (el.dataset.revealed === '1') return;
      const rect = el.getBoundingClientRect();
      // Above-the-fold elements show immediately without hiding
      if (rect.top < window.innerHeight * 0.92) {
        el.dataset.revealed = '1';
        el.classList.add('is-revealed');
      } else {
        el.style.opacity = '0';
        obs.observe(el);
      }
    });
  }

  function pageEnter(sectionEl) {
    if (!sectionEl) return;
    if (!canRun()) {
      observeReveals(sectionEl);
      return;
    }
    const hero = sectionEl.querySelector(':scope > .eco-hero');
    if (hero) heroEntrance(hero);

    const targets = sectionEl.querySelectorAll(
      ':scope > .kpi-grid > .kpi-card, :scope > .panel, :scope > .dash-grid > .panel, :scope > .dash-grid.lower > .panel, :scope > .feature-grid > .feature-card, :scope > .settings-grid > .panel, :scope > .settings-grid > .settings-stack > .panel, :scope > .table-card, :scope > .section-bar, :scope > .report-head, :scope > .wx-body > .panel, :scope > .wx-body > .wx-alerts'
    );
    if (targets.length) {
      const visibleTargets = Array.from(targets).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top < window.innerHeight * 1.05;
      });
      if (visibleTargets.length) {
        g().killTweensOf(visibleTargets);
        g().fromTo(
          visibleTargets,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.38,
            stagger: 0.04,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          }
        );
      }
    }
    observeReveals(sectionEl);
  }

  function countUp(el, targetVal, suffix = '') {
    if (!el) return;
    const end = Number(targetVal) || 0;
    const prev = Number(el.dataset.val ?? NaN);
    el.dataset.val = String(end);

    if (!canRun() || prev === end) {
      el.textContent = `${end.toLocaleString('id-ID')}${suffix}`;
      return;
    }
    const obj = { v: Number.isFinite(prev) ? prev : 0 };
    g().to(obj, {
      v: end,
      duration: 0.5,
      ease: 'power2.out',
      overwrite: 'auto',
      onUpdate() {
        el.textContent = `${Math.round(obj.v).toLocaleString('id-ID')}${suffix}`;
      },
      onComplete() {
        el.textContent = `${end.toLocaleString('id-ID')}${suffix}`;
      },
    });
  }

  function progressFill(el, ratio) {
    if (!el) return;
    const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
    if (!canRun()) {
      el.style.transform = `scaleX(${clamped})`;
      return;
    }
    g().to(el, {
      scaleX: clamped,
      duration: 0.62,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }

  function slideSwap(stageEl, html, direction = 1) {
    if (!stageEl) return;
    if (!canRun()) {
      stageEl.innerHTML = html;
      return;
    }
    const fromX = direction >= 0 ? 16 : -16;
    g().killTweensOf(stageEl);
    stageEl.innerHTML = html;
    g().fromTo(
      stageEl.children,
      { opacity: 0, x: fromX },
      {
        opacity: 1,
        x: 0,
        duration: 0.4,
        stagger: 0.04,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      }
    );
  }

  function ecoProgress(barEl, durationSec, onComplete) {
    if (!barEl) return null;
    if (!canRun()) {
      barEl.style.transform = 'scaleX(1)';
      return null;
    }
    g().killTweensOf(barEl);
    return g().fromTo(
      barEl,
      { scaleX: 0 },
      {
        scaleX: 1,
        duration: durationSec,
        ease: 'none',
        onComplete,
      }
    );
  }

  // ---- Focus Trap Helper (for Modals & Drawer) ----
  function getFocusable(container) {
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null);
  }

  function onTrapKeydown(e) {
    if (!activeTrapEl || e.key !== 'Tab') return;
    const focusables = getFocusable(activeTrapEl);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function activateTrap(container) {
    lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    activeTrapEl = container;
    document.addEventListener('keydown', onTrapKeydown);
    requestAnimationFrame(() => {
      const focusables = getFocusable(container);
      if (focusables.length) focusables[0].focus({ preventScroll: true });
    });
  }

  function releaseTrap() {
    document.removeEventListener('keydown', onTrapKeydown);
    activeTrapEl = null;
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function' && lastFocusedEl.isConnected) {
      lastFocusedEl.focus({ preventScroll: true });
    }
    lastFocusedEl = null;
  }

  // ---- Centered Modals ----
  function modalOpen(overlayEl) {
    if (!overlayEl) return;
    overlayEl.classList.remove('hidden');
    document.body.classList.add('has-overlay');
    activateTrap(overlayEl);
    if (!canRun()) return;
    const box = overlayEl.querySelector('.modal');
    g().fromTo(overlayEl, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out' });
    if (box) {
      g().fromTo(
        box,
        { opacity: 0, y: 12, scale: 0.965 },
        { opacity: 1, y: 0, scale: 1, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    }
  }

  function modalClose(overlayEl) {
    if (!overlayEl) return;
    if (activeTrapEl === overlayEl) releaseTrap();
    document.body.classList.remove('has-overlay');
    if (!canRun()) {
      overlayEl.classList.add('hidden');
      return;
    }
    const box = overlayEl.querySelector('.modal');
    if (box) {
      g().to(box, { opacity: 0, y: 8, scale: 0.975, duration: 0.16, ease: 'power2.in' });
    }
    g().to(overlayEl, {
      opacity: 0,
      duration: 0.18,
      ease: 'power2.in',
      onComplete() {
        overlayEl.classList.add('hidden');
        overlayEl.style.opacity = '';
        if (box) {
          box.style.opacity = '';
          box.style.transform = '';
        }
      },
    });
  }

  // ---- Slide-Over Drawer Modal ----
  function drawerOpen(overlayEl) {
    if (!overlayEl) return;
    overlayEl.classList.remove('hidden');
    document.body.classList.add('has-overlay');
    activateTrap(overlayEl);
    if (!canRun()) return;
    const panel = overlayEl.querySelector('.drawer-panel');
    g().fromTo(overlayEl, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power2.out' });
    if (panel) {
      g().fromTo(
        panel,
        { x: 40, opacity: 0.9 },
        { x: 0, opacity: 1, duration: 0.34, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    }
  }

  function drawerClose(overlayEl) {
    if (!overlayEl) return;
    if (activeTrapEl === overlayEl) releaseTrap();
    document.body.classList.remove('has-overlay');
    if (!canRun()) {
      overlayEl.classList.add('hidden');
      return;
    }
    const panel = overlayEl.querySelector('.drawer-panel');
    if (panel) {
      g().to(panel, { x: 44, opacity: 0, duration: 0.22, ease: 'power2.in' });
    }
    g().to(overlayEl, {
      opacity: 0,
      duration: 0.22,
      ease: 'power2.in',
      onComplete() {
        overlayEl.classList.add('hidden');
        overlayEl.style.opacity = '';
        if (panel) {
          panel.style.opacity = '';
          panel.style.transform = '';
        }
      },
    });
  }

  function toastShow(el) {
    if (!el || !canRun()) return;
    g().fromTo(
      el,
      { opacity: 0, y: 12, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.26, ease: 'power3.out', clearProps: 'transform' }
    );
  }

  function toastHide(el, done) {
    if (!el || !canRun()) {
      done();
      return;
    }
    g().to(el, {
      opacity: 0,
      y: 8,
      duration: 0.18,
      ease: 'power2.in',
      onComplete: done,
    });
  }

  // ---- Hover Lift + Subtle Magnetic Pull on Primary CTAs ----
  function bindInteractiveHover() {
    if (!canRun() || !finePointer()) return;

    document.addEventListener('pointerover', (e) => {
      const card = e.target.closest('.kpi-card, .feature-card');
      if (card && !card._hovering) {
        card._hovering = true;
        g().to(card, { y: -3, duration: 0.2, ease: 'power2.out', overwrite: 'auto' });
      }
    });
    document.addEventListener('pointerout', (e) => {
      const card = e.target.closest('.kpi-card, .feature-card');
      if (card && card._hovering && !card.contains(e.relatedTarget)) {
        card._hovering = false;
        g().to(card, { y: 0, duration: 0.22, ease: 'power2.out', overwrite: 'auto' });
      }
    });

    // Subtle magnetic feedback (<= 3px) on primary CTAs only
    document.addEventListener('pointermove', (e) => {
      const btn = e.target.closest('.btn.primary');
      if (!btn || btn.disabled) return;
      const r = btn.getBoundingClientRect();
      const dx = ((e.clientX - r.left) / r.width - 0.5) * 5;
      const dy = ((e.clientY - r.top) / r.height - 0.5) * 4;
      btn._mag = true;
      g().to(btn, { x: dx, y: dy, duration: 0.18, ease: 'power2.out', overwrite: 'auto' });
    });
    document.addEventListener('pointerout', (e) => {
      const btn = e.target.closest('.btn.primary');
      if (btn && btn._mag && !btn.contains(e.relatedTarget)) {
        btn._mag = false;
        g().to(btn, { x: 0, y: 0, duration: 0.28, ease: 'power3.out', overwrite: 'auto' });
      }
    });
  }

  function shellEnter() {
    if (!canRun()) return;
    const header = document.querySelector('.top');
    const brand = document.querySelector('.brand');
    const navBtns = document.querySelectorAll('#navMain button');
    if (brand) {
      g().fromTo(brand, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.34, ease: 'power3.out', clearProps: 'transform,opacity' });
    }
    if (navBtns.length) {
      g().fromTo(navBtns, { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.3, stagger: 0.025, ease: 'power3.out', clearProps: 'transform,opacity' });
    }
    if (header) {
      g().fromTo(header, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out', clearProps: 'transform,opacity' });
    }
  }

  function animateChartProgress(onTick) {
    if (!canRun()) {
      onTick(1);
      return;
    }
    const obj = { p: 0 };
    g().to(obj, {
      p: 1,
      duration: 0.52,
      ease: 'power3.out',
      onUpdate: () => onTick(obj.p),
      onComplete: () => onTick(1),
    });
  }

  return {
    moveNavSlider,
    moveSegSlider,
    heroEntrance,
    observeReveals,
    pageEnter,
    countUp,
    progressFill,
    slideSwap,
    ecoProgress,
    modalOpen,
    modalClose,
    drawerOpen,
    drawerClose,
    toastShow,
    toastHide,
    bindInteractiveHover,
    shellEnter,
    animateChartProgress,
  };
})();
