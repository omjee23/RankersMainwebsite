/**
 * Cashfree Payments PG v3 SDK Web Helper
 * Official SDK: https://sdk.cashfree.com/js/v3/cashfree.js
 */

let cashfreeLoadPromise = null;

export const loadCashfreeScript = () => {
  if (typeof window !== 'undefined' && typeof window.Cashfree === 'function') {
    return Promise.resolve(true);
  }
  if (cashfreeLoadPromise) {
    return cashfreeLoadPromise;
  }
  cashfreeLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(typeof window.Cashfree === 'function'));
      existing.addEventListener('error', () => {
        cashfreeLoadPromise = null;
        resolve(false);
      });
      setTimeout(() => resolve(typeof window.Cashfree === 'function'), 1500);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      console.warn('Cashfree SDK script failed to load from CDN.');
      cashfreeLoadPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return cashfreeLoadPromise;
};

const resolveSdkMode = (environment) => {
  const envMode = (environment || import.meta.env.VITE_CASHFREE_ENV || 'PROD').toUpperCase();
  return envMode === 'PROD' || envMode === 'PRODUCTION' ? 'production' : 'sandbox';
};

/**
 * Open Cashfree Checkout Modal
 * @param {Object} params
 * @param {string} params.paymentSessionId - Required session ID returned from backend
 * @param {string} [params.returnUrl] - Fallback redirect URL (HTTPS required in PROD)
 * @param {string} [params.redirectTarget] - '_modal' (default) or '_self'
 * @param {Function} [params.onSuccess] - Callback when payment succeeds
 * @param {Function} [params.onFailure] - Callback when payment fails
 * @param {Function} [params.onDismiss] - Callback when user closes without paying
 */
export const openCashfreeCheckout = async ({
  paymentSessionId,
  environment = 'PROD',
  returnUrl,
  redirectTarget = '_modal',
  onSuccess,
  onFailure,
  onDismiss
}) => {
  if (!paymentSessionId) {
    throw new Error('paymentSessionId is required to launch Cashfree checkout');
  }

  const isLoaded = await loadCashfreeScript();
  const sdkMode = resolveSdkMode(environment);

  if (!isLoaded || typeof window.Cashfree !== 'function') {
    const err = new Error('Cashfree Web SDK could not be loaded from CDN. Please verify internet connection.');
    if (onFailure) onFailure(err);
    throw err;
  }

  try {
    const cashfree = window.Cashfree({ mode: sdkMode });
    const checkoutOptions = {
      paymentSessionId,
      redirectTarget: redirectTarget || '_modal'
    };

    // Cashfree PROD SDK rejects non-HTTPS returnUrl (e.g. http://localhost); server order_meta.return_url is used automatically
    if (returnUrl && (sdkMode !== 'production' || String(returnUrl).startsWith('https://'))) {
      checkoutOptions.returnUrl = returnUrl;
    }

    const result = await cashfree.checkout(checkoutOptions);

    if (result && result.error) {
      console.warn('Cashfree checkout modal notice:', result.error);
      if (onFailure) onFailure(result.error);
      return { success: false, error: result.error };
    }

    if (result && result.redirect) {
      return { success: false, redirected: true, cancelled: true };
    }

    if (result && result.paymentDetails) {
      if (onSuccess) onSuccess(result.paymentDetails);
      return { success: true, paymentDetails: result.paymentDetails };
    }

    // Modal dismissed (caller should still verify order status server-side)
    if (onDismiss) onDismiss();
    return { success: false, cancelled: true };
  } catch (sdkErr) {
    console.error('Cashfree checkout execution error:', sdkErr);
    if (onFailure) onFailure(sdkErr);
    return { success: false, error: sdkErr };
  }
};

/**
 * Attempt to mount and render Cashfree Web Element `upiQr` directly into a container.
 * If the merchant account does not have custom S2S Elements enabled (s2s_enabled_not_approved),
 * immediately invokes onFallbackRequired() so callers can seamlessly launch Cashfree Hosted Modal QR.
 */
export const tryMountCashfreeUpiQr = async ({
  paymentSessionId,
  environment = 'PROD',
  containerSelector,
  size = '190px',
  returnUrl,
  onPaid,
  onFallbackRequired,
  onError
}) => {
  const isLoaded = await loadCashfreeScript();
  const sdkMode = resolveSdkMode(environment);

  if (!isLoaded || typeof window.Cashfree !== 'function') {
    onFallbackRequired?.('SDK_LOAD_FAILED');
    return { cleanup: () => {} };
  }

  let component = null;
  let cancelled = false;
  const cleanup = () => {
    cancelled = true;
    try {
      component?.unmount?.();
      component?.destroy?.();
    } catch (_) {
      // ignore cleanup errors
    }
  };

  try {
    const cashfree = window.Cashfree({ mode: sdkMode });
    if (typeof cashfree.create !== 'function' || typeof cashfree.pay !== 'function') {
      onFallbackRequired?.('ELEMENTS_UNSUPPORTED');
      return { cleanup };
    }

    component = cashfree.create('upiQr', {
      values: { size }
    });

    let settled = false;
    component.on?.('loaderror', (data) => {
      if (cancelled || settled) return;
      settled = true;
      const errCode = data?.error?.code || data?.error?.type || '';
      if (
        String(errCode).includes('s2s') ||
        String(errCode).includes('feature_not_enabled') ||
        String(data?.error?.message || '').toLowerCase().includes('not enabled')
      ) {
        onFallbackRequired?.(data?.error?.message || 'S2S_DISABLED');
      } else {
        onFallbackRequired?.(data?.error?.message || 'QR_LOAD_ERROR');
      }
    });

    component.mount(containerSelector);

    const payOptions = {
      paymentMethod: component,
      paymentSessionId
    };
    if (returnUrl && (sdkMode !== 'production' || String(returnUrl).startsWith('https://'))) {
      payOptions.returnUrl = returnUrl;
    }

    cashfree
      .pay(payOptions)
      .then((result) => {
        if (cancelled || settled) return;
        if (result?.error) {
          settled = true;
          const msg = result.error.message || '';
          if (
            String(result.error.code || '').includes('s2s') ||
            String(result.error.type || '').includes('feature_not_enabled') ||
            msg.toLowerCase().includes('not enabled') ||
            msg.toLowerCase().includes('approved')
          ) {
            onFallbackRequired?.(msg);
          } else {
            onError?.(msg || 'Could not generate inline QR');
          }
          return;
        }
        if (result?.paymentDetails) {
          settled = true;
          onPaid?.(result.paymentDetails);
        }
      })
      .catch((err) => {
        if (cancelled || settled) return;
        settled = true;
        onFallbackRequired?.(err?.message || 'QR_PAY_ERROR');
      });
  } catch (err) {
    onFallbackRequired?.(err?.message || 'QR_INIT_ERROR');
  }

  return { cleanup };
};
