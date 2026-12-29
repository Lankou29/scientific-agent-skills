#!/usr/bin/env python3
"""Contrôle un configurateur (mécanisme avec `choix`) sur une liste de configurations.
Usage : python3 balayer.py page.html configurations.json [--captures dossier] [--rapide]
configurations.json : [{"dispo": "V", "z": 8}, {}, ...]. Pour chacune : construction, volumes fermés,
vérifications aux bornes de chaque paramètre, collisions (sauf --rapide). Une combinaison par paires de choix suffit en général."""
import json, os, pathlib, sys
from playwright.sync_api import sync_playwright

# Navigateur : CHROMIUM_EXECUTABLE si défini, sinon le Chromium géré par playwright.
CHROMIUM = os.environ.get("CHROMIUM_EXECUTABLE") or None

if len(sys.argv) < 3: sys.exit(__doc__)
page, cfg, a = pathlib.Path(sys.argv[1]).resolve(), json.load(open(sys.argv[2], encoding="utf-8")), sys.argv
cap = pathlib.Path(a[a.index("--captures") + 1]) if "--captures" in a else None
if cap: cap.mkdir(parents=True, exist_ok=True)
VERIFS = """(()=>{const o=[],P=meca.M.parametres??[],n=Object.fromEntries(P.map(q=>[q.id,q.valeur]));
for(const q of P)for(const v of [q.min,q.valeur,q.max]){Object.assign(meca.p,n,{[q.id]:v});o.push(...meca.verifs().filter(r=>!r.ok).map(r=>`${q.id}=${v} ${r.nom} : ${r.detail}`))}
Object.assign(meca.p,n);return o})()"""
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=CHROMIUM, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    pg, err, ko = nav.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce"), [], 0
    pg.on("pageerror", lambda e: err.append(str(e))); pg.on("console", lambda m: err.append(m.text) if m.type == "error" else None)
    pg.goto(page.as_uri()); pg.wait_for_function("window.meca", timeout=60000)
    for i, c in enumerate(cfg):
        err.clear(); pg.evaluate("c=>{meca.relancer(c)}", c)
        pb = [e[:300] for e in err[:1]]
        if not pb:
            pb += [f"volume {x['id']} (défaut {x['defaut']:.1e})" for x in pg.evaluate("meca.volumes()") if x["ouvertes"] or x["defaut"] > 1e-3 or x["volume"] <= 0][:3]
            pb += pg.evaluate(VERIFS)[:4]
            if "--rapide" not in a: pb += [f"collision {x['pieces']} ({x['points']} pts à {x['positions'][:3]})" for x in pg.evaluate("meca.collisions(8,.25,160)")][:4]
            if cap: pg.wait_for_timeout(400); pg.screenshot(path=str(cap / f"config_{i:02d}.png"))
        ko += bool(pb); print("ÉCHEC" if pb else "OK   ", json.dumps(c, ensure_ascii=False), " ; ".join(pb), flush=True)
    nav.close()
print(f"\n{ko} configuration(s) en échec sur {len(cfg)}"); sys.exit(bool(ko))
