// node --test worker.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "./worker.js";

const version = readFileSync(new URL("./version.json", import.meta.url), "utf8");
const env = { ASSETS: { fetch: async (u) => new Response(new URL(u).pathname === "/version.json" ? version : null, { status: new URL(u).pathname === "/version.json" ? 200 : 404 }) } };
const appel = (chemin) => worker.fetch(new Request("https://clips.referee-tracker.fr" + chemin), env);

test("les pages sont redirigées vers leur équivalent sur www", async () => {
  const cas = {
    "/": "/clips/", "/index.html": "/clips/", "/?x=1": "/clips/",
    "/en": "/en/clips/", "/en/": "/en/clips/", "/en/index.html": "/en/clips/",
    "/telecharger.html": "/clips/telecharger.html",
    "/guides/couper-partager-clip.html": "/clips/guides/couper-partager-clip.html",
    "/en/guides/cut-share-game-clip.html": "/en/clips/guides/cut-share-game-clip.html",
    "/site.css": "/clips/", "/en/x.png": "/en/clips/", "//exemple.com/": "/clips/",
  };
  for (const [de, vers] of Object.entries(cas)) {
    const r = await appel(de);
    assert.equal(r.status, 301, de);
    assert.equal(r.headers.get("location"), "https://www.referee-tracker.fr" + vers, de);
  }
});

test("version.json reste servi tel quel, lisible par le logiciel", async () => {
  const r = await appel("/version.json");
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("access-control-allow-origin"), "*");
  assert.equal(await r.text(), version);
});

test("les téléchargements Mac et Linux relaient l'installateur de la version en cours, Windows n'est plus proposé", async (t) => {
  const v = JSON.parse(version).version;
  const demandes = [];
  t.mock.method(globalThis, "fetch", async (u) => { demandes.push(String(u)); return new Response("x"); });
  const mac = await appel("/telecharger/mac");
  const linux = await appel("/telecharger/linux");
  const win = await appel("/telecharger/windows/");
  assert.deepEqual([mac.status, linux.status, win.status], [200, 200, 302]);
  assert.match(mac.headers.get("content-disposition"), /"REF CLIPS\.dmg"/);
  assert.match(linux.headers.get("content-disposition"), /"REF-CLIPS\.AppImage"/);
  assert.equal(win.headers.get("location"), "https://www.referee-tracker.fr/clips/");
  assert.ok(demandes[0].endsWith(`/v${v}/REF-CLIPS-${v}-mac.dmg`));
  assert.ok(demandes[1].endsWith(`/v${v}/REF-CLIPS-${v}-linux.AppImage`));
  assert.equal(demandes.length, 2);
});

test("version.json donne l'empreinte de chaque installateur : sans elle, l'app installée ne peut pas se mettre à jour seule", () => {
  const { empreintes } = JSON.parse(version);
  assert.deepEqual(Object.keys(empreintes), ["mac", "linux"]);
  for (const e of Object.values(empreintes)) assert.match(e, /^[0-9a-f]{64}$/);
});
