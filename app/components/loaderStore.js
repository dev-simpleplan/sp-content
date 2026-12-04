let state = { wanted: false };
const listeners = new Set();

function set(next) {
  state = next;
  listeners.forEach((l) => l(state));
}

export const requestLoader = () => set({ wanted: true });
export const releaseLoader = () => set({ wanted: false });
export const getLoaderState = () => state;
export const subscribeLoader = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
