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
