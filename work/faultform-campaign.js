(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  for (const video of document.querySelectorAll('video[data-ff-film]')) {
    const frame = video.parentElement;
    const play = frame.querySelector('[data-film-play]');
    const sound = frame.querySelector('[data-film-sound]');
    const status = frame.parentElement.querySelector('.ff-film-status');
    let visible = false;
    let manualPause = false;

    function sync() {
      play.setAttribute('aria-label', video.paused ? 'Play motion video' : 'Pause motion video');
      sound.setAttribute('aria-pressed', String(!video.muted));
    }
    function updateLoop() {
      video.loop = !reducedMotion.matches;
    }
    function updatePlayback() {
      if (!visible || document.hidden) {
        video.pause();
        video.muted = true;
      } else if (!reducedMotion.matches && !manualPause && video.paused) {
        // The dedicated playback surface remains usable if autoplay is blocked.
        video.play().catch(() => {});
      }
    }
    play.addEventListener('click', () => {
      status.hidden = true;
      if (video.paused) {
        manualPause = false;
        video.play().catch(() => {
          status.textContent = 'The motion video could not play. Please try again.';
          status.hidden = false;
        });
      } else {
        manualPause = true;
        video.pause();
      }
    });
    sound.addEventListener('click', () => { video.muted = !video.muted; });
    for (const event of ['play','pause','ended','volumechange']) video.addEventListener(event,sync);
    video.controls = false;
    play.hidden = sound.hidden = false;
    sync();
    updateLoop();

    reducedMotion.addEventListener('change', () => {
      updateLoop();
      if (reducedMotion.matches) video.pause();
      else updatePlayback();
    });
    document.addEventListener('visibilitychange', updatePlayback);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .35;
      updatePlayback();
    }, {threshold: [.35]});
    observer.observe(video);

    if (video.preload === 'none') {
      const preload = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        video.preload = 'metadata';
        preload.disconnect();
      }, {rootMargin: '400px'});
      preload.observe(video);
    }
  }
})();
