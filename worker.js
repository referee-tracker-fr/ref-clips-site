// clips.referee-tracker.fr : ne sert plus que /version.json et /telecharger/mac|linux, lus par le logiciel installé.
// Windows n'est plus proposé (décision D53 du 26/12/2026) : /telecharger/windows renvoie vers la page du logiciel.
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

const FICHIERS = {
  mac: ["mac.dmg", "REF CLIPS.dmg", "application/x-apple-diskimage"],
  linux: ["linux.AppImage", "REF-CLIPS.AppImage", "application/octet-stream"],
};

async function telecharger(env, u, systeme) {
  const [fin, nom, type] = FICHIERS[systeme];
  // Version en cours lue dans version.json du site, installateur relayé depuis la release GitHub.
  const { version } = await (await env.ASSETS.fetch(new URL("/version.json", u))).json();
  const r = await fetch(RELEASES + "v" + version + "/REF-CLIPS-" + version + "-" + fin);
  const h = new Headers({
    "content-type": type,
    "content-disposition": 'attachment; filename="' + nom + '"',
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
    const systeme = /^\/telecharger\/(mac|linux)\/?$/.exec(u.pathname)?.[1];
    if (systeme) return telecharger(env, u, systeme);
    if (/^\/telecharger\/windows\/?$/.test(u.pathname)) // 302 : la décision peut changer
      return new Response(null, { status: 302, headers: { ...ENTETES, Location: WWW + "/clips/" } });
    if (u.pathname !== "/version.json")
      return new Response(null, { status: 301, headers: { ...ENTETES, Location: equivalent(u.pathname) } });
    const r = await env.ASSETS.fetch(new URL("/version.json", u), req);
    const h = new Headers(r.headers);
    for (const [k, v] of Object.entries(ENTETES)) h.set(k, v);
    h.set("Access-Control-Allow-Origin", "*"); // lu par l'app REF CLIPS
    return new Response(r.body, { status: r.status, headers: h });
  },
};
