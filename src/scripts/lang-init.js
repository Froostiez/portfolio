(function () {
  // Runs in <head>, before the first display: picks the language of the page.
  // The security policy allows this exact text (its hash is computed in astro.config.mjs).
  var l = null;
  try { l = localStorage.getItem('lang'); } catch (e) {}
  if (l !== 'fr' && l !== 'en') l = (navigator.language || 'fr').slice(0, 2) === 'fr' ? 'fr' : 'en';
  document.documentElement.dataset.lang = l;
  document.documentElement.lang = l;
})();
