'use strict';

(() => {
  const root = document.documentElement;
  const { platform, maxTouchPoints, userAgent } = navigator;
  // iPadOS can send a desktop Mac user agent, including in its native web view.
  const isIPad = /iPad/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  root.classList.toggle('bp-ipad-workspace', isIPad);
  const wide = window.matchMedia('(min-width: 740px) and (min-height: 600px)');
  const solid = window.matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
  const storageKey = 'blueprint-tab-bar-opacity';
  let savedOpacity = null;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let lens = null;
  let landing = null;

  function resetMotion() {
    lens?.remove();
    landing?.cancel();
    landing = null;
  }

  function dockButton(name) {
    const selector = name === 'customize' ? '#paletteLauncher' : `[data-tab="${name}"]`;
    return document.querySelector('.bottom-nav > ' + selector);
  }

  // Sample geometry once, before moving the live panes. During a drag the
  // existing navigation loop supplies the fraction, including reversals.
  function track(from, to) {
    const source = dockButton(from);
    const target = dockButton(to);
    if (!root.classList.contains('bp-glass-tabs') || reduced.matches || solid.matches ||
        !source || !target || !target.animate) {
      resetMotion();
      return;
    }
    const bar = target.parentElement;
    const bounds = bar.getBoundingClientRect();
    // A second tap picks up the lens wherever the first animation got to.
    const start = (lens?.node || source).getBoundingClientRect();
    const end = target.getBoundingClientRect();
    const left = end.left - bounds.left - bar.clientLeft;
    const top = end.top - bounds.top - bar.clientTop;
    resetMotion();
    if (!start.width || !end.width) return;

    const node = document.createElement('i');
    node.className = 'bp-glass-lens';
    node.setAttribute('aria-hidden', 'true');
    Object.assign(node.style, {
      left: left + 'px',
      top: top + 'px',
      width: end.width + 'px',
      height: end.height + 'px'
    });
    const dx = start.left + start.width / 2 - end.left - end.width / 2;
    const transform = progress => {
      const distance = dx * (1 - progress);
      const stretch = .15 * Math.sin(progress * Math.PI);
      const width = 1 + (start.width / end.width - 1) * (1 - progress) + stretch;
      return `translate3d(${distance}px,0,0) scale(${width},${1 - stretch * .28})`;
    };
    let animation;
    const current = {
      node,
      paint(progress) { node.style.transform = transform(progress); },
      settle(commit, duration, easing) {
        if (lens !== current) return;
        animation = node.animate([
          { transform: node.style.transform },
          { transform: transform(commit ? 1 : 0) }
        ], { duration, easing, fill: 'both' });
      },
      glide() {
        animation = node.animate([0, .5, 1].map(progress => ({ transform: transform(progress) })),
          { duration: 285, easing: 'cubic-bezier(.24,.78,.22,1.08)', fill: 'both' });
        animation.onfinish = current.remove;
      },
      remove() {
        if (lens !== current) return;
        animation?.cancel();
        node.remove();
        bar.classList.remove('bp-tracking');
        lens = null;
      }
    };
    lens = current;
    current.paint(0);
    bar.classList.add('bp-tracking');
    bar.append(node);
    return current;
  }

  function select(from, to, swiped) {
    if (!swiped) track(from, to)?.glide();
    const icon = dockButton(to)?.querySelector('svg');
    if (!icon?.animate || reduced.matches || solid.matches || !root.classList.contains('bp-glass-tabs')) return;
    landing?.cancel();
    landing = icon.animate([
      { transform: 'scale(.92)' },
      { transform: 'translateY(-2px) scale(1.13)', offset: .38 },
      { transform: 'translateY(.4px) scale(.98)', offset: .74 },
      { transform: 'none' }
    ], { duration: 320, easing: 'ease-out' });
  }

  window.BlueprintGlass = { track, select };
  reduced.addEventListener('change', resetMotion);
  solid.addEventListener('change', resetMotion);
  window.addEventListener('resize', resetMotion, { passive: true });
  window.addEventListener('pagehide', resetMotion);

  function updateNavigationLayout() {
    root.classList.toggle('bp-glass-tabs', isIPad || !wide.matches);
  }

  function applyOpacity(value) {
    root.style.setProperty('--bp-glass-opacity', `${value}%`);
  }

  try {
    const saved = localStorage.getItem(storageKey);
    if (/^(?:100|[0-9]{1,2})$/.test(saved ?? '')) savedOpacity = Number(saved);
  } catch {}
  if (savedOpacity !== null) applyOpacity(savedOpacity);

  updateNavigationLayout();
  wide.addEventListener('change', updateNavigationLayout);

  document.addEventListener('DOMContentLoaded', () => {
    if (!isIPad) {
      const palette = document.getElementById('paletteLauncher');
      palette.querySelector('span')?.remove();
      document.querySelector('.app-header').prepend(palette);
    }

    const slider = document.getElementById('bpGlassOpacity');
    const valueLabel = document.getElementById('bpGlassOpacityValue');
    const notice = document.getElementById('bpGlassOpacityNotice');
    if (!slider || !valueLabel || !notice) return;

    function previewOpacity() {
      applyOpacity(slider.value);
      valueLabel.value = `${slider.value}%`;
      slider.setAttribute('aria-valuetext', valueLabel.value);
    }

    function updateControl() {
      slider.disabled = solid.matches;
      notice.hidden = !solid.matches;
      if (solid.matches) slider.setAttribute('aria-describedby', notice.id);
      else slider.removeAttribute('aria-describedby');
    }

    if (savedOpacity !== null) slider.value = String(savedOpacity);
    previewOpacity();
    updateControl();
    solid.addEventListener('change', updateControl);
    slider.addEventListener('input', previewOpacity);
    slider.addEventListener('change', () => {
      try {
        localStorage.setItem(storageKey, slider.value);
      } catch {}
    });
  });
})();
