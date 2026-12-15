"""Variables CSS du design system pour les écrans sur mesure de l'admin, lues dans tokens.json."""

import json
from functools import cache
from pathlib import Path

from django.conf import settings


@cache
def tokens_css() -> str:
    tokens = json.loads(Path(settings.DESIGN_TOKENS_PATH).read_text(encoding="utf-8"))
    jour, nuit, common = [], [], []
    for group in ("color", "shadow"):
        for t in tokens[group]["tokens"]:
            jour.append(f"--{t['name']}:{t['value']['jour']};")
            nuit.append(f"--{t['name']}:{t['value']['nuit']};")
    for group in ("spacing", "radius", "gradient", "duration", "easing"):
        common += [f"--{t['name']}:{t['value']};" for t in tokens[group]["tokens"]]
    for name, family in tokens["type"]["families"].items():
        common.append(f"--font-{name}:{family};")
    # Unfold passe en sombre avec la classe « dark » sur <html> : c'est le mode Nuit.
    return f":root{{{''.join(common)}{''.join(jour)}}}html.dark{{{''.join(nuit)}}}\n"
