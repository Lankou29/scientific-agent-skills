"""Tests des scripts du skill mecanismes-3d-ecorches.

Deux niveaux :
- assembler.py : bibliothèque standard seulement, toujours exécuté.
- verifier.py et balayer.py : nécessitent playwright et un Chromium ; ignorés proprement sinon.
  Pour pointer vers un binaire existant : CHROMIUM_EXECUTABLE=/chemin/vers/chrome.
"""

from pathlib import Path
import json
import os
import re
import subprocess
import sys

import pytest

SKILL_ROOT = Path(__file__).resolve().parents[2] / "skills" / "mecanismes-3d-ecorches"
SCRIPTS = SKILL_ROOT / "scripts"
EXEMPLES = SKILL_ROOT / "exemples"


def run(*args, cwd=None):
    env = {**os.environ, "PYTHONDONTWRITEBYTECODE": "1"}
    return subprocess.run(
        [sys.executable, *map(str, args)],
        capture_output=True, text=True, timeout=600, env=env, cwd=cwd,
    )


def browser_problem():
    """None si un navigateur fonctionne, sinon la raison du refus."""
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        return "playwright non installé"
    try:
        with sync_playwright() as pw:
            executable = os.environ.get("CHROMIUM_EXECUTABLE") or None
            nav = pw.chromium.launch(executable_path=executable, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            nav.close()
    except Exception as exc:  # noqa: BLE001 - toute erreur de lancement rend le test non pertinent
        return f"Chromium indisponible : {str(exc).splitlines()[0][:120]}"
    return None


BROWSER = browser_problem()
needs_browser = pytest.mark.skipif(BROWSER is not None, reason=BROWSER or "")


# --- assembler.py (sans navigateur) ------------------------------------------

@pytest.mark.parametrize("exemple", sorted(p.name for p in EXEMPLES.glob("*.js")))
def test_assembler_produit_un_html_autonome(tmp_path, exemple):
    sortie = tmp_path / "sortie.html"
    result = run(SCRIPTS / "assembler.py", EXEMPLES / exemple, sortie)
    assert result.returncode == 0, result.stderr
    page = sortie.read_text(encoding="utf-8")
    for marqueur in ("{{TITRE}}", "{{NOYAU}}", "{{MECANISME}}"):
        assert marqueur not in page, f"le marqueur {marqueur} du gabarit n'a pas été remplacé"
    assert "<script" in page and "definirMecanisme(" in page
    # Hors ligne : aucune ressource externe chargée par la page.
    assert not re.search(r"<script[^>]*\ssrc=[\"']https?:", page, re.I)
    assert not re.search(r"<link[^>]*\shref=[\"']https?:", page, re.I)


def test_assembler_refuse_un_fichier_sans_definirMecanisme(tmp_path):
    source = tmp_path / "vide.js"
    source.write_text("// rien à assembler\n", encoding="utf-8")
    result = run(SCRIPTS / "assembler.py", source, tmp_path / "sortie.html")
    assert result.returncode != 0
    assert "definirMecanisme" in result.stderr


def test_assembler_echappe_la_fermeture_de_script(tmp_path):
    source = tmp_path / "piege.js"
    source.write_text(
        "definirMecanisme({titre: 'Piège', note: '</script><p>x</p>'});\n", encoding="utf-8"
    )
    sortie = tmp_path / "sortie.html"
    result = run(SCRIPTS / "assembler.py", source, sortie)
    assert result.returncode == 0, result.stderr
    page = sortie.read_text(encoding="utf-8")
    assert "<\\/script><p>x" in page, "la séquence </script> du mécanisme doit être échappée"


def test_assembler_titre_echappe_dans_la_balise_title(tmp_path):
    source = tmp_path / "titre.js"
    source.write_text("definirMecanisme({titre: 'Pompe & <moteur>'});\n", encoding="utf-8")
    sortie = tmp_path / "sortie.html"
    assert run(SCRIPTS / "assembler.py", source, sortie).returncode == 0
    page = sortie.read_text(encoding="utf-8")
    assert "Pompe &amp; &lt;moteur&gt;" in page


# --- verifier.py et balayer.py (navigateur requis) ---------------------------

@needs_browser
def test_verifier_exemple_pompe_est_conforme(tmp_path):
    html = tmp_path / "pompe.html"
    assert run(SCRIPTS / "assembler.py", EXEMPLES / "pompe-engrenages.js", html).returncode == 0
    result = run(SCRIPTS / "verifier.py", html, tmp_path / "captures", "--rapide")
    assert result.returncode == 0, result.stdout + result.stderr
    assert "Tout est conforme" in result.stdout
    assert (tmp_path / "captures" / "01_entier.png").exists()


@needs_browser
def test_balayer_configurateur_turbines_nominal(tmp_path):
    html = tmp_path / "turbines.html"
    assert run(SCRIPTS / "assembler.py", EXEMPLES / "configurateur-turbines.js", html).returncode == 0
    configs = tmp_path / "configurations.json"
    configs.write_text(json.dumps([{}]), encoding="utf-8")
    result = run(SCRIPTS / "balayer.py", html, configs, "--rapide")
    assert result.returncode == 0, result.stdout + result.stderr
    assert "0 configuration(s) en échec" in result.stdout
