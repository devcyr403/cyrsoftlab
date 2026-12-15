"""
Thème Unfold de l'admin aux couleurs Forge, calculé depuis design-system/project/tokens.json.

- primary : la braise (`ember`), du plus clair (50) au plus sombre (950) ;
- base    : les fonds, du fond Jour (`bg` jour, 50) au fond Nuit (`bg` nuit, 950).
Aucune couleur n'est écrite ici : tout est interpolé à partir des tokens.
"""

import json
from pathlib import Path
from typing import Any

from django.urls import reverse_lazy

from tableau.navigation import sidebar, styles

SHADES = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"]
RGB = tuple[float, float, float]


def _hex_to_rgb(value: str) -> RGB:
    v = value.lstrip("#")
    return (int(v[0:2], 16), int(v[2:4], 16), int(v[4:6], 16))


def _rgb_to_hex(rgb: RGB) -> str:
    return "#" + "".join(f"{round(c):02X}" for c in rgb)


def _mix(a: RGB, b: RGB, t: float) -> RGB:
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def _scale(stops: dict[str, str]) -> dict[str, str]:
    """Complète une gamme 50→950 par interpolation linéaire entre des nuances connues."""
    known = [(SHADES.index(k), _hex_to_rgb(v)) for k, v in stops.items()]
    known.sort()
    out: dict[str, str] = {}
    for i, shade in enumerate(SHADES):
        lower = max((k for k in known if k[0] <= i), default=known[0])
        upper = min((k for k in known if k[0] >= i), default=known[-1])
        t = 0.0 if upper[0] == lower[0] else (i - lower[0]) / (upper[0] - lower[0])
        out[shade] = _rgb_to_hex(_mix(lower[1], upper[1], t))
    return out


def _colors(tokens: dict[str, Any]) -> dict[str, dict[str, str]]:
    c = {t["name"]: t["value"] for t in tokens["color"]["tokens"]}
    primary = _scale(
        {
            "50": c["bg"]["jour"],
            "300": c["hearth-core"]["jour"],
            "500": c["ember"]["nuit"],
            "600": c["ember"]["jour"],
            "700": c["ember-deep"]["nuit"],
            "950": c["bg"]["nuit"],
        }
    )
    base = _scale(
        {
            "50": c["bg"]["jour"],
            "100": c["bg-sunken"]["jour"],
            "300": c["ink-muted"]["nuit"],
            "500": c["line-strong"]["jour"],
            "600": c["ink-muted"]["jour"],
            "800": c["bg-raised"]["nuit"],
            "900": c["bg"]["nuit"],
            "950": c["bg-sunken"]["nuit"],
        }
    )
    return {"primary": primary, "base": base}


def unfold_settings(tokens_path: Path) -> dict[str, Any]:
    tokens = json.loads(Path(tokens_path).read_text(encoding="utf-8"))
    return {
        "SITE_TITLE": "CyrSoftLab",
        "SITE_HEADER": "CyrSoftLab",
        "SITE_SUBHEADER": "Tableau de bord",
        "SITE_SYMBOL": "local_fire_department",
        "SHOW_HISTORY": True,
        "SHOW_VIEW_ON_SITE": True,
        "BORDER_RADIUS": next(t["value"] for t in tokens["radius"]["tokens"] if t["name"] == "radius-sm"),
        "COLORS": _colors(tokens),
        "LOGIN": {"redirect_after": lambda request: reverse_lazy("admin:index")},
        # Lot 4 : vue d'ensemble, menu par rôle et styles du tableau de bord (application `tableau`).
        "DASHBOARD_CALLBACK": "tableau.navigation.dashboard_callback",
        "STYLES": styles(),
        "SIDEBAR": sidebar(),
    }
