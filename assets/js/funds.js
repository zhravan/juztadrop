/**
 * Shared fund totals for Just A Drop.
 * Verified ledger rows are the published source of truth.
 * PayU captured payments are provisional until reconciled into the ledger.
 */
(function (global) {
  const LEDGER_URL = './data/ledger.json';

  function money(value) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);
  }

  function formatIst(dateLike) {
    const date = dateLike instanceof Date ? dateLike : new Date(dateLike);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(date);
  }

  function isValidDay(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
  }

  function referenceSuffix(value, PayU) {
    if (PayU && typeof PayU.referenceSuffix === 'function') {
      return PayU.referenceSuffix(value);
    }
    return String(value || '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(-6);
  }

  function filterVerifiedLedgerEntries(rawEntries) {
    return (Array.isArray(rawEntries) ? rawEntries : [])
      .filter(
        (entry) =>
          ['income', 'expense'].includes(entry.type) &&
          entry.status === 'verified' &&
          Number.isFinite(Number(entry.amount)) &&
          Number(entry.amount) >= 0 &&
          isValidDay(entry.date),
      )
      .map((entry) => ({
        ...entry,
        amount: Number(entry.amount),
        source: entry.source === 'PayU' ? 'payu' : entry.source === 'upi' ? 'upi' : 'ledger',
        verification: 'verified',
      }));
  }

  function sumByType(entries, type) {
    return entries
      .filter((entry) => entry.type === type)
      .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
  }

  function mapPayuTransactions(transactions, ledgerEntries, PayU) {
    const ledgerRefs = new Set(
      ledgerEntries.map((entry) => referenceSuffix(entry.reference, PayU)).filter(Boolean),
    );
    return (Array.isArray(transactions) ? transactions : [])
      .filter((transaction) => {
        const suffix = referenceSuffix(transaction.reference, PayU);
        return !suffix || !ledgerRefs.has(suffix);
      })
      .map((transaction) => ({
        id: 'payu-' + String(transaction.reference || transaction.date || 'entry'),
        type: 'income',
        status: 'pending',
        verification: 'provisional',
        date: String(transaction.date || '').slice(0, 10),
        contributor: String(transaction.contributor || 'Anonymous contributor'),
        activity: String(transaction.activity || '').trim(),
        activityKey: String(transaction.activityKey || '').trim().toLowerCase(),
        paymentLinkInvoice: String(transaction.paymentLinkInvoice || '').trim().toLowerCase(),
        paymentMode: String(transaction.paymentMode || 'PayU').toUpperCase(),
        amount: Number(transaction.amount),
        reference: String(transaction.reference || ''),
        source: 'payu',
      }))
      .filter(
        (entry) => isValidDay(entry.date) && Number.isFinite(entry.amount) && entry.amount > 0,
      );
  }

  async function loadLedger() {
    const response = await fetch(LEDGER_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error('Published ledger is unavailable.');
    const data = await response.json();
    return {
      currency: data.currency || 'INR',
      updatedAt: data.updated_at || null,
      entries: filterVerifiedLedgerEntries(data.entries),
      raw: data,
    };
  }

  async function loadPayu(PayU) {
    if (!PayU || typeof PayU.fetchPublicTransactions !== 'function') {
      return { ok: false, skipped: true, entries: [] };
    }
    const today = PayU.todayIST();
    if (today < PayU.PAYU_START_DATE) {
      return { ok: true, skipped: true, entries: [] };
    }
    const data = await PayU.fetchPublicTransactions(PayU.PAYU_START_DATE, today);
    return {
      ok: true,
      skipped: false,
      entries: data.transactions || [],
      checkedAt: new Date().toISOString(),
    };
  }

  /**
   * @returns {Promise<{
   *   ledgerOk: boolean,
   *   payuOk: boolean,
   *   payuSkipped: boolean,
   *   ledgerUpdatedAt: string|null,
   *   payuCheckedAt: string|null,
   *   ledgerEntries: object[],
   *   payuEntries: object[],
   *   entries: object[],
   *   verified: { received: number, spent: number, balance: number },
   *   provisionalPayuReceived: number,
   *   warnings: string[],
   *   metaLine: string
   * }>}
   */
  async function loadFundSnapshot(options = {}) {
    const PayU = options.PayU || global.justadropPayU;
    const warnings = [];
    let ledgerOk = false;
    let ledgerUpdatedAt = null;
    let ledgerEntries = [];

    try {
      const ledger = await loadLedger();
      ledgerEntries = ledger.entries;
      ledgerUpdatedAt = ledger.updatedAt;
      ledgerOk = true;
    } catch (error) {
      warnings.push('published ledger incomplete');
    }

    let payuOk = false;
    let payuSkipped = true;
    let payuCheckedAt = null;
    let payuRaw = [];
    try {
      const payu = await loadPayu(PayU);
      payuSkipped = Boolean(payu.skipped);
      if (!payu.skipped) {
        payuRaw = payu.entries;
        payuCheckedAt = payu.checkedAt || new Date().toISOString();
      }
      payuOk = Boolean(payu.ok);
    } catch (error) {
      payuOk = false;
      payuSkipped = false;
      warnings.push('PayU payment feed unavailable');
    }

    const payuEntries = mapPayuTransactions(payuRaw, ledgerEntries, PayU);
    const verifiedReceived = sumByType(ledgerEntries, 'income');
    const verifiedSpent = sumByType(ledgerEntries, 'expense');
    const provisionalPayuReceived = sumByType(payuEntries, 'income');

    const metaParts = [];
    if (ledgerUpdatedAt) {
      const stamped = formatIst(ledgerUpdatedAt);
      metaParts.push(stamped ? 'Ledger reconciled ' + stamped + ' IST' : 'Ledger reconciled');
    } else if (ledgerOk) {
      metaParts.push('Verified ledger has no reconciliation timestamp yet');
    }
    if (!payuSkipped && payuOk) {
      metaParts.push(
        provisionalPayuReceived > 0
          ? 'PayU captured (provisional): ' + money(provisionalPayuReceived) + ' — not in verified totals'
          : 'PayU feed checked; no provisional rows',
      );
    }
    if (warnings.length) metaParts.push('Note: ' + warnings.join('; '));

    return {
      ledgerOk,
      payuOk,
      payuSkipped,
      ledgerUpdatedAt,
      payuCheckedAt,
      ledgerEntries,
      payuEntries,
      entries: [...ledgerEntries, ...payuEntries],
      verified: {
        received: verifiedReceived,
        spent: verifiedSpent,
        balance: verifiedReceived - verifiedSpent,
      },
      provisionalPayuReceived,
      warnings,
      metaLine: metaParts.join(' · ') || 'Totals unavailable.',
      money,
      formatIst,
    };
  }

  global.justadropFunds = {
    money,
    formatIst,
    loadFundSnapshot,
    filterVerifiedLedgerEntries,
    mapPayuTransactions,
    referenceSuffix,
  };
})(typeof window !== 'undefined' ? window : globalThis);
