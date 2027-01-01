(() => {
  const track = document.getElementById('process-stages');
  const section = track.closest('#creative-process');
  const nav = section.querySelector('.process-nav');
  const [previous, next] = nav.querySelectorAll('button');
  const count = nav.querySelector('.process-count');
  const rule = section.querySelector('.process-close');
  const stages = Array.from(track.children);
  const total = stages.length;
  const format = n => String(n).padStart(2, '0');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width, capacity, visible, limit, maxScroll, current;
  const clamp = value => Math.max(0, Math.min(1, value));

  function update() {
    const x = Math.min(maxScroll, Math.max(0, track.scrollLeft));
    const position = x / width;
    const index = Math.min(limit, Math.round(position));
    rule.style.setProperty('--process-position', (maxScroll ? x / maxScroll * limit / total * 100 : 0) + '%');

    // Keep the narrow preview to the numeral. Reveal its copy as it enters.
    stages.forEach((stage, i) => {
      const left = i - position;
      const coverage = Math.min(left + 1, capacity - left);
      const reveal = reduced.matches
        ? Number(visible === 1 || coverage > .3)
        : clamp((coverage - .3) / .55);
      const [number, text] = stage.children;
      number.style.transform = reduced.matches ? '' : 'translateY(' + (1 - reveal) * 6 + 'px)';
      text.style.transform = reduced.matches ? '' : 'translateY(' + (1 - reveal) * 10 + 'px)';
      text.style.opacity = reveal;
    });
    if (index === current) return;
    current = index;
    previous.disabled = index === 0;
    next.disabled = index === limit;
    const range = visible === 1 ? format(index + 1) : format(index + 1) + '–' + format(index + visible);
    count.textContent = range + ' / ' + format(total);
  }

  function measure() {
    width = stages[0].getBoundingClientRect().width;
    if (!width) return;
    capacity = track.clientWidth / width;
    visible = Math.floor(capacity + .01);
    limit = total - visible;
    maxScroll = track.scrollWidth - track.clientWidth;
    rule.style.setProperty('--process-fraction', visible / total);
    current = -1;
    update();
  }

  function go(index) {
    if (index < 0 || index > limit) return;
    track.scrollTo({
      left: index === limit ? maxScroll : index * width,
      behavior: reduced.matches || Math.abs(index - current) > 1 ? 'instant' : 'smooth'
    });
  }

  previous.addEventListener('click', () => go(current - 1));
  next.addEventListener('click', () => go(current + 1));
  track.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const keys = {ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: limit};
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    go(keys[event.key]);
  });

  // Native swipes and horizontal trackpads. A mouse wheel over the strip
  // advances one spread at a time and returns to page scrolling at either end.
  let lastStep = -Infinity;
  track.addEventListener('wheel', event => {
    if (event.ctrlKey || event.shiftKey || !event.cancelable || !event.deltaY ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY) || visible === 1) return;
    const direction = Math.sign(event.deltaY);
    if ((direction < 0 && current === 0) || (direction > 0 && current === limit)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.timeStamp - lastStep < 400) return;
    lastStep = event.timeStamp;
    go(current + direction);
  }, {passive: false});

  track.addEventListener('scroll', update, {passive: true});
  reduced.addEventListener('change', update);
  new ResizeObserver(measure).observe(track);
  nav.hidden = false;
  measure();

  if (window.gsap && !reduced.matches) {
    const entrance = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      entrance.disconnect();
      if (reduced.matches) return;
      const items = stages.slice(current, current + visible);
      const tween = window.gsap.from(items, {
        opacity: 0, y: 8, duration: .48, stagger: .065, ease: 'power2.out',
        clearProps: 'opacity,transform'
      });
      reduced.addEventListener('change', () => tween.progress(1), {once: true});
    }, {threshold: .1});
    entrance.observe(track);
  }
})();
