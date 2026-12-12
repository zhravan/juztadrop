(function () {
  const UPI_VPA = 'justadrop@ybl';
  const PAYEE_NAME = 'Just A Drop';

  const form = document.querySelector('#upiContributeForm');
  if (!form) return;

  const amountInput = form.querySelector('#upiAmount');
  const amountError = form.querySelector('#upiAmountError');
  const statusEl = form.querySelector('#upiFormStatus');
  const copyBtn = form.querySelector('#copyUpiId');

  function setStatus(message, tone) {
    if (!statusEl) return;
    statusEl.textContent = message || '';
    statusEl.classList.remove('is-success', 'is-error');
    if (tone) statusEl.classList.add(tone === 'error' ? 'is-error' : 'is-success');
  }

  function parseAmount(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return { ok: true, value: null };
    const normalised = trimmed.replace(/,/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(normalised)) {
      return { ok: false, message: 'Enter a number in rupees, up to two decimal places (example: 30 or 99.50).' };
    }
    const value = Number(normalised);
    if (!Number.isFinite(value) || value <= 0) {
      return { ok: false, message: 'Amount must be greater than zero.' };
    }
    if (value > 500000) {
      return { ok: false, message: 'For large amounts, email organisers first so we can confirm details.' };
    }
    return { ok: true, value };
  }

  function showAmountError(message) {
    if (!amountError || !amountInput) return;
    if (message) {
      amountError.textContent = message;
      amountError.hidden = false;
      amountInput.setAttribute('aria-invalid', 'true');
    } else {
      amountError.textContent = '';
      amountError.hidden = true;
      amountInput.removeAttribute('aria-invalid');
    }
  }

  function validateAmount() {
    const result = parseAmount(amountInput?.value);
    if (!result.ok) {
      showAmountError(result.message);
      return null;
    }
    showAmountError('');
    return result.value;
  }

  function buildUpiUri(amount) {
    const params = new URLSearchParams({
      pa: UPI_VPA,
      pn: PAYEE_NAME,
      cu: 'INR',
    });
    if (amount != null) params.set('am', amount.toFixed(amount % 1 === 0 ? 0 : 2));
    return `upi://pay?${params.toString()}`;
  }

  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(UPI_VPA);
      setStatus('UPI ID copied. Paste it in your UPI app if you pay manually.', 'success');
      return true;
    } catch (error) {
      setStatus(`Copy failed. UPI ID is ${UPI_VPA}.`, 'error');
      return false;
    }
  }

  amountInput?.addEventListener('input', () => {
    if (amountInput.getAttribute('aria-invalid') === 'true') validateAmount();
  });

  amountInput?.addEventListener('blur', validateAmount);

  copyBtn?.addEventListener('click', () => {
    copyUpiId();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const amount = validateAmount();
    if (amountInput?.getAttribute('aria-invalid') === 'true') {
      setStatus('Fix the amount field before continuing.', 'error');
      amountInput?.focus();
      return;
    }

    const uri = buildUpiUri(amount);
    setStatus('Opening your UPI app… If nothing happens, use Copy UPI ID and pay manually.', 'success');

    const opened = window.open(uri, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.href = uri;
    }

    window.setTimeout(() => {
      if (document.visibilityState === 'visible') {
        setStatus(
          'If your UPI app did not open, tap Copy UPI ID and enter the amount yourself.',
          'error',
        );
      }
    }, 1200);
  });
})();