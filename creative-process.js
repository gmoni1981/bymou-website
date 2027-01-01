(() => {
  const track = document.getElementById('process-stages');
  const nav = document.querySelector('#creative-process .process-nav');
  const [previous, next] = nav.querySelectorAll('button');
  const count = nav.querySelector('.process-count');
  const stages = Array.from(track.children);
  const last = stages.length - 1;
  const number = n => String(n).padStart(2, '0');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = -1;

  function update() {
    const nearest = Math.round(track.scrollLeft / stages[0].getBoundingClientRect().width);
    const current = Math.min(last, Math.max(0, nearest));
    if (current === index) return;
    index = current;
    previous.disabled = index === 0;
    next.disabled = index === last;
    count.textContent = number(index + 1) + ' / ' + number(stages.length);
  }

  function go(to) {
    if (!stages[to]) return;
    track.scrollTo({left: stages[to].offsetLeft, behavior: reduced.matches || Math.abs(to - index) > 1 ? 'instant' : 'smooth'});
  }

  previous.addEventListener('click', () => go(index - 1));
  next.addEventListener('click', () => go(index + 1));
  track.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const keys = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last};
    if (!(event.key in keys)) return;
    event.preventDefault();
    go(keys[event.key]);
  });
  track.addEventListener('scroll', update, {passive: true});
  new ResizeObserver(update).observe(track);
  nav.hidden = false;
  update();
})();
