// Reading window.localStorage itself throws when storage is blocked.
export function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
