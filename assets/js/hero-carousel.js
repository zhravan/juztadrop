(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-carousel]').forEach((root) => {
    const frame = root.querySelector('.hero-carousel__frame');
    const slides = Array.from(root.querySelectorAll('.hero-carousel__slide'));
    const dots = Array.from(root.querySelectorAll('[data-carousel-dot]'));
    const count = root.querySelector('[data-carousel-count]');
    const prev = root.querySelector('[data-carousel-prev]');
    const next = root.querySelector('[data-carousel-next]');
    let index = 0;
    let timer = 0;

    function syncChrome() {
      dots.forEach((dot, dotIndex) => {
        const active = dotIndex === index;
        dot.setAttribute('aria-selected', String(active));
        dot.tabIndex = active ? 0 : -1;
      });
      if (count) count.textContent = index + 1 + ' / ' + slides.length;
    }

    function show(nextIndex) {
      const length = slides.length;
      const target = (nextIndex + length) % length;
      if (target === index && slides[target].classList.contains('is-active')) {
        syncChrome();
        return;
      }

      let delta = target - index;
      if (delta > length / 2) delta -= length;
      if (delta < -length / 2) delta += length;
      frame?.setAttribute('data-dir', delta < 0 ? 'prev' : 'next');

      const leaving = slides[index];
      slides.forEach((slide) => slide.classList.remove('is-leaving', 'is-active'));
      if (leaving) {
        leaving.classList.add('is-leaving');
        window.setTimeout(() => leaving.classList.remove('is-leaving'), 720);
      }
      if (frame) void frame.offsetWidth;

      index = target;
      slides[index].classList.add('is-active');
      slides.forEach((slide, slideIndex) => {
        slide.setAttribute('aria-hidden', String(slideIndex !== index));
      });
      syncChrome();
    }

    function stop() {
      window.clearInterval(timer);
      timer = 0;
    }

    function start() {
      if (reduceMotion || document.hidden) return;
      stop();
      timer = window.setInterval(() => show(index + 1), 7000);
    }

    prev?.addEventListener('click', () => {
      show(index - 1);
      start();
    });
    next?.addEventListener('click', () => {
      show(index + 1);
      start();
    });
    dots.forEach((dot, dotIndex) => {
      dot.addEventListener('click', () => {
        show(dotIndex);
        start();
      });
    });

    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', start);
    root.addEventListener('focusin', stop);
    root.addEventListener('focusout', (event) => {
      if (!root.contains(event.relatedTarget)) start();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });

    syncChrome();
    start();
  });
})();
