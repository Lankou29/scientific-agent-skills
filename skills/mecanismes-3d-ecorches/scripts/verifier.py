#!/usr/bin/env python3
"""Contrôle un HTML produit par assembler.py et enregistre des captures à REGARDER.
Usage : python3 verifier.py page.html dossier_captures [--rapide]
Contrôles : erreurs JavaScript, volumes fermés, collisions entre pièces sur le cycle, vérifications
propres au mécanisme (aux valeurs min / nominale / max de chaque paramètre), débordement, export GLB."""
import os, pathlib, sys
from playwright.sync_api import sync_playwright

# Navigateur : CHROMIUM_EXECUTABLE si défini, sinon le Chromium géré par playwright.
CHROMIUM = os.environ.get("CHROMIUM_EXECUTABLE") or None

if len(sys.argv) < 3:
    sys.exit(__doc__)
page_html, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
ko = []
def bilan(ok, txt):
    print(("OK    " if ok else "ÉCHEC ") + txt)
    if not ok: ko.append(txt)

with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=CHROMIUM, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    pg = nav.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    err, reseau = [], []
    pg.on("pageerror", lambda e: err.append(str(e)))
    pg.on("console", lambda m: err.append(m.text) if m.type == "error" else None)
    pg.on("request", lambda r: reseau.append(r.url) if r.url.startswith("http") else None)
    pg.goto(page_html.as_uri())
    try: pg.wait_for_function("window.meca", timeout=60000)
    except Exception: sys.exit("Construction impossible : " + " | ".join(err or ["délai dépassé"]))
    v = pg.evaluate("meca.volumes()")
    mauvais = [f"{x['id']}[{x['i']}] (arêtes ouvertes {x['ouvertes']}, défaut {x['defaut']:.1e})" for x in v if x["ouvertes"] or x["defaut"] > 1e-3 or x["volume"] <= 0]
    bilan(not mauvais, f"{len(v)} volumes fermés" + (" sauf : " + ", ".join(mauvais) if mauvais else ""))
    par = pg.evaluate("(meca.M.parametres||[]).map(q=>[q.id,q.min,q.valeur,q.max,!!q.geometrie])")
    nominal = {q[0]: q[2] for q in par}
    cas = [("nominal", nominal)] + [(f"{q[0]}={x}", {**nominal, q[0]: x}) for q in par for x in (q[1], q[3])]
    geo = {q[0] for q in par if q[4]}
    for nom, c in cas:
        pg.evaluate("c=>Object.assign(meca.p,c)", c)
        for r in pg.evaluate("meca.verifs()"):
            if nom == "nominal" or not r["ok"]: bilan(r["ok"], f"[{nom}] {r['nom']} : {r['detail']}")
        if "--rapide" in sys.argv or not (nom == "nominal" or nom.split("=")[0] in geo): continue
        if nom != "nominal": pg.evaluate("c=>meca.reconstruire(c)", c)
        if nom == "nominal" and pg.evaluate("!!meca.M.niveaux"):
            pg.evaluate("meca.niveau(false)"); col = pg.evaluate("meca.collisions()"); pg.evaluate("meca.niveau(true)")
            bilan(not col, "[simplifié] collisions : " + ("aucune détectée" if not col else str(col)))
        col = pg.evaluate("meca.collisions()")
        bilan(not col, f"[{nom}] collisions : " + ("aucune détectée" if not col else "; ".join(f"{x['pieces']} ({x['points']} pts à {x['positions']})" for x in col)))
    pg.evaluate("c=>meca.reconstruire(c)", nominal)
    n = pg.evaluate("meca.glb().then(b=>b.byteLength)"); bilan(n > 1000, f"export GLB : {n/1024:.0f} Ko")

    def photo(nom, js):
        pg.evaluate(js); pg.wait_for_timeout(500); pg.screenshot(path=str(out / f"{nom}.png"))
    z = "meca.viser(meca.M.vue??'iso',meca.M.zoom??1)"
    photo("01_entier", f"meca.fixer({{coupe:'aucune'}});{z}")
    photo("02_demi_coupe", f"meca.fixer({{coupe:'demi',rep:true}});{z}")
    if pg.evaluate("!!meca.M.coupe?.transversale"): photo("02_transversale", "meca.fixer({coupe:'transv',rep:false});meca.viser([0,62],1)")
    photo("03_quart_sombre", f"document.documentElement.dataset.theme='sombre';meca.fixer({{coupe:'quart',rep:false}});meca.onglet(3);{z}")
    photo("04_eclate", f"document.documentElement.dataset.theme='clair';meca.fixer({{coupe:'aucune',eclate:1,rep:true}});meca.onglet(2);{z}")
    pg.evaluate("meca.fixer({eclate:0,rep:false});meca.onglet(1)")
    for i in range(pg.evaluate("(meca.M.visite||[]).length")):
        photo(f"visite_{i+1}", f"meca.visite({i})")
    for l, h in ((1366, 768), (390, 800)):
        pg.set_viewport_size({"width": l, "height": h}); pg.wait_for_timeout(300)
        d = pg.evaluate("document.documentElement.scrollWidth-innerWidth"); bilan(d <= 0, f"largeur {l} px : débordement {max(d,0)} px")
    photo("05_mobile", "scrollTo(0,0)")
    t0 = pg.evaluate("meca.jouer(true),meca.E.t"); pg.wait_for_timeout(900)
    bilan(pg.evaluate("meca.E.t") != t0 or not pg.evaluate("!!meca.M.cinematique"), "animation active")
    bilan(not reseau, "aucune requête réseau" if not reseau else f"requêtes réseau : {reseau[:3]}")
    bilan(not err, "aucune erreur JavaScript" if not err else "erreurs : " + " | ".join(err[:4]))
    nav.close()
print(f"\n{'ÉCHECS : ' + str(len(ko)) if ko else 'Tout est conforme.'} Captures à examiner dans {out}")
sys.exit(bool(ko))
