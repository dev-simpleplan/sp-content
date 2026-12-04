export async function fetchJsonWithRetry(
  url,
  { signal, attempts = 5, retryDelay = 300, ...options } = {}
) {
  let lastError;
  let failures = 0;

  for (;;) {
    try {
      const response = await fetch(url, { ...options, signal });
      const payload = await response.json().catch(() => null);

      if (!response.ok || payload?.error) {
        const err = new Error(payload?.error || `Request failed with status ${response.status}.`);
        err.status = response.status;
        throw err;
      }

      return payload;
    } catch (error) {
      if (error.name === "AbortError") throw error;

      // Network failures and gateway errors keep retrying (the loader stays up
      // until the API answers); other errors give up after `attempts` tries.
      const transient =
        error instanceof TypeError || [502, 503, 504].includes(error.status);
      failures += 1;
      if (!transient && failures >= attempts) throw error;
      lastError = error;

      if (transient && typeof navigator !== "undefined" && !navigator.onLine) {
        await new Promise((resolve) =>
          window.addEventListener("online", resolve, { once: true })
        );
      }
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(resolve, Math.min(retryDelay * 2 ** Math.min(failures - 1, 4), 3000));
        signal?.addEventListener(
          "abort",
          () => {
            clearTimeout(timeout);
            reject(signal.reason || new DOMException("Aborted", "AbortError"));
          },
          { once: true }
        );
      });
    }
  }
}
