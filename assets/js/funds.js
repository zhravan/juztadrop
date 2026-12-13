/**
 * Shared fund totals for Just A Drop.
 * Verified totals come from data/ledger/summary.json.
 * Entry history is sharded by year under data/ledger/YYYY.json.
 * Captured payments are provisional until reconciled into a year file.
 */
(function (global) {
  const LEDGER_SUMMARY_URL = './data/ledger/summary.json';
  const LEDGER_INDEX_URL = './data/ledger/index.json';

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

  function mapPayuTransactions(transactions, ledgerEntries, PayU, extraSuffixes) {
    const ledgerRefs = new Set(
      ledgerEntries.map((entry) => referenceSuffix(entry.reference, PayU)).filter(Boolean),
    );
    (Array.isArray(extraSuffixes) ? extraSuffixes : []).forEach((suffix) => {
      const normalized = String(suffix || '')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(-6);
      if (normalized) ledgerRefs.add(normalized);
    });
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
        paymentMode: String(transaction.paymentMode || 'PAYMENT').toUpperCase().replace(/^PAYU$/, 'PAYMENT'),
        amount: Number(transaction.amount),
        reference: String(transaction.reference || ''),
        source: 'payu',
      }))
      .filter(
        (entry) => isValidDay(entry.date) && Number.isFinite(entry.amount) && entry.amount > 0,
      );
  }

  async function fetchJson(url) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Failed to load ' + url);
    return response.json();
  }

  async function loadSummary() {
    const data = await fetchJson(LEDGER_SUMMARY_URL);
    const verified = data.verified || {};
    const received = Number(verified.received);
    const spent = Number(verified.spent);
    const balance =
      verified.balance != null ? Number(verified.balance) : received - spent;
    return {
      currency: data.currency || 'INR',
      updatedAt: data.updated_at || null,
      entryCount: Number(data.entry_count) || 0,
      referenceSuffixes: Array.isArray(data.reference_suffixes) ? data.reference_suffixes : [],
      verified: {
        received: Number.isFinite(received) ? received : 0,
        spent: Number.isFinite(spent) ? spent : 0,
        balance: Number.isFinite(balance) ? balance : 0,
      },
      raw: data,
    };
  }

  async function loadLedgerEntries(options = {}) {
    const index = await fetchJson(LEDGER_INDEX_URL);
    const years = Array.isArray(index.years) ? index.years : [];
    const wanted = options.years
      ? years.filter((year) => options.years.includes(Number(year)))
      : years;
    const shards = await Promise.all(
      wanted.map(async (year) => {
        const data = await fetchJson('./data/ledger/' + year + '.json');
        return filterVerifiedLedgerEntries(data.entries);
      }),
    );
    return shards.flat();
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
   * @param {{ PayU?: object, includeEntries?: boolean }} options
   * includeEntries defaults to true (Transparency). Homepage can pass false and
   * still get provisional payments via summary reference_suffixes.
   */
  async function loadFundSnapshot(options = {}) {
    const PayU = options.PayU || global.justadropPayU;
    const includeEntries = options.includeEntries !== false;
    const warnings = [];
    let ledgerOk = false;
    let ledgerUpdatedAt = null;
    let ledgerEntries = [];
    let summarySuffixes = [];
    let verified = { received: 0, spent: 0, balance: 0 };

    try {
      const summary = await loadSummary();
      verified = summary.verified;
      ledgerUpdatedAt = summary.updatedAt;
      summarySuffixes = summary.referenceSuffixes;
      ledgerOk = true;
    } catch (error) {
      warnings.push('published ledger summary incomplete');
    }

    if (includeEntries) {
      try {
        ledgerEntries = await loadLedgerEntries();
        if (!ledgerOk) {
          verified = {
            received: sumByType(ledgerEntries, 'income'),
            spent: sumByType(ledgerEntries, 'expense'),
            balance: 0,
          };
          verified.balance = verified.received - verified.spent;
          ledgerOk = true;
        }
      } catch (error) {
        warnings.push('published ledger history incomplete');
      }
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
      warnings.push('Payment feed unavailable');
    }

    const payuEntries = mapPayuTransactions(payuRaw, ledgerEntries, PayU, summarySuffixes);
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
          ? 'Payments captured (provisional): ' + money(provisionalPayuReceived) + ' — not in verified totals'
          : 'Payment feed checked; no provisional rows',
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
      verified,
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
    loadSummary,
    loadLedgerEntries,
    filterVerifiedLedgerEntries,
    mapPayuTransactions,
    referenceSuffix,
  };
})(typeof window !== 'undefined' ? window : globalThis);
