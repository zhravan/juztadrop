(function () {
  const toggle = document.querySelector('#menuToggle');
  const nav = document.querySelector('#siteNav');
  if (!toggle || !nav) return;

  const focusableSelector = 'a[href], button:not([disabled])';

  function focusableInNav() {
    return Array.from(nav.querySelectorAll(focusableSelector));
  }

  function setMenuOpen(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    document.body.classList.toggle('nav-open', open);
    if (open) {
      const first = focusableInNav()[0];
      first?.focus();
    } else {
      toggle.focus();
    }
  }

  toggle.setAttribute('aria-controls', 'siteNav');

  toggle.addEventListener('click', () => {
    setMenuOpen(!nav.classList.contains('open'));
  });

  nav.querySelectorAll('a').forEach((link) =>
    link.addEventListener('click', () => {
      if (nav.classList.contains('open')) setMenuOpen(false);
    }),
  );

  document.addEventListener('keydown', (event) => {
    const open = nav.classList.contains('open');
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      setMenuOpen(false);
      return;
    }
    if (!open || event.key !== 'Tab') return;
    const nodes = focusableInNav();
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
})();