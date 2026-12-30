// Runs before the page paints, so a dark-theme visitor never sees a light flash. A file, not inline, for the CSP.
try {
  var saved = localStorage.getItem('facesense_theme');
  var dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.add(dark ? 'dark' : 'light');
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
} catch (e) {}
