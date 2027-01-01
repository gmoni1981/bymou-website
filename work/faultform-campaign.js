(() => {
  for (const video of document.querySelectorAll('video[data-ff-film]')) {
    const film = video.parentElement;
    const controls = film.querySelector('.ff-campaign-controls');
    const play = controls.querySelector('[data-film-play]');
    const sound = controls.querySelector('[data-film-sound]');
    const status = film.querySelector('.ff-film-status');

    function sync() {
      play.textContent = video.ended ? 'Replay film' : video.paused ? 'Play film' : 'Pause film';
      sound.textContent = video.muted ? 'Enable sound' : 'Mute sound';
    }
    function showError() {
      status.textContent = 'The film could not play. Please try again.';
      status.hidden = false;
    }
    play.addEventListener('click', () => {
      status.hidden = true;
      if (video.paused) video.play().catch(showError);
      else video.pause();
    });
    sound.addEventListener('click', () => { video.muted = !video.muted; });
    for (const event of ['play', 'pause', 'ended', 'volumechange']) video.addEventListener(event, sync);
    video.addEventListener('error', showError);
    video.controls = false;
    controls.hidden = false;
    sync();

    if (video.preload === 'none' && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        video.preload = 'metadata';
        observer.disconnect();
      }, {rootMargin: '400px'});
      observer.observe(video);
    }
  }
})();
