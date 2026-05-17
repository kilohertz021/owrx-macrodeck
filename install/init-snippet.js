(function () {
  const script = document.createElement('script');
  script.src = '/static/plugins/receiver/macrodeck/macrodeck.js?v=20';

  script.onload = function () {
    console.log('[MacroDeck] script tag loaded');
  };

  script.onerror = function () {
    console.error('[MacroDeck] script tag load failed');
  };

  document.head.appendChild(script);
})();
