(function () {
  const balanceEl = document.querySelector('#balance');
  const receivedEl = document.querySelector('#homeReceived');
  const spentEl = document.querySelector('#homeSpent');
  const metaEl = document.querySelector('#fundsMeta');
  const statGrid = document.querySelector('.stat-grid--home');
  if (!balanceEl && !receivedEl && !spentEl) return;

  const money = (value) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);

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
    let ledgerEntries = [];
    let ledgerOk = false;
    try {
      const response = await fetch('./data/ledger.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('ledger');
      const data = await response.json();
      ledgerEntries = (Array.isArray(data.entries) ? data.entries : []).filter(
        (entry) =>
          ['income', 'expense'].includes(entry.type) &&
          entry.status === 'verified' &&
          Number.isFinite(Number(entry.amount)) &&
          Number(entry.amount) >= 0 &&
          /^\d{4}-\d{2}-\d{2}$/.test(entry.date || ''),
      );
      ledgerOk = true;
    } catch (error) {}

    const PayU = window.justadropPayU;
    let payuEntries = [];
    let payuOk = false;
    try {
      if (PayU) {
        const today = PayU.todayIST();
        if (today >= PayU.PAYU_START_DATE) {
          const data = await PayU.fetchPublicTransactions(PayU.PAYU_START_DATE, today);
          payuOk = true;
          const ledgerRefs = new Set(
            ledgerEntries.map((entry) => PayU.referenceSuffix(entry.reference)).filter(Boolean),
          );
          payuEntries = (data.transactions || [])
            .filter((transaction) => {
              const suffix = PayU.referenceSuffix(transaction.reference);
              return !suffix || !ledgerRefs.has(suffix);
            })
            .map((transaction) => ({
              type: 'income',
              amount: Number(transaction.amount),
            }))
            .filter((entry) => Number.isFinite(entry.amount) && entry.amount > 0);
        } else {
          payuOk = true;
        }
      }
    } catch (error) {}

    if (!ledgerOk && !payuOk) {
      setError('Totals could not be loaded. Open Transparency for the ledger.');
      return;
    }

    const entries = [...ledgerEntries, ...payuEntries];
    const received = entries
      .filter((entry) => entry.type === 'income')
      .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
    const spent = entries
      .filter((entry) => entry.type === 'expense')
      .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);

    if (receivedEl) receivedEl.textContent = money(received);
    if (spentEl) spentEl.textContent = money(spent);
    if (balanceEl) {
      balanceEl.removeAttribute('title');
      balanceEl.textContent = money(received - spent);
    }

    if (metaEl) {
      metaEl.classList.remove('is-error');
      const updated = new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }).format(new Date());
      const parts = [];
      if (!ledgerOk) parts.push('published ledger incomplete');
      if (!payuOk) parts.push('live UPI feed unavailable');
      metaEl.textContent =
        'Totals updated ' +
        updated +
        ' IST' +
        (parts.length ? '. Note: ' + parts.join('; ') + '.' : '.');
    }
    setBusy(false);
  }

  load();
})();