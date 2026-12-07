const KEY = "solvenet_after_login";

export const setAfterLogin = (path) => {
  try { sessionStorage.setItem(KEY, path); } catch { /* storage unavailable */ }
};

export const takeAfterLogin = () => {
  try {
    const v = sessionStorage.getItem(KEY);
    if (v) sessionStorage.removeItem(KEY);
    return v;
  } catch {
    return null;
  }
};
