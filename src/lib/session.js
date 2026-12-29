// The local "sign in" is just a cached Chess.com username in this browser.
const USERNAME_KEY = 'rookview:chesscom-username';

export function readCachedUsername() {
  try {
    return String(window.localStorage.getItem(USERNAME_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function writeCachedUsername(username) {
  try {
    window.localStorage.setItem(USERNAME_KEY, String(username || '').trim());
  } catch {
    // Private browsing or a full quota can block storage. The app still works for this visit.
  }
}

export function clearCachedUsername() {
  try {
    window.localStorage.removeItem(USERNAME_KEY);
  } catch {
    // Nothing to clear when storage is blocked.
  }
}
