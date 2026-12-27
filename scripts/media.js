const GemMedia = (() => {
  function source(path) {
    if (typeof path !== "string" || !path.trim()) return "";
    if (/^\.\/assets\/[^/\\?#%]+$/.test(path)) return path;
    try {
      const url = new URL(path, API_BASE_URL + "/images/");
      if (
        url.origin === new URL(API_BASE_URL).origin &&
        !url.username &&
        !url.password &&
        url.pathname.startsWith("/api/images/")
      )
        return url.href;
    } catch {}
    return "";
  }
  function external(value, host) {
    try {
      const u = new URL(value);
      if (
        u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        (u.hostname === host || u.hostname.endsWith("." + host))
      )
        return u.href;
    } catch {}
    return "";
  }
  return { source, external };
})();
