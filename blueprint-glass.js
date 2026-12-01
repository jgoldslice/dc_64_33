'use strict';

(() => {
  const { platform, maxTouchPoints, userAgent } = navigator;
  // iPadOS can send a desktop Mac user agent, including in its native web view.
  const isIPad = /iPad/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  const wide = window.matchMedia('(min-width: 740px) and (min-height: 600px)');

  function updateNavigationLayout() {
    document.documentElement.classList.toggle('bp-glass-tabs', isIPad || !wide.matches);
  }

  updateNavigationLayout();
  wide.addEventListener('change', updateNavigationLayout);
})();
