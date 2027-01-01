// Keep only the active district in GPU memory, especially on phones.
if (new URLSearchParams(location.search).get('visit') === 'gaoxin') {
  import('./gaoxin/play');
} else {
  import('./main');
}
