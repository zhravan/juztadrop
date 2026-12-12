/**
 * Shared client for the read-only PayU transparency Worker.
 * Uses default fetch caching so CDN edge responses (Cache-Control) are respected.
 */
(function (global) {
  const PAYU_API = 'https://payu-transparency.zhravann.workers.dev';
  const PAYU_START_DATE = '2026-11-09';
  const SESSION_CACHE_TTL_MS = 5 * 60 * 1000;
  const MIN_FETCH_INTERVAL_MS = 15 * 1000;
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

  function sessionCacheKey(from, to) {
    return 'juztadrop-payu:v1:' + from + ':' + to;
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

  async function waitForClientPacing() {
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
      await waitForClientPacing();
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

    const work = fetchFromNetwork(from, to, options);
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