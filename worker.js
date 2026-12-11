// clips.referee-tracker.fr : ne sert plus que /version.json et /telecharger/mac|windows, lus par le logiciel installé.
// Les pages publiques vivent sur www.referee-tracker.fr/clips/ (site unique, décision du 04/12/2026) : tout le reste y est redirigé.
const ENTETES = {
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000",
};
const WWW = "https://www.referee-tracker.fr";
const RELEASES = "https://github.com/referee-tracker-fr/ref-clips-site/releases/download/";

async function telecharger(env, u, mac) {
  // Version en cours lue dans version.json du site, installateur relayé depuis la release GitHub.
  const { version } = await (await env.ASSETS.fetch(new URL("/version.json", u))).json();
  const r = await fetch(RELEASES + "v" + version + "/REF-CLIPS-" + version + (mac ? "-mac.dmg" : "-windows.exe"));
  const h = new Headers({
    "content-type": mac ? "application/x-apple-diskimage" : "application/octet-stream",
    "content-disposition": 'attachment; filename="' + (mac ? "REF CLIPS.dmg" : "REF CLIPS Setup.exe") + '"',
  });
  const len = r.headers.get("content-length");
  if (len) h.set("content-length", len);
  return new Response(r.body, { status: r.status, headers: h });
}

// Adresse équivalente sur le site unique, page par page. Ce qui n'est pas une page (image, style…) va à l'accueil.
function equivalent(chemin) {
  const en = chemin === "/en" || chemin.startsWith("/en/");
  const accueil = WWW + (en ? "/en/clips/" : "/clips/");
  const page = chemin.slice(en ? 4 : 1);
  return page.endsWith(".html") && page !== "index.html" ? accueil + page : accueil;
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const m = u.pathname.match(/^\/telecharger\/(mac|windows)\/?$/);
    if (m) return telecharger(env, u, m[1] === "mac");
    if (u.pathname !== "/version.json")
      return new Response(null, { status: 301, headers: { ...ENTETES, Location: equivalent(u.pathname) } });
    const r = await env.ASSETS.fetch(new URL("/version.json", u), req);
    const h = new Headers(r.headers);
    for (const [k, v] of Object.entries(ENTETES)) h.set(k, v);
    h.set("Access-Control-Allow-Origin", "*"); // lu par l'app REF CLIPS
    return new Response(r.body, { status: r.status, headers: h });
  },
};
