// The last five searches (#21). Kept in this browser only: never a cookie,
// never sent to the server.
const KEY = 'recentSearches';
const MAX = 5;

export function addSearch(list, query) {
  const q = String(query).trim().slice(0, 60);
  if (!q) return list;
  return [q, ...list.filter((old) => old.toLowerCase() !== q.toLowerCase())].slice(0, MAX);
}

// Storage can be missing, full or blocked (private browsing), and the saved
// value may be anything. None of that should break the page.
export function readSearches(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    return Array.isArray(saved) ? saved.filter((q) => typeof q === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function saveSearch(storage, query) {
  try {
    storage.setItem(KEY, JSON.stringify(addSearch(readSearches(storage), query)));
  } catch {
    /* not remembered, that's all */
  }
}

export function clearSearches(storage) {
  try {
    storage.removeItem(KEY);
  } catch {
    /* nothing to do */
  }
}
