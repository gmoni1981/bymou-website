(() => {
  const campaign = document.querySelector('#ultima-campaign');
  if (!campaign) return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const video = campaign.querySelector('video');
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (!reducedMotion.matches) {
        const delay = target === video.parentElement && matchMedia('(min-width: 651px)').matches ? 140 : 0;
        target.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 580, delay, easing: 'ease-out', fill: 'backwards' }
        );
      }
    }
  }, { threshold: 0.12 });
  campaign.querySelectorAll('figure').forEach(figure => observer.observe(figure));
})();

document.querySelectorAll('.ultima-video-frame').forEach(frame => {
  const video = frame.querySelector('video');
  const button = frame.querySelector('button');

  function updateSound() {
    button.textContent = video.muted ? 'Sound off' : 'Sound on';
    button.setAttribute('aria-pressed', String(!video.muted));
  }

  video.addEventListener('volumechange', updateSound);
  button.addEventListener('click', () => {
    video.muted = !video.muted;
    video.play().catch(() => {});
    updateSound();
  });

  updateSound();
  button.hidden = false;
});

(() => {
  const film = document.querySelector('#ultima-founders-film video');
  if (!film) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new IntersectionObserver(([entry]) => {
    if (reduced.matches) return;
    if (entry.isIntersecting) film.play().catch(() => {});
    else film.pause();
  });

  reduced.addEventListener('change', () => {
    if (reduced.matches) film.pause();
    observer.unobserve(film);
    observer.observe(film);
  });
  observer.observe(film);
})();
