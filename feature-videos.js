/* Load video bytes near the viewport; posters and captions work without JS. */
(() => {
  const load = video => {
    video.querySelectorAll('source[data-src]').forEach(source => {
      source.src = source.dataset.src;
      delete source.dataset.src;
    });
    video.load();
  };
  const videos = document.querySelectorAll('video[data-lazy-video]');
  if (!('IntersectionObserver' in window)) { videos.forEach(load); return; }
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { load(entry.target); observer.unobserve(entry.target); }
  }), {rootMargin: '200px'});
  videos.forEach(video => observer.observe(video));
})();
