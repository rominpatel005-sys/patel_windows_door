/**
 * Global Back / Forward & bfcache navigation recovery for Patel Windows & Doors.
 * Ensures single-step browser Back/Forward works cleanly on both mobile and desktop
 * without stuck transition overlays, scroll locks, or re-triggered intro animations.
 */
(function () {
  function isBackForwardNavigation() {
    try {
      if (window.performance && performance.getEntriesByType) {
        var entries = performance.getEntriesByType('navigation');
        if (entries && entries.length && entries[0].type === 'back_forward') {
          return true;
        }
      }
      if (window.performance && performance.navigation && performance.navigation.type === 2) {
        return true;
      }
    } catch (e) {}
    return false;
  }

  function resetOverlays(forceRemoveIntro) {
    var pt = document.getElementById('page-transition');
    if (pt) {
      pt.style.display = 'none';
      pt.classList.remove('pt-active', 'pt-open');
    }

    var fabOverlay = document.getElementById('fab-door-overlay');
    if (fabOverlay) {
      fabOverlay.style.display = 'none';
      fabOverlay.classList.remove('pt-active', 'pt-open', 'fab-door-fadeout');
    }

    var fabOptions = document.getElementById('fab-options');
    var fabTrigger = document.getElementById('fabTrigger');
    var fabLogo = document.getElementById('fabLogoIcon');
    var fabClose = document.getElementById('fabCloseIcon');
    var fabDefaultOpen = fabOptions && fabOptions.getAttribute('data-default-open') === 'true';
    if (fabOptions) fabOptions.classList.toggle('open', Boolean(fabDefaultOpen));
    if (fabTrigger) {
      fabTrigger.classList.toggle('active', Boolean(fabDefaultOpen));
      fabTrigger.setAttribute('aria-expanded', fabDefaultOpen ? 'true' : 'false');
    }
    if (fabLogo) fabLogo.style.display = fabDefaultOpen ? 'none' : 'block';
    if (fabClose) fabClose.style.display = fabDefaultOpen ? 'block' : 'none';

    var intro = document.getElementById('door-intro');
    if (intro && (forceRemoveIntro || isBackForwardNavigation())) {
      if (intro.parentNode) intro.parentNode.removeChild(intro);
      intro = null;
    }

    var navMenu = document.querySelector('.nav-menu.open');
    if (navMenu) navMenu.classList.remove('open');
    document.querySelectorAll('.nav-dropdown.open').forEach(function (d) {
      d.classList.remove('open');
    });
    var mobileToggle = document.getElementById('mobile-toggle');
    if (mobileToggle) mobileToggle.setAttribute('aria-expanded', 'false');

    var inqModal = document.getElementById('inquiry-modal');
    if (inqModal && inqModal.classList.contains('inq-open')) {
      inqModal.classList.remove('inq-open');
      inqModal.setAttribute('aria-hidden', 'true');
    }

    var quoteModal = document.getElementById('quoteModal');
    if (quoteModal && quoteModal.classList.contains('open')) {
      quoteModal.classList.remove('open');
      quoteModal.setAttribute('aria-hidden', 'true');
    }

    var lightbox = document.getElementById('lightbox');
    if (lightbox && lightbox.classList.contains('active')) {
      lightbox.classList.remove('active');
    }

    var winLightbox = document.getElementById('winLightbox');
    if (winLightbox && winLightbox.classList.contains('open')) {
      winLightbox.classList.remove('open');
    }

    // Unlock scroll unless a fresh initial door-intro animation is currently playing
    if (!document.getElementById('door-intro')) {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }

    document.dispatchEvent(new CustomEvent('patel:reset-nav'));
  }

  window.addEventListener('pageshow', function (event) {
    resetOverlays(Boolean(event && event.persisted));
  });

  window.addEventListener('pagehide', function () {
    // Clear active transition overlays before browser snapshots DOM into bfcache
    var pt = document.getElementById('page-transition');
    if (pt) {
      pt.style.display = 'none';
      pt.classList.remove('pt-active', 'pt-open');
    }
    var fabOverlay = document.getElementById('fab-door-overlay');
    if (fabOverlay) {
      fabOverlay.style.display = 'none';
      fabOverlay.classList.remove('pt-active', 'pt-open', 'fab-door-fadeout');
    }
    document.dispatchEvent(new CustomEvent('patel:reset-nav'));
  });

  window.addEventListener('hashchange', function () {
    resetOverlays(true);
  });

  window.addEventListener('popstate', function () {
    resetOverlays(true);
  });

  // Failsafe when clicking a same-page hash link (where the browser does not reload)
  document.addEventListener('click', function (e) {
    var link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!link) return;
    var href = link.getAttribute('href');
    if (!href || href.charAt(0) === '#') return;
    try {
      var targetUrl = new URL(href, window.location.href);
      if (targetUrl.origin === window.location.origin &&
          targetUrl.pathname === window.location.pathname &&
          targetUrl.search === window.location.search) {
        setTimeout(function () {
          resetOverlays(true);
        }, 1600);
      }
    } catch (err) {}
  }, true);

  // Also ensure clean state on initial script execution when loaded via Back/Forward
  if (isBackForwardNavigation()) {
    resetOverlays(true);
  }
})();
