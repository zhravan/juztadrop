/**
 * Shared client for the read-only PayU transparency Worker.
 * PayU accepts at most eight calendar days per upstream query, so wider ranges
 * are requested as consecutive segments and merged here (works even before the
 * Worker itself is redeployed with matching segmentation).
 */
(function (global) {
  const PAYU_API = 'https://payu-transparency.zhravann.workers.dev';
  const PAYU_START_DATE = '2026-11-09';
  /** Inclusive window: start + 7 days = 8 calendar days (PayU reporting limit). */
  const MAX_SEGMENT_DAY_SPAN = 7;
  const SESSION_CACHE_TTL_MS = 5 * 60 * 1000;
  const MIN_FETCH_INTERVAL_MS = 15 * 1000;
  const SEGMENT_PAUSE_MS = 250;
  const inflight = new Map();
  let lastNetworkFetchAt = 0;

  function todayIST() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  function referenceSuffix(value) {
    return String(value || '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(-6);
  }

  function parseDay(value) {
    return Date.parse(String(value) + 'T00:00:00.000Z') / 86400000;
  }

  function addDays(value, amount) {
    return new Date((parseDay(value) + amount) * 86400000).toISOString().slice(0, 10);
  }

  function listDateSegments(from, to) {
    const segments = [];
    let start = from;
    while (start <= to) {
      const end =
        parseDay(to) - parseDay(start) > MAX_SEGMENT_DAY_SPAN
          ? addDays(start, MAX_SEGMENT_DAY_SPAN)
          : to;
      segments.push({ from: start, to: end });
      start = addDays(end, 1);
    }
    return segments;
  }

  function transactionKey(transaction) {
    return [
      transaction.reference,
      transaction.date,
      transaction.amount,
      transaction.activityKey || '',
    ].join('|');
  }

  function mergeTransactionPayloads(from, to, payloads) {
    const seen = new Set();
    const transactions = [];
    for (const payload of payloads) {
      for (const transaction of payload.transactions || []) {
        const key = transactionKey(transaction);
        if (seen.has(key)) continue;
        seen.add(key);
        transactions.push(transaction);
      }
    }
    transactions.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const totalAmount = Math.round(
      transactions.reduce((sum, item) => sum + Number(item.amount || 0), 0) * 100,
    ) / 100;
    const count = transactions.length;
    return {
      range: { from, to },
      summary: {
        successfulPayments: count,
        totalAmount,
        averageAmount: count ? Math.round((totalAmount / count) * 100) / 100 : 0,
        currency: 'INR',
      },
      transactions,
      source: 'PayU',
      statusFilter: 'captured',
    };
  }

  function sessionCacheKey(from, to) {
    return 'juztadrop-payu:v2:' + from + ':' + to;
  }

  function readSessionCache(from, to) {
    try {
      const raw = sessionStorage.getItem(sessionCacheKey(from, to));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || Date.now() > parsed.expires) {
        sessionStorage.removeItem(sessionCacheKey(from, to));
        return null;
      }
      return parsed.data;
    } catch {
      return null;
    }
  }

  function writeSessionCache(from, to, data) {
    try {
      sessionStorage.setItem(
        sessionCacheKey(from, to),
        JSON.stringify({ expires: Date.now() + SESSION_CACHE_TTL_MS, data }),
      );
    } catch {}
  }

  function isRetryableStatus(status) {
    return status === 408 || status === 503 || (status >= 502 && status <= 504);
  }

  function parseRetryAfterMs(response) {
    const header = response.headers.get('retry-after');
    if (!header) return 0;
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
    const date = Date.parse(header);
    return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 0;
  }

  async function waitForClientPacing(options) {
    if (options && options.skipGlobalPacing) return;
    const elapsed = Date.now() - lastNetworkFetchAt;
    if (elapsed < MIN_FETCH_INTERVAL_MS) {
      await new Promise((resolve) => setTimeout(resolve, MIN_FETCH_INTERVAL_MS - elapsed));
    }
  }

  async function fetchFromNetwork(from, to, options = {}) {
    const url = new URL('/api/public/transactions', PAYU_API);
    url.searchParams.set('from', from);
    url.searchParams.set('to', to);

    const attempts = Number(options.attempts) > 0 ? Number(options.attempts) : 2;
    let lastError = null;

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      await waitForClientPacing(options);
      try {
        lastNetworkFetchAt = Date.now();
        const response = await fetch(url.toString(), {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: options.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const error = new Error(
            data.message ||
              (response.status === 429
                ? 'Transparency feed is temporarily rate limited. Please wait a moment and refresh.'
                : response.status === 503
                  ? 'PayU credentials have not been configured on the secure Worker yet.'
                  : 'PayU transaction feed is unavailable.'),
          );
          error.status = response.status;
          error.code = data.code;
          if (response.status === 429 && attempt < attempts) {
            const retryAfterMs = parseRetryAfterMs(response) || 1000 * attempt;
            await new Promise((resolve) => setTimeout(resolve, retryAfterMs));
            continue;
          }
          throw error;
        }
        return data;
      } catch (error) {
        lastError = error;
        const status = error && typeof error.status === 'number' ? error.status : 0;
        const networkFailure = error instanceof TypeError;
        if (attempt >= attempts || (!isRetryableStatus(status) && !networkFailure)) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, 350 * attempt));
      }
    }

    throw lastError || new Error('PayU transaction feed is unavailable.');
  }

  async function fetchSegmentedRange(from, to, options = {}) {
    const segments = listDateSegments(from, to);
    const segmentOptions = { ...options, skipGlobalPacing: true };
    const payloads = [];

    for (let index = 0; index < segments.length; index += 1) {
      const segment = segments[index];
      if (index > 0) {
        await new Promise((resolve) => setTimeout(resolve, SEGMENT_PAUSE_MS));
      }
      payloads.push(await fetchFromNetwork(segment.from, segment.to, segmentOptions));
    }

    return mergeTransactionPayloads(from, to, payloads);
  }

  async function fetchPublicTransactions(from, to, options = {}) {
    const bypassCache = Boolean(options.bypassCache);

    if (!bypassCache) {
      const cached = readSessionCache(from, to);
      if (cached) return cached;
    }

    const dedupeKey = from + '|' + to + '|' + (bypassCache ? 'fresh' : 'cached');
    if (inflight.has(dedupeKey)) {
      return inflight.get(dedupeKey);
    }

    const needsSegments = parseDay(to) - parseDay(from) > MAX_SEGMENT_DAY_SPAN;
    const work = needsSegments
      ? fetchSegmentedRange(from, to, options)
      : fetchFromNetwork(from, to, options);

    inflight.set(dedupeKey, work);
    try {
      const data = await work;
      if (!bypassCache) writeSessionCache(from, to, data);
      return data;
    } finally {
      inflight.delete(dedupeKey);
    }
  }

  global.JuztaDropPayU = {
    PAYU_API,
    PAYU_START_DATE,
    todayIST,
    referenceSuffix,
    fetchPublicTransactions,
  };
})(typeof window !== 'undefined' ? window : globalThis);