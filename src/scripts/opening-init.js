(function () {
  // Runs in <head>, before the first display: once per visit, and never with reduced motion.
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || sessionStorage.getItem('opened')) return;
    sessionStorage.setItem('opened', '1');
    document.documentElement.classList.add('opening');
  } catch (e) {}
})();
