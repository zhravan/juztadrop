(function () {
  const root = document.querySelector('#homeInitiatives');
  const Initiatives = window.justadropInitiatives;
  if (!root || !Initiatives) return;

  function activitiesMarkup(item) {
    if (!item.activities.length) return '';
    return (
      '<ul class="home-feature__list">' +
      item.activities.map((line) => '<li>' + Initiatives.esc(line) + '</li>').join('') +
      '</ul>'
    );
  }

  function posterMarkup(item, compact) {
    const figureClass = compact
      ? 'home-initiative__poster home-initiative__poster--compact'
      : 'home-initiative__poster';
    if (item.poster) {
      const caption = item.poster.caption
        ? '<figcaption>' + Initiatives.esc(item.poster.caption) + '</figcaption>'
        : item.poster.illustrative
          ? '<figcaption>Illustrative image. Official poster to be published.</figcaption>'
          : '';
      return (
        '<figure class="' +
        figureClass +
        '">' +
        '<img src="' +
        Initiatives.esc(item.poster.src) +
        '" alt="' +
        Initiatives.esc(item.poster.alt) +
        '" width="960" height="1200" loading="lazy" decoding="async" />' +
        caption +
        '</figure>'
      );
    }
    return (
      '<div class="' +
      figureClass +
      ' home-initiative__poster--empty" aria-hidden="true">' +
      '<span>Poster space</span>' +
      '</div>'
    );
  }

  function initiativePanelMarkup(item, index, total, prefix) {
    const season = item.season
      ? '<p class="home-feature__season">' + Initiatives.esc(item.season) + '</p>'
      : '';
    const kind = item.kind
      ? '<p class="home-initiative__kind">' + Initiatives.esc(item.kind.replace(/_/g, ' ')) + '</p>'
      : '';
    const summary = item.summary ? '<p>' + Initiatives.esc(item.summary) + '</p>' : '';
    const panelId = prefix + '-initiative-' + Initiatives.esc(item.id);
    const tabId = prefix + '-item-tab-' + Initiatives.esc(item.id);
    return (
      '<article class="home-initiative" id="' +
      panelId +
      '" data-initiative-id="' +
      Initiatives.esc(item.id) +
      '" data-index="' +
      index +
      '" role="tabpanel"' +
      (total > 1 ? ' aria-labelledby="' + tabId + '"' : '') +
      (index === 0 ? '' : ' hidden') +
      '>' +
      '<div class="home-initiative__copy">' +
      kind +
      '<h3 class="home-feature__title">' +
      Initiatives.esc(item.title) +
      '</h3>' +
      season +
      summary +
      activitiesMarkup(item) +
      '<div class="home-feature__actions btn-group">' +
      '<a class="btn btn--primary" href="' +
      Initiatives.esc(item.contributeHref) +
      '">Support this initiative</a>' +
      '<a class="btn btn--secondary" href="' +
      Initiatives.esc(item.ledgerHref) +
      '">See the public ledger</a>' +
      '</div></div>' +
      posterMarkup(item, false) +
      '</article>'
    );
  }

  function itemSwitcherMarkup(items, prefix) {
    if (items.length < 2) return '';
    const tabs = items
      .map((item, index) => {
        const selected = index === 0;
        return (
          '<button type="button" class="home-initiative-switch__tab' +
          (selected ? ' is-active' : '') +
          '" role="tab" id="' +
          prefix +
          '-item-tab-' +
          Initiatives.esc(item.id) +
          '" aria-selected="' +
          String(selected) +
          '" aria-controls="' +
          prefix +
          '-initiative-' +
          Initiatives.esc(item.id) +
          '" data-index="' +
          index +
          '" tabindex="' +
          (selected ? '0' : '-1') +
          '">' +
          Initiatives.esc(item.title) +
          '</button>'
        );
      })
      .join('');

    return (
      '<div class="home-initiative-switch" data-item-switch="' +
      prefix +
      '">' +
      '<div class="home-initiative-switch__tabs" role="tablist" aria-label="Active initiatives">' +
      tabs +
      '</div>' +
      '<div class="home-initiative-switch__controls">' +
      '<button type="button" class="home-initiative-switch__nav" data-dir="-1" aria-label="Previous initiative">' +
      '<span aria-hidden="true">←</span></button>' +
      '<p class="home-initiative-switch__status" data-switch-status aria-live="polite">1 / ' +
      items.length +
      '</p>' +
      '<button type="button" class="home-initiative-switch__nav" data-dir="1" aria-label="Next initiative">' +
      '<span aria-hidden="true">→</span></button>' +
      '</div></div>'
    );
  }

  function pastMarkup(items) {
    if (!items.length) {
      return '<p class="home-feature__empty">No past initiatives are published yet.</p>';
    }
    return (
      '<ul class="home-past__grid">' +
      items
        .map((item) => {
          const when = item.season || item.startsOn || '';
          const blurb = item.summary
            ? '<p>' + Initiatives.esc(item.summary) + '</p>'
            : activitiesMarkup(item);
          return (
            '<li class="home-past__item" data-initiative-id="' +
            Initiatives.esc(item.id) +
            '">' +
            posterMarkup(item, true) +
            '<div class="home-past__copy">' +
            '<h3>' +
            Initiatives.esc(item.title) +
            '</h3>' +
            (when ? '<p class="home-past__season">' + Initiatives.esc(when) + '</p>' : '') +
            blurb +
            '</div></li>'
          );
        })
        .join('') +
      '</ul>'
    );
  }

  function activeMarkup(items) {
    if (!items.length) {
      return (
        '<p class="home-feature__empty">No active initiative is published right now.</p>' +
        '<a class="home-ledger__link" href="./transparency.html">See the public ledger →</a>'
      );
    }
    return (
      itemSwitcherMarkup(items, 'active') +
      '<div class="home-initiatives' +
      (items.length > 1 ? ' home-initiatives--switcher' : '') +
      '">' +
      items.map((item, index) => initiativePanelMarkup(item, index, items.length, 'active')).join('') +
      '</div>'
    );
  }

  function bindItemSwitcher(scope, items) {
    if (items.length < 2) return;
    const switcher = scope.querySelector('[data-item-switch]');
    if (!switcher) return;
    const panels = [...scope.querySelectorAll('.home-initiative')];
    const tabs = [...switcher.querySelectorAll('.home-initiative-switch__tab')];
    const status = switcher.querySelector('[data-switch-status]');
    const tablist = switcher.querySelector('[role="tablist"]');
    let current = 0;

    function show(index) {
      current = ((index % items.length) + items.length) % items.length;
      panels.forEach((panel, i) => {
        panel.hidden = i !== current;
      });
      tabs.forEach((tab, i) => {
        const on = i === current;
        tab.classList.toggle('is-active', on);
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
      });
      if (status) status.textContent = current + 1 + ' / ' + items.length;
      const hashId = items[current] && items[current].id;
      if (hashId && window.history && window.history.replaceState) {
        const url = new URL(window.location.href);
        url.hash = 'initiative-' + hashId;
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    }

    switcher.querySelectorAll('[data-dir]').forEach((button) => {
      button.addEventListener('click', () => {
        show(current + Number(button.getAttribute('data-dir') || 0));
      });
    });
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => show(Number(tab.getAttribute('data-index') || 0)));
    });
    if (tablist) {
      tablist.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          event.preventDefault();
          show(current + 1);
          tabs[current].focus();
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          event.preventDefault();
          show(current - 1);
          tabs[current].focus();
        } else if (event.key === 'Home') {
          event.preventDefault();
          show(0);
          tabs[0].focus();
        } else if (event.key === 'End') {
          event.preventDefault();
          show(items.length - 1);
          tabs[items.length - 1].focus();
        }
      });
    }

    const hash = String(window.location.hash || '').replace(/^#/, '');
    let start = 0;
    if (hash.startsWith('initiative-')) {
      const id = hash.slice('initiative-'.length);
      const found = items.findIndex((item) => item.id === id);
      if (found >= 0) start = found;
    }
    show(start);
  }

  function bindScopeTabs(activeItems) {
    const tabs = [...root.querySelectorAll('[data-scope-tab]')];
    const panels = {
      active: root.querySelector('#initiatives-panel-active'),
      past: root.querySelector('#initiatives-panel-past'),
    };

    function showScope(scope) {
      tabs.forEach((tab) => {
        const on = tab.getAttribute('data-scope-tab') === scope;
        tab.classList.toggle('is-active', on);
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
      });
      Object.keys(panels).forEach((key) => {
        if (panels[key]) panels[key].hidden = key !== scope;
      });
      if (window.history && window.history.replaceState) {
        const url = new URL(window.location.href);
        if (scope === 'past') {
          url.hash = 'initiatives-past';
        } else if (activeItems[0]) {
          const currentPanel = panels.active && panels.active.querySelector('.home-initiative:not([hidden])');
          const id =
            (currentPanel && currentPanel.getAttribute('data-initiative-id')) || activeItems[0].id;
          url.hash = 'initiative-' + id;
        } else {
          url.hash = 'initiatives-active';
        }
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => showScope(tab.getAttribute('data-scope-tab')));
    });

    const hash = String(window.location.hash || '').replace(/^#/, '');
    if (hash === 'initiatives-past') showScope('past');
    else showScope('active');
  }

  function render(snapshot) {
    const active = snapshot.featured || [];
    const past = snapshot.past || [];

    root.innerHTML =
      '<div class="home-initiative-scope">' +
      '<div class="home-initiative-switch__tabs home-initiative-scope__tabs" role="tablist" aria-label="Initiative status">' +
      '<button type="button" class="home-initiative-switch__tab is-active" role="tab" id="initiatives-tab-active" data-scope-tab="active" aria-selected="true" aria-controls="initiatives-panel-active" tabindex="0">Active</button>' +
      '<button type="button" class="home-initiative-switch__tab" role="tab" id="initiatives-tab-past" data-scope-tab="past" aria-selected="false" aria-controls="initiatives-panel-past" tabindex="-1">Past</button>' +
      '</div></div>' +
      '<div id="initiatives-panel-active" class="home-initiative-scope__panel" role="tabpanel" aria-labelledby="initiatives-tab-active">' +
      activeMarkup(active) +
      '</div>' +
      '<div id="initiatives-panel-past" class="home-initiative-scope__panel" role="tabpanel" aria-labelledby="initiatives-tab-past" hidden>' +
      pastMarkup(past) +
      '</div>';

    bindItemSwitcher(root.querySelector('#initiatives-panel-active'), active);
    bindScopeTabs(active);
  }

  async function load() {
    root.setAttribute('aria-busy', 'true');
    try {
      const snapshot = await Initiatives.loadInitiativeSnapshot();
      render(snapshot);
    } catch (error) {
      root.innerHTML =
        '<p class="home-feature__empty">Initiatives could not be loaded right now.</p>' +
        '<a class="home-ledger__link" href="./transparency.html">See the public ledger →</a>';
    } finally {
      root.setAttribute('aria-busy', 'false');
    }
  }

  load();
})();
