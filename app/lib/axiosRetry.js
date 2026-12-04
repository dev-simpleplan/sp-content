import axios from "axios";

// Keep retrying GET requests that fail because of the network (or a 502/503/504)
// so pages keep showing the loader instead of rendering empty content.
const MAX_RETRIES = 200;

if (typeof window !== "undefined" && !axios.__spRetryInstalled) {
  axios.__spRetryInstalled = true;

  axios.interceptors.response.use(
    (res) => res,
    async (error) => {
      const cfg = error?.config;
      if (!cfg || axios.isCancel(error)) return Promise.reject(error);

      const method = (cfg.method || "get").toLowerCase();
      const status = error.response?.status;
      const retryable =
        method === "get" && (!error.response || [502, 503, 504].includes(status));
      cfg.__retryCount = (cfg.__retryCount || 0) + 1;
      if (!retryable || cfg.__retryCount > MAX_RETRIES || cfg.signal?.aborted) {
        return Promise.reject(error);
      }

      if (!navigator.onLine) {
        await new Promise((resolve) =>
          window.addEventListener("online", resolve, { once: true })
        );
      }
      await new Promise((resolve) =>
        setTimeout(resolve, Math.min(500 * cfg.__retryCount, 3000))
      );
      return axios(cfg);
    }
  );
}

export default axios;
