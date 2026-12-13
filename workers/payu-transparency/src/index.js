const PAGE = "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"theme-color\" content=\"#f7f8fa\"><title>Payment Transparency</title>\n<style>\n:root{font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:#18202b;background:#f7f8fa}*{box-sizing:border-box}body{margin:0}main{max-width:960px;margin:0 auto;padding:42px 20px}.head{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}.eyebrow{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#6b7280;font-weight:700}h1{font-size:30px;letter-spacing:-.04em;margin:5px 0}.muted{color:#6b7280;margin:0}.pill{font-size:12px;color:#16794b;background:#eaf6ef;border:1px solid #dce9e0;padding:7px 11px;border-radius:99px}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:24px 0}.card,.filter,.panel{background:white;border:1px solid #e7eaf0;border-radius:15px;padding:18px}.label{font-size:13px;color:#6b7280}.value{font-size:28px;font-weight:750;letter-spacing:-.04em;margin-top:8px}.filter{margin-bottom:16px}.filters{display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end;margin-top:13px}label{display:block;font-size:12px;color:#6b7280;margin-bottom:5px}input{width:100%;padding:10px;border:1px solid #e0e4eb;border-radius:9px;font:inherit}button{border:0;border-radius:9px;padding:11px 16px;background:#1d2938;color:white;font:inherit;font-weight:650;cursor:pointer}.quick{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}.quick button{padding:6px 10px;background:white;color:#394252;border:1px solid #e7eaf0;font-size:12px}.panel{padding:0;overflow:hidden}.panelhead{padding:17px 18px;border-bottom:1px solid #e7eaf0;display:flex;justify-content:space-between;gap:12px}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;min-width:520px}th,td{text-align:left;padding:13px 18px;border-bottom:1px solid #f0f1f4;font-size:13px}th{font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.06em}td:last-child,th:last-child{text-align:right}.ok{color:#16794b;font-weight:650}.notice,.empty{padding:20px;color:#6b7280;text-align:center}.notice{background:#fff8e9;color:#73551e;border:1px solid #f1dfb8;border-radius:12px;margin:16px 0}.foot{text-align:center;color:#6b7280;font-size:12px;margin:16px 0}\n@media(max-width:650px){main{padding:28px 14px}.cards{grid-template-columns:1fr}.value{font-size:24px}.filters{grid-template-columns:1fr 1fr}.filters button{grid-column:1/-1}}\n</style></head><body><main>\n<div class=\"head\"><div><div class=\"eyebrow\">Public collection record</div><h1>Payment transparency</h1><p class=\"muted\">Date-wise view of successful payments received.</p></div><span class=\"pill\">● Successful payments only</span></div>\n<div id=\"notice\" class=\"notice\" hidden></div>\n<div class=\"cards\"><div class=\"card\"><div class=\"label\">Successfully collected</div><div class=\"value\" id=\"total\">…</div></div><div class=\"card\"><div class=\"label\">Successful payments</div><div class=\"value\" id=\"count\">…</div></div><div class=\"card\"><div class=\"label\">Average payment</div><div class=\"value\" id=\"average\">…</div></div></div>\n<section class=\"filter\"><strong>Filter by date</strong><div class=\"quick\"><button type=\"button\" data-days=\"7\">Last 7 days</button><button type=\"button\" data-days=\"30\">Last 30 days</button><button type=\"button\" data-days=\"month\">This month</button></div><div class=\"filters\"><div><label for=\"from\">From</label><input type=\"date\" id=\"from\"></div><div><label for=\"to\">To</label><input type=\"date\" id=\"to\"></div><button id=\"apply\">Apply filter</button></div></section>\n<section class=\"panel\"><div class=\"panelhead\"><strong>Successful transactions</strong><span id=\"period\" class=\"muted\"></span></div><div class=\"scroll\"><table><thead><tr><th>Date</th><th>Reference</th><th>Mode</th><th>Amount</th></tr></thead><tbody id=\"rows\"></tbody></table></div><div id=\"empty\" class=\"empty\" hidden>No successful payments in this date range.</div></section>\n<p class=\"foot\">Only captured payment transactions are displayed. Customer contact details and payment credentials are never published.</p>\n</main><script>\nconst el=id=>document.getElementById(id);\nconst today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());\nconst shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};\nconst money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);\nconst displayDate=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');if(!m)return s;const d=new Date(Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3])));return new Intl.DateTimeFormat('en-IN',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(d)};\nfunction notice(s){el('notice').textContent=s;el('notice').hidden=false}\nasync function load(){const from=el('from').value,to=el('to').value;if(!from||!to||from>to){notice('Choose a valid date range.');return}el('notice').hidden=true;el('rows').replaceChildren();el('empty').hidden=true;el('apply').disabled=true;el('apply').textContent='Loading…';try{const r=await fetch('/api/public/transactions?from='+encodeURIComponent(from)+'&to='+encodeURIComponent(to));const d=await r.json();if(!r.ok)throw new Error(d.message||'Unable to fetch transactions');el('total').textContent=money(d.summary.totalAmount);el('count').textContent=d.summary.successfulPayments;el('average').textContent=money(d.summary.averageAmount);el('period').textContent=from+' – '+to;d.transactions.forEach(t=>{const tr=document.createElement('tr');[displayDate(t.date),t.reference,t.paymentMode].forEach(v=>{const td=document.createElement('td');td.textContent=v;tr.append(td)});const a=document.createElement('td');a.textContent=money(t.amount);tr.append(a);el('rows').append(tr)});el('empty').hidden=d.transactions.length!==0}catch(e){el('total').textContent='…';el('count').textContent='…';el('average').textContent='…';notice(e.message||'Unable to fetch payment data.')}finally{el('apply').disabled=false;el('apply').textContent='Apply filter'}}\nel('apply').addEventListener('click',load);document.querySelectorAll('[data-days]').forEach(b=>b.addEventListener('click',()=>{const t=today();el('to').value=t;el('from').value=b.dataset.days==='month'?t.slice(0,8)+'01':shift(t,-(Number(b.dataset.days)-1));load()}));\nconst t=today();el('to').value=t;el('from').value=shift(t,-6);load();\n</script></body></html>";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type, Cache-Control, Pragma",
  "Access-Control-Max-Age": "86400"
};
function reply(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    ...CORS, "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff", ...extra
  }});
}
function isDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return false;
  const d = new Date(s + "T00:00:00.000Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
function days(s) { return Date.parse(s + "T00:00:00.000Z") / 86400000; }
/** PayU reporting allows at most eight calendar days (inclusive) per upstream request. */
const PAYU_MAX_SEGMENT_DAY_SPAN = 7;
function segmentEnd(chunkStart, to) {
  return days(to) - days(chunkStart) > PAYU_MAX_SEGMENT_DAY_SPAN
    ? new Date((days(chunkStart) + PAYU_MAX_SEGMENT_DAY_SPAN) * 86400000).toISOString().slice(0, 10)
    : to;
}
function base64(buffer) {
  let binary = "";
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
async function auth(body, date, key, salt) {
  const encoder = new TextEncoder();

  // PayU v4 Transaction Reporting API authentication:
  // SHA512(request body + "|" + GMT date + "|" + merchant salt), lowercase hex.
  // Digest is retained because PayU's request examples include it, but it is
  // not part of the signing string in the documented SHA512 scheme.
  const digest = base64(await crypto.subtle.digest("SHA-256", encoder.encode(body)));
  const signingString = body + "|" + date + "|" + salt;
  const signatureBuffer = await crypto.subtle.digest("SHA-512", encoder.encode(signingString));
  const signature = Array.from(new Uint8Array(signatureBuffer))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");

  return {
    digest,
    authorization: 'hmac username="' + key + '", algorithm="sha512", headers="date", signature="' + signature + '"'
  };
}
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
function redactDiagnosticText(value, secrets = []) {
  let text = String(value ?? "");
  for (const secret of secrets) {
    if (secret) text = text.split(String(secret)).join("[redacted]");
  }
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[redacted-email]")
    .replace(/\b\+?\d[\d\s().-]{8,}\d\b/g, "[redacted-number]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+\/-]+=*/gi, "Bearer [redacted]")
    .replace(/(authorization|signature|merchant.?key|merchant.?salt|salt|key)(["'\s:=]+)[^,\s"'<>]+/gi, "$1$2[redacted]")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 280);
}
function extractPayUErrorDetails(responseText, key, salt) {
  if (!responseText) return { responseBody: "empty" };
  try {
    const payload = JSON.parse(responseText);
    const details = {};
    const fields = [
      "code", "errorCode", "error_code", "message", "msg", "error",
      "errorMessage", "error_description", "description", "statusMessage"
    ];
    const collect = (value, prefix = "") => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return;
      for (const field of fields) {
        if (Object.prototype.hasOwnProperty.call(value, field)) {
          const item = value[field];
          if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
            details[prefix + field] = typeof item === "string"
              ? redactDiagnosticText(item, [key, salt])
              : item;
          }
        }
      }
    };
    collect(payload);
    if (payload.error && typeof payload.error === "object") collect(payload.error, "error.");
    if (payload.data && typeof payload.data === "object") collect(payload.data, "data.");
    if (Array.isArray(payload.errors)) {
      details.errors = payload.errors.slice(0, 3).map(item => {
        const safe = {};
        if (item && typeof item === "object") {
          for (const field of ["code", "message", "description"]) {
            const value = item[field];
            if (typeof value === "string" || typeof value === "number") {
              safe[field] = typeof value === "string" ? redactDiagnosticText(value, [key, salt]) : value;
            }
          }
        }
        return safe;
      });
    }
    return Object.keys(details).length ? details : { responseFormat: "json", fields: Object.keys(payload).slice(0, 12) };
  } catch {
    return { responseFormat: "text", preview: redactDiagnosticText(responseText, [key, salt]) };
  }
}
function payUResponseHeaders(response) {
  const output = {};
  for (const name of ["date", "content-type", "x-request-id", "request-id", "x-correlation-id", "x-trace-id"]) {
    const value = response.headers.get(name);
    if (value) output[name] = value.slice(0, 160);
  }
  return output;
}
function retryDelay(response, attempt) {
  const retryAfter = response?.headers?.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(2000, seconds * 1000);
    const date = Date.parse(retryAfter);
    if (Number.isFinite(date)) return Math.max(0, Math.min(2000, date - Date.now()));
  }
  return Math.min(1000, 250 * (2 ** (attempt - 1)));
}
function cacheBypassRequested(request, url) {
  if (url.searchParams.get("fresh") === "1") return true;
  const directives = (request.headers.get("cache-control") || "")
    .toLowerCase().split(",").map(value => value.trim());
  const pragma = (request.headers.get("pragma") || "").toLowerCase();
  return directives.some(value => value === "no-cache" || value === "no-store" || value === "max-age=0")
    || pragma.split(",").some(value => value.trim() === "no-cache");
}
function noStore(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
const RATE_LIMIT_BUCKETS = {
  public: { limit: 60, periodSec: 60, prefix: "rl-public:" },
  fresh: { limit: 6, periodSec: 60, prefix: "rl-fresh:" },
  payu: { limit: 15, periodSec: 60, prefix: "rl-payu:" }
};
function clientKey(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = request.headers.get("CF-Connecting-IP")
    || (forwarded ? forwarded.split(",")[0].trim() : "")
    || "anonymous";
  return ip.slice(0, 64);
}
async function consumeRateLimit(cache, bucket, key) {
  const cacheKey = new Request(
    "https://rate-limit.juztadrop.internal/" + bucket.prefix + encodeURIComponent(key)
  );
  const now = Date.now();
  let windowStart = now;
  let count = 0;
  const cached = await cache.match(cacheKey);
  if (cached) {
    try {
      const state = await cached.json();
      if (state && state.expires > now) {
        windowStart = state.windowStart;
        count = state.count;
      }
    } catch {}
  }
  const periodMs = bucket.periodSec * 1000;
  const expires = windowStart + periodMs;
  if (count >= bucket.limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((expires - now) / 1000)),
      remaining: 0,
      limit: bucket.limit
    };
  }
  const nextCount = count + 1;
  await cache.put(cacheKey, new Response(JSON.stringify({
    windowStart,
    count: nextCount,
    expires
  }), {
    headers: { "Cache-Control": "max-age=" + bucket.periodSec }
  }));
  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: bucket.limit - nextCount,
    limit: bucket.limit
  };
}
function rateLimitHeaders(result) {
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(Math.max(0, result.remaining))
  };
}
function rateLimitedReply(message, code, result) {
  return reply({ message, code }, 429, {
    "Retry-After": String(result.retryAfterSec),
    ...rateLimitHeaders(result)
  });
}
function publicContributorName(firstValue, lastValue) {
  const clean = value => String(value || "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const first = clean(firstValue).split(" ")[0].slice(0, 40);
  const last = clean(lastValue).split(" ")[0].slice(0, 40);
  const generic = /^(anonymous|guest|unknown|test|payu-admin|n\/?a|na)$/i;
  if (!first || generic.test(first)) return "Anonymous contributor";
  const initial = last && !generic.test(last) ? " " + Array.from(last)[0].toUpperCase() + "." : "";
  return first + initial;
}
const ACTIVITY_SLUG = /^[a-z0-9][a-z0-9_-]{0,48}$/i;
function cleanPublicText(value) {
  return String(value || "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}
function looksLikePrivateActivityText(value) {
  const text = String(value || "");
  return /@/.test(text) || /\bhttps?:\/\//i.test(text) || /\b\+?\d[\d\s().-]{8,}\d\b/.test(text);
}
function isGenericActivityLabel(value) {
  return /^(community contribution|donation|contribution|payment|payu|order|product( info)?|justadrop)$/i.test(
    String(value || "").trim()
  );
}
function extractInvoiceActivityKey(details) {
  const values = [
    details.transactionId,
    details.productInfo,
    details.udf1,
    details.udf2,
    details.udf3,
    details.udf4,
    details.udf5
  ];
  for (const value of values) {
    const match = String(value || "").match(/\b(INV[A-Za-z0-9]{8,})\b/);
    if (match) return match[1].toLowerCase();
  }
  return "";
}
function publicActivityFields(details) {
  const udf1 = cleanPublicText(details.udf1);
  const productInfo = cleanPublicText(details.productInfo);
  const output = {};
  const invoiceKey = extractInvoiceActivityKey(details);
  if (invoiceKey) output.activityKey = invoiceKey;
  if (udf1 && ACTIVITY_SLUG.test(udf1)) {
    output.activityKey = udf1.toLowerCase();
  } else if (udf1 && !looksLikePrivateActivityText(udf1) && !isGenericActivityLabel(udf1)) {
    output.activity = udf1;
  }
  if (!output.activity && productInfo && !looksLikePrivateActivityText(productInfo) && !isGenericActivityLabel(productInfo)) {
    output.activity = productInfo;
  }
  for (const field of ["udf2", "udf3", "udf4", "udf5"]) {
    if (output.activity) break;
    const candidate = cleanPublicText(details[field]);
    if (candidate && !looksLikePrivateActivityText(candidate) && !ACTIVITY_SLUG.test(candidate)) {
      output.activity = candidate;
    }
  }
  if (!output.activity) {
    output.activity = "Community contribution";
  }
  return output;
}
async function getPage(pageNumber, from, to, key, salt) {
  const body = JSON.stringify({ pageNumber, startDate: from, endDate: to, totalRecord: 50 });
  const date = new Date().toUTCString();
  const authentication = await auth(body, date, key, salt);
  const requestOptions = {
    method: "POST",
    headers: {
      "Accept": "application/json", "Content-Type": "application/json",
      "Date": date, "Digest": authentication.digest, "Authorization": authentication.authorization
    },
    body
  };
  let response = null;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      response = await fetch("https://info.payu.in/v4/reporting/transactions", requestOptions);
    } catch (error) {
      if (attempt < maxAttempts) {
        console.warn(JSON.stringify({
          message: "PayU reporting network attempt failed; retrying",
          page: pageNumber, attempt, maxAttempts
        }));
        await sleep(retryDelay(null, attempt));
        continue;
      }
      console.error(JSON.stringify({
        message: "PayU reporting network failure",
        page: pageNumber, attempts: attempt,
        error: redactDiagnosticText(error instanceof Error ? error.message : "Network error", [key, salt])
      }));
      const failure = new Error("Unable to reach the payment reporting service after retrying. Please try again shortly.");
      failure.code = "PAYU_NETWORK_ERROR";
      throw failure;
    }

    if (response.ok) break;
    const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
    if (retryable && attempt < maxAttempts) {
      console.warn(JSON.stringify({
        message: "PayU reporting returned a retryable status",
        status: response.status, page: pageNumber, attempt, maxAttempts
      }));
      await response.body?.cancel();
      await sleep(retryDelay(response, attempt));
      continue;
    }

    const responseText = await response.text();
    console.error(JSON.stringify({
      message: "PayU reporting API rejected request",
      status: response.status,
      page: pageNumber,
      attempts: attempt,
      responseHeaders: payUResponseHeaders(response),
      responseDetails: extractPayUErrorDetails(responseText, key, salt)
    }));

    const failure = new Error(
      response.status === 403
        ? "Payment reporting rejected the request (HTTP 403). Verify that Transaction Reporting API access is enabled and that the merchant credentials are authorized."
        : response.status === 401
          ? "Payment reporting authentication failed (HTTP 401). Verify the production merchant Key/Salt pair and configured signing method."
          : response.status === 400
            ? "Payment reporting rejected the date range (HTTP 400). Each upstream query is limited to eight calendar days; wider public ranges are assembled from smaller segments."
          : response.status === 429
            ? "Payment reporting rate-limited the request. Please retry shortly."
            : "Payment reporting service returned HTTP " + response.status + ". Please retry later."
    );
    failure.code = response.status === 403 ? "PAYU_FORBIDDEN"
      : response.status === 401 ? "PAYU_UNAUTHORIZED"
      : response.status === 429 ? "PAYU_RATE_LIMITED"
      : response.status >= 500 ? "PAYU_UPSTREAM_ERROR"
      : "PAYU_REQUEST_REJECTED";
    failure.upstreamStatus = response.status;
    throw failure;
  }

  if (!response || !response.ok) {
    const failure = new Error("Payment reporting request failed.");
    failure.code = "PAYU_REPORTING_ERROR";
    throw failure;
  }

  const responseText = await response.text();
  let data;
  try {
    data = JSON.parse(responseText);
  } catch {
    console.error(JSON.stringify({
      message: "PayU reporting API returned invalid JSON",
      page: pageNumber,
      responseHeaders: payUResponseHeaders(response),
      responseDetails: extractPayUErrorDetails(responseText, key, salt)
    }));
    const failure = new Error("Payment reporting returned an invalid response.");
    failure.code = "PAYU_INVALID_RESPONSE";
    failure.upstreamStatus = response.status;
    throw failure;
  }
  if (data.status !== 1 || !Array.isArray(data.result)) {
    console.error(JSON.stringify({
      message: "Unexpected PayU reporting response",
      page: pageNumber,
      status: data.status,
      responseDetails: extractPayUErrorDetails(responseText, key, salt)
    }));
    const failure = new Error("Payment reporting returned an unexpected response.");
    failure.code = "PAYU_UNEXPECTED_RESPONSE";
    failure.upstreamStatus = response.status;
    throw failure;
  }
  return data;
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "GET") return reply({ message: "Read-only service. Only GET requests are supported." }, 405, { Allow: "GET, OPTIONS" });
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(PAGE, { headers: {
        "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
      }});
    }
    if (url.pathname === "/health") return reply({ service: "payu-transparency", status: "online", mode: "read-only" });
    if (url.pathname !== "/api/public/transactions") return reply({ message: "Not found" }, 404);

    const from = url.searchParams.get("from"), to = url.searchParams.get("to");
    if (!isDate(from) || !isDate(to) || from > to) return reply({ message: "Provide valid from and to dates in YYYY-MM-DD format." }, 400);
    if (days(to) - days(from) > 365) return reply({ message: "Date range is limited to 366 days per request." }, 400);
    if (!env.PAYU_MERCHANT_KEY || !env.PAYU_MERCHANT_SALT) {
      return reply({ message: "Payment reporting is not connected yet. Add merchant credentials as Cloudflare Worker secrets after rotating any exposed credentials." }, 503);
    }

    const cache = caches.default;
    const ip = clientKey(request);
    const publicLimit = await consumeRateLimit(cache, RATE_LIMIT_BUCKETS.public, ip);
    if (!publicLimit.allowed) {
      return rateLimitedReply(
        "Too many transparency requests from this client. Please wait a moment and try again.",
        "RATE_LIMITED",
        publicLimit
      );
    }

    const cacheUrl = new URL(url.origin + url.pathname);
    cacheUrl.searchParams.set("from", from);
    cacheUrl.searchParams.set("to", to);
    const cacheKey = new Request(cacheUrl.toString(), { method: "GET" });
    const bypassCache = cacheBypassRequested(request, url);
    if (!bypassCache) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const headers = new Headers(cached.headers);
        Object.entries(rateLimitHeaders(publicLimit)).forEach(([name, value]) => headers.set(name, value));
        return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers });
      }
    }

    if (bypassCache) {
      const freshLimit = await consumeRateLimit(cache, RATE_LIMIT_BUCKETS.fresh, ip);
      if (!freshLimit.allowed) {
        return rateLimitedReply(
          "Too many forced refresh requests. Retry after a short wait or omit fresh=1 to use the shared cache.",
          "FRESH_RATE_LIMITED",
          freshLimit
        );
      }
    }

    const payuLimit = await consumeRateLimit(cache, RATE_LIMIT_BUCKETS.payu, ip);
    if (!payuLimit.allowed) {
      return rateLimitedReply(
        "Payment reporting refreshes are temporarily limited for this client. Retry shortly; the site may still show ledger data.",
        "UPSTREAM_RATE_LIMITED",
        payuLimit
      );
    }

    try {
      const all = [];
      let chunkStart = from;
      let totalPagesFetched = 0;
      while (chunkStart <= to) {
        const chunkEnd = segmentEnd(chunkStart, to);
        const first = await getPage(1, chunkStart, chunkEnd, env.PAYU_MERCHANT_KEY, env.PAYU_MERCHANT_SALT);
        const totalPages = Number(first.totalPages || (first.result.length ? 1 : 0));
        if (!Number.isInteger(totalPages) || totalPages < 0 || totalPages > 60) {
          return reply({ message: "Too many transactions in one date segment. Narrow the date range and retry." }, 422);
        }
        all.push(...first.result);
        totalPagesFetched += 1;
        for (let p = 2; p <= totalPages; p++) {
          totalPagesFetched += 1;
          if (totalPagesFetched > 100) return reply({ message: "Too many transactions to display in one request. Narrow the date range." }, 422);
          await sleep(100);
          const next = await getPage(p, chunkStart, chunkEnd, env.PAYU_MERCHANT_KEY, env.PAYU_MERCHANT_SALT);
          all.push(...next.result);
        }
        chunkStart = new Date((days(chunkEnd) + 1) * 86400000).toISOString().slice(0, 10);
        if (chunkStart <= to) await sleep(150);
      }
      const seen = new Set(), transactions = [];
      for (const item of all) {
        const d = item && item.transactionDetails ? item.transactionDetails : {};
        if (String(d.status || "").toLowerCase() !== "captured") continue;
        const id = String(d.id || item.payuId || "");
        const grossAmount = Number(d.amount);
        const actions = Array.isArray(item.transactionActionDetails) ? item.transactionActionDetails : [];
        const successfulRefunds = actions
          .filter(action =>
            String(action.actionType || "").toLowerCase() === "refund" &&
            String(action.status || "").toLowerCase() === "success"
          )
          .reduce((sum, action) => sum + (Number(action.amount) || 0), 0);
        const amount = Math.round((grossAmount - successfulRefunds) * 100) / 100;
        if (!id || seen.has(id) || !Number.isFinite(amount) || amount <= 0) continue;
        seen.add(id);
        const activityFields = publicActivityFields(d);
        const invoiceKey = extractInvoiceActivityKey(d);
        transactions.push({
          reference: "PAY-••••" + id.slice(-6),
          date: String(d.addedOn || d.updatedOn || ""),
          amount,
          paymentMode: String(d.mode || "OTHER").toUpperCase(),
          contributor: publicContributorName(d.firstName, d.lastName),
          ...(invoiceKey ? { paymentLinkInvoice: invoiceKey } : {}),
          ...activityFields
        });
      }
      transactions.sort((a,b) => b.date.localeCompare(a.date));
      const totalAmount = Math.round(transactions.reduce((s,t) => s + t.amount, 0) * 100) / 100;
      const count = transactions.length;
      const output = reply({ range: { from, to }, summary: {
        successfulPayments: count, totalAmount, averageAmount: count ? Math.round(totalAmount / count * 100) / 100 : 0, currency: "INR"
      }, transactions, source: "payment", statusFilter: "captured" }, 200, {
        "Cache-Control": "public, max-age=60, s-maxage=300",
        ...rateLimitHeaders(publicLimit)
      });
      ctx.waitUntil(cache.put(cacheKey, output.clone()));
      return bypassCache ? noStore(output) : output;
    } catch (error) {
      const code = error && typeof error.code === "string" ? error.code : "PAYU_REPORTING_ERROR";
      const upstreamStatus = error && Number.isInteger(error.upstreamStatus) ? error.upstreamStatus : undefined;
      console.error(JSON.stringify({
        message: "Public transactions request failed",
        code,
        upstreamStatus,
        error: error instanceof Error ? error.message : "Unknown error"
      }));
      return reply({
        message: error instanceof Error ? error.message : "Unable to fetch payment data.",
        code,
        ...(upstreamStatus ? { upstreamStatus } : {})
      }, 502);
    }
  }
};