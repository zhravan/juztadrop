(function () {
  const UPI_VPA = 'justadrop@ybl';
  const PAYEE_NAME = 'Just A Drop';

  const form = document.querySelector('#upiContributeForm');
  if (!form) return;

  const amountInput = form.querySelector('#upiAmount');
  const amountError = form.querySelector('#upiAmountError');
  const statusEl = form.querySelector('#upiFormStatus');
  const copyBtn = form.querySelector('#copyUpiId');
  const payBtn = form.querySelector('#upiPayBtn');
  const customToggle = form.querySelector('#upiCustomAmountToggle');
  const presetButtons = Array.from(form.querySelectorAll('.upi-amount-preset'));

  let selectedPresetAmount = null;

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
      return { ok: false, message: 'Enter rupees only, up to two decimals (e.g. 30 or 99.50).' };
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
      amountInput.removeAttribute('hidden');
      amountInput.setAttribute('aria-invalid', 'true');
      customToggle?.setAttribute('aria-expanded', 'true');
    } else {
      amountError.textContent = '';
      amountError.hidden = true;
      amountInput.removeAttribute('aria-invalid');
    }
  }

  function isCustomAmountVisible() {
    return amountInput && !amountInput.hasAttribute('hidden');
  }

  function setCustomAmountVisible(visible) {
    if (!amountInput || !customToggle) return;
    if (visible) {
      amountInput.removeAttribute('hidden');
      customToggle.setAttribute('aria-expanded', 'true');
      customToggle.textContent = 'Hide custom amount';
    } else {
      amountInput.setAttribute('hidden', '');
      amountInput.value = '';
      customToggle.setAttribute('aria-expanded', 'false');
      customToggle.textContent = 'Enter a different amount';
      showAmountError('');
    }
  }

  function setPresetSelection(button) {
    presetButtons.forEach((btn) => {
      const isActive = btn === button;
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    if (button?.dataset.preset === 'any') {
      selectedPresetAmount = null;
      setCustomAmountVisible(false);
      return;
    }

    const amount = button?.dataset.amount;
    selectedPresetAmount = amount != null && amount !== '' ? Number(amount) : null;
    setCustomAmountVisible(false);
  }

  function resolveAmountForPay() {
    if (isCustomAmountVisible()) {
      const result = parseAmount(amountInput?.value);
      if (!result.ok) {
        showAmountError(result.message);
        return { ok: false };
      }
      showAmountError('');
      return { ok: true, value: result.value };
    }

    if (selectedPresetAmount != null) {
      return { ok: true, value: selectedPresetAmount };
    }

    return { ok: true, value: null };
  }

  function peekAmount() {
    if (isCustomAmountVisible()) {
      const result = parseAmount(amountInput?.value);
      return result.ok ? result.value : null;
    }
    return selectedPresetAmount;
  }

  function updatePayButtonLabel() {
    if (!payBtn) return;
    const value = peekAmount();
    if (value != null) {
      const labelAmount = value % 1 === 0 ? value.toFixed(0) : value.toFixed(2);
      payBtn.textContent = `Pay ₹${labelAmount} with UPI`;
    } else {
      payBtn.textContent = 'Pay with UPI';
    }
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

  function openUpiApp(uri) {
    const link = document.createElement('a');
    link.href = uri;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  let copyResetTimer;

  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(UPI_VPA);
      if (copyBtn) {
        const copiedLabel = copyBtn.dataset.labelCopied || 'Copied';
        copyBtn.textContent = copiedLabel;
        copyBtn.classList.add('is-copied');
        window.clearTimeout(copyResetTimer);
        copyResetTimer = window.setTimeout(() => {
          copyBtn.textContent = copyBtn.dataset.labelCopy || 'Copy ID';
          copyBtn.classList.remove('is-copied');
        }, 2000);
      }
      setStatus('UPI ID copied.', 'success');
      return true;
    } catch (error) {
      setStatus(`Could not copy automatically. ID: ${UPI_VPA}`, 'error');
      return false;
    }
  }

  presetButtons.forEach((button) => {
    button.addEventListener('click', () => {
      setPresetSelection(button);
      updatePayButtonLabel();
      setStatus('');
    });
  });

  customToggle?.addEventListener('click', () => {
    const willShow = !isCustomAmountVisible();
    setCustomAmountVisible(willShow);
    presetButtons.forEach((btn) => btn.setAttribute('aria-pressed', 'false'));
    selectedPresetAmount = null;
    if (willShow) {
      amountInput?.focus();
    }
    updatePayButtonLabel();
    setStatus('');
  });

  amountInput?.addEventListener('input', () => {
    if (amountInput.getAttribute('aria-invalid') === 'true') {
      resolveAmountForPay();
      showAmountError('');
    }
    updatePayButtonLabel();
  });

  amountInput?.addEventListener('blur', () => {
    if (!isCustomAmountVisible()) return;
    const result = parseAmount(amountInput.value);
    if (!result.ok) showAmountError(result.message);
    else showAmountError('');
    updatePayButtonLabel();
  });

  copyBtn?.addEventListener('click', () => {
    copyUpiId();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const resolved = resolveAmountForPay();
    if (!resolved.ok) {
      setStatus('Check the amount and try again.', 'error');
      amountInput?.focus();
      return;
    }

    const uri = buildUpiUri(resolved.value);
    openUpiApp(uri);

    setStatus('Opening your UPI app…', 'success');

    window.setTimeout(() => {
      if (document.visibilityState === 'visible') {
        setStatus('App did not open? Copy the ID and pay manually.', 'error');
      }
    }, 2500);
  });

  const defaultAny = presetButtons.find((btn) => btn.dataset.preset === 'any');
  if (defaultAny) setPresetSelection(defaultAny);
  updatePayButtonLabel();
})();