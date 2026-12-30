// Runs before the page paints, so a dark-theme visitor never sees a light flash. A file, not inline, for the CSP.
try {
  var saved = localStorage.getItem('facesense_theme');
  var dark = saved === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : saved !== 'light';
  document.documentElement.classList.add(dark ? 'dark' : 'light');
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
} catch (e) {}
