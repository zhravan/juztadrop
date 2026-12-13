/**
 * Community initiatives: summary + yearly shards under data/initiatives/.
 * Covers drives, causes, campaigns, and other published efforts.
 * Featured ids live in summary.json; full copy lives in YYYY.json.
 */
(function (global) {
  const SUMMARY_URL = './data/initiatives/summary.json';
  const INDEX_URL = './data/initiatives/index.json';

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function safeHref(value, fallback) {
    const href = String(value || '').trim();
    if (!href) return fallback;
    if (/^(https?:|mailto:|#|\/|\.\/)/i.test(href) && !/^javascript:/i.test(href)) {
      return href;
    }
    return fallback;
  }

  function safeImageSrc(value) {
    const src = String(value || '').trim();
    if (!src) return '';
    if (/^(https:\/\/|\.\/|\/)/i.test(src) && !/^javascript:/i.test(src)) {
      return src;
    }
    return '';
  }

  function normalisePoster(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const src = safeImageSrc(raw.src);
    if (!src) return null;
    return {
      src,
      alt: String(raw.alt || '').trim() || 'Initiative poster',
      caption: String(raw.caption || '').trim(),
      illustrative: Boolean(raw.illustrative),
    };
  }

  async function fetchJson(url) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Failed to load ' + url);
    return response.json();
  }

  function normaliseInitiative(raw, year) {
    if (!raw || typeof raw !== 'object') return null;
    const id = String(raw.id || '').trim();
    const status = String(raw.status || '').trim().toLowerCase();
    if (!id || !['featured', 'past', 'draft'].includes(status)) return null;
    const activities = Array.isArray(raw.activities)
      ? raw.activities.map((item) => String(item || '').trim()).filter(Boolean)
      : [];
    return {
      id,
      status,
      kind: String(raw.kind || '').trim().toLowerCase() || 'initiative',
      year: Number(year) || Number(raw.year) || null,
      season: String(raw.season || '').trim(),
      title: String(raw.title || '').trim() || id,
      summary: String(raw.summary || '').trim(),
      activities,
      startsOn: raw.starts_on ? String(raw.starts_on).slice(0, 10) : null,
      endsOn: raw.ends_on ? String(raw.ends_on).slice(0, 10) : null,
      activityKey: String(raw.activity_key || '').trim().toLowerCase(),
      contributeHref: safeHref(raw.contribute_href, './contribute.html#give-financial'),
      ledgerHref: safeHref(raw.ledger_href, './transparency.html'),
      poster: normalisePoster(raw.poster),
    };
  }

  async function loadSummary() {
    const data = await fetchJson(SUMMARY_URL);
    return {
      updatedAt: data.updated_at || null,
      featuredIds: Array.isArray(data.featured_ids)
        ? data.featured_ids.map((id) => String(id).trim()).filter(Boolean)
        : [],
      initiativeCount: Number(data.initiative_count) || 0,
      raw: data,
    };
  }

  async function loadAllInitiatives() {
    const index = await fetchJson(INDEX_URL);
    const years = Array.isArray(index.years) ? index.years : [];
    const shards = await Promise.all(
      years.map(async (year) => {
        const data = await fetchJson('./data/initiatives/' + year + '.json');
        const list = Array.isArray(data.initiatives) ? data.initiatives : [];
        return list
          .map((item) => normaliseInitiative(item, data.year != null ? data.year : year))
          .filter(Boolean);
      }),
    );
    return shards.flat();
  }

  async function loadInitiativeSnapshot() {
    const [summary, initiatives] = await Promise.all([loadSummary(), loadAllInitiatives()]);
    const byId = new Map(initiatives.map((item) => [item.id, item]));
    const fromSummary = summary.featuredIds
      .map((id) => byId.get(id))
      .filter((item) => item && item.status !== 'draft');
    const featured = fromSummary.length
      ? fromSummary
      : initiatives.filter((item) => item.status === 'featured');
    const featuredIds = new Set(featured.map((item) => item.id));
    const past = initiatives
      .filter((item) => item.status === 'past' && !featuredIds.has(item.id))
      .sort((a, b) => String(b.startsOn || '').localeCompare(String(a.startsOn || '')));

    return {
      ok: true,
      summary,
      initiatives,
      featured,
      past,
      esc,
      safeHref,
    };
  }

  global.justadropInitiatives = {
    loadSummary,
    loadAllInitiatives,
    loadInitiativeSnapshot,
    esc,
    safeHref,
  };
})(window);
