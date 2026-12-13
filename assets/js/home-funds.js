(function () {
  const balanceEl = document.querySelector('#balance');
  const receivedEl = document.querySelector('#homeReceived');
  const spentEl = document.querySelector('#homeSpent');
  const metaEl = document.querySelector('#fundsMeta');
  const statGrid = document.querySelector('.stat-grid--home');
  const Funds = window.justadropFunds;
  if ((!balanceEl && !receivedEl && !spentEl) || !Funds) return;

  function setBusy(busy) {
    if (statGrid) statGrid.setAttribute('aria-busy', String(busy));
  }

  function setError(message) {
    [balanceEl, receivedEl, spentEl].forEach((el) => {
      if (el) el.textContent = 'Unavailable';
    });
    if (metaEl) {
      metaEl.textContent = message;
      metaEl.classList.add('is-error');
    }
    setBusy(false);
  }

  async function load() {
    setBusy(true);
    try {
      const snapshot = await Funds.loadFundSnapshot({
        PayU: window.justadropPayU,
        includeEntries: false,
      });
      if (!snapshot.ledgerOk && !snapshot.payuOk) {
        setError('Totals could not be loaded. Open Transparency for the ledger.');
        return;
      }

      const { verified } = snapshot;
      if (receivedEl) receivedEl.textContent = Funds.money(verified.received);
      if (spentEl) spentEl.textContent = Funds.money(verified.spent);
      if (balanceEl) {
        balanceEl.removeAttribute('title');
        balanceEl.textContent = Funds.money(verified.balance);
      }

      if (metaEl) {
        metaEl.classList.remove('is-error');
        metaEl.textContent = snapshot.metaLine;
      }
      setBusy(false);
    } catch (error) {
      setError('Totals could not be loaded. Open Transparency for the ledger.');
    }
  }

  load();
})();
