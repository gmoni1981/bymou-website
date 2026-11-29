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
          [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 580, delay, easing: 'ease-out', fill: 'backwards' }
        );
        if (target === video.parentElement) video.play().catch(() => {});
      }
    }
  }, { threshold: 0.12 });
  campaign.querySelectorAll('figure').forEach(figure => observer.observe(figure));
})();
