const reel = document.querySelector('.riot-closing-reel');
const observer = new IntersectionObserver(async ([entry]) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  try {
    const parts = await Promise.all(['aa', 'ab'].map(async suffix => {
      const response = await fetch('/public/projects/soft-riot/closing-reel.part-' + suffix);
      if (!response.ok) throw new Error('Campaign film unavailable');
      return response.blob();
    }));
    const url = URL.createObjectURL(new Blob(parts, {type: 'video/mp4'}));
    reel.src = url;
    window.addEventListener('pagehide', event => {
      if (!event.persisted) URL.revokeObjectURL(url);
    });
  } catch {
    reel.setAttribute('aria-label', 'SOFT RIOT UGC reel could not load');
    observer.observe(reel);
  }
}, {rootMargin: '240px 0px'});
observer.observe(reel);
