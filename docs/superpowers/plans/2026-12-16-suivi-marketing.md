# Suivi marketing administrable : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fiche « Suivi marketing » dans l'admin (Meta Pixel, GA4, Google Ads, TikTok Pixel, activables séparément), bandeau de consentement, et balises branchées sur les événements du site, sans redéploiement.

**Architecture:** Une fiche unique Django (`contenus.SuiviMarketing`) exposée par `GET /api/site` (intégrations actives et complètes seulement). Le site (Next.js) lit ce bloc, affiche un bandeau si au moins une intégration est active, et un module `lib/suivi/` charge chaque balise par un `<script src>` ajouté après accord, sans script en ligne. `track()` reste la porte d'entrée des événements.

**Tech Stack:** Django 6.1 + Django Ninja + Unfold, pytest-django ; Next.js 16 (App Router), React, TypeScript strict, Tailwind, Playwright.

**Spécification :** `docs/lot-8-suivi-marketing.md`. Branche : `lot-8/suivi-marketing` (déjà créée). Messages de commit en français, terminés par la ligne `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

**Commandes utiles**

- API : `cd apps/api && env -u VIRTUAL_ENV uv run pytest contenus/tests/test_suivi.py -v` (ou `make test` à la racine)
- Lint API : `make lint`
- Site : `pnpm --filter @cyrsoftlab/web lint` puis `pnpm -r typecheck`
- Build du site : `pnpm tokens && pnpm --filter @cyrsoftlab/web build`

---

## Carte des fichiers

| Fichier | Rôle |
| --- | --- |
| `apps/api/contenus/models.py` (modifié) | Modèle `SuiviMarketing`, formats d'identifiants |
| `apps/api/contenus/migrations/0003_suivimarketing.py` (créé par `makemigrations`) | Table |
| `apps/api/contenus/migrations/0004_suivi_marketing_roles.py` (créé) | Permissions du modèle pour l'administrateur |
| `apps/api/contenus/reglages.py` (modifié) | Bloc `suivi` de l'API publique |
| `apps/api/contenus/signals.py` (modifié) | Rafraîchissement du site à l'enregistrement |
| `apps/api/contenus/admin.py` (modifié) | `SuiviMarketingAdmin` |
| `apps/api/tableau/navigation.py` (modifié) | Entrée de menu « Suivi marketing » |
| `apps/api/contenus/tests/test_suivi.py` (créé) | Tests pytest |
| `apps/web/lib/suivi/types.ts` (créé) | Types partagés |
| `apps/web/lib/suivi/formats.ts` (créé) | Formats d'identifiants, filtrage côté site |
| `apps/web/lib/suivi/chemins.ts` (créé) | Pages qui n'envoient jamais rien |
| `apps/web/lib/suivi/consentement.ts` (créé) | Lecture, écriture et abonnement au choix |
| `apps/web/lib/suivi/evenements.ts` (créé) | Table de correspondance des événements |
| `apps/web/lib/suivi/fournisseurs.ts` (créé) | Chargement et envoi pour chacun des quatre fournisseurs, liste des domaines |
| `apps/web/lib/suivi/index.ts` (créé) | Cœur : initialisation, pages vues, `signaler()` |
| `apps/web/lib/site-data.ts` (modifié) | Champ `suivi` de `Parametres` |
| `apps/web/lib/track.ts` (modifié) | Transmet `solution` et `reservation_debut` au module |
| `apps/web/components/suivi/Bandeau.tsx` (créé) | Bandeau de consentement |
| `apps/web/components/suivi/SuiviClient.tsx` (créé) | Initialise le module, pages vues par route |
| `apps/web/components/suivi/Suivi.tsx` (créé) | Composant serveur : lit les réglages |
| `apps/web/components/suivi/GererCookies.tsx` (créé) | Bouton du pied de page |
| `apps/web/app/layout.tsx`, `components/SiteFooter.tsx`, `components/reservation/BookingFlow.tsx` (modifiés) | Branchements |
| `apps/web/lib/content/textes.ts`, `apps/api/contenus/textes_par_defaut.json` (modifiés) | Texte de la page Confidentialité |
| `infra/Caddyfile` (modifié) | CSP du site |
| `apps/web/scripts/verifier-csp.ts` (créé), `apps/web/package.json`, `.github/workflows/ci.yml` (modifiés) | Contrôle des domaines de la CSP en CI |
| `apps/web/e2e/suivi.spec.ts` (créé), `apps/web/e2e/helpers.ts`, `apps/web/e2e/reservation.spec.ts`, `apps/web/playwright.config.ts` (modifiés) | Tests Playwright (projet « suivi » isolé, lancé après les autres) |
| `docs/journal.md`, `docs/lot-8-suivi-marketing.md` (modifiés) | Journal et cases cochées |

---

### Task 1: Modèle `SuiviMarketing` et formats d'identifiants

**Files:**
- Modify: `apps/api/contenus/models.py` (avant la ligne `# ---------- Textes du site ----------`)
- Create: `apps/api/contenus/tests/test_suivi.py`
- Create: `apps/api/contenus/migrations/0003_suivimarketing.py` (généré)

- [ ] **Step 1: Écrire les tests qui échouent**

Créer `apps/api/contenus/tests/test_suivi.py` :

```python
"""Lot 8 : fiche « Suivi marketing », formats d'identifiants, API publique, admin."""

import pytest
from django.core.exceptions import ValidationError

from contenus.models import SuiviMarketing

pytestmark = pytest.mark.django_db

VALIDES = {
    "meta_pixel_id": "1234567890123456",
    "ga4_mesure_id": "G-ABCDE12345",
    "ads_conversion_id": "AW-123456789",
    "ads_libelle": "AbC_dEf-123",
    "tiktok_pixel_id": "C1A2B3C4D5E6F7G8H9",
}


@pytest.mark.parametrize("champ", list(VALIDES))
def test_les_formats_valides_sont_acceptes(champ):
    SuiviMarketing(**{champ: VALIDES[champ]}).full_clean()


@pytest.mark.parametrize(
    ("champ", "valeur"),
    [
        ("meta_pixel_id", "12ab"),
        ("meta_pixel_id", "1234567890'; alert(1)//"),
        ("meta_pixel_id", "1234567890\n"),
        ("ga4_mesure_id", "g-abcde12345"),
        ("ga4_mesure_id", "G-ABCDE12345\n"),
        ("ads_conversion_id", "AW-12"),
        ("ads_conversion_id", "AW-123456789/abc"),
        ("ads_libelle", "a b c d e f"),
        ("ads_libelle", "abc'def_ghi"),
        ("tiktok_pixel_id", "abc"),
        ("tiktok_pixel_id", "C1A2B3C4D5E6F7G8H9\n"),
    ],
)
def test_les_formats_dangereux_ou_faux_sont_refuses(champ, valeur):
    with pytest.raises(ValidationError) as erreur:
        SuiviMarketing(**{champ: valeur}).full_clean()
    assert champ in erreur.value.message_dict


@pytest.mark.parametrize(
    ("actif", "manquant"),
    [
        ("meta_actif", "meta_pixel_id"),
        ("ga4_actif", "ga4_mesure_id"),
        ("ads_actif", "ads_conversion_id"),
        ("ads_actif", "ads_libelle"),
        ("tiktok_actif", "tiktok_pixel_id"),
    ],
)
def test_une_integration_active_doit_etre_complete(actif, manquant):
    valeurs = {k: v for k, v in VALIDES.items() if k != manquant}
    with pytest.raises(ValidationError) as erreur:
        SuiviMarketing(**{actif: True, **valeurs}).full_clean()
    assert manquant in erreur.value.message_dict


def test_une_integration_inactive_peut_rester_vide():
    SuiviMarketing().full_clean()
```

- [ ] **Step 2: Lancer les tests, constater l'échec**

Run: `cd apps/api && env -u VIRTUAL_ENV uv run pytest contenus/tests/test_suivi.py -v`
Expected: erreur de collecte `ImportError: cannot import name 'SuiviMarketing'`.

- [ ] **Step 3: Écrire le modèle**

Dans `apps/api/contenus/models.py`, insérer avant `# ---------- Textes du site ----------` :

```python
# ---------- Suivi marketing ----------

# Ces identifiants sont insérés dans des adresses de script et dans du JavaScript : les formats ci-dessous
# sont volontairement larges, mais n'admettent aucun caractère qui permettrait de sortir d'une chaîne.
# \Z (et non $) : « $ » accepterait un saut de ligne final.
FORMAT_META = RegexValidator(r"^\d{10,20}\Z", "Identifiant du pixel : 10 à 20 chiffres.")
FORMAT_GA4 = RegexValidator(
    r"^G-[A-Z0-9]{6,12}\Z", "Identifiant de mesure : G- suivi de 6 à 12 lettres majuscules ou chiffres."
)
FORMAT_ADS_ID = RegexValidator(r"^AW-\d{6,12}\Z", "Identifiant de conversion : AW- suivi de 6 à 12 chiffres.")
FORMAT_ADS_LIBELLE = RegexValidator(
    r"^[A-Za-z0-9_-]{6,40}\Z", "Libellé : 6 à 40 lettres, chiffres, tirets ou tirets bas."
)
FORMAT_TIKTOK = RegexValidator(
    r"^[A-Z0-9]{10,30}\Z", "Identifiant du pixel : 10 à 30 lettres majuscules ou chiffres."
)


class SuiviMarketing(Unique):
    """
    Balises de suivi publicitaire et d'audience. Chaque intégration s'active séparément ; le site ne
    les charge qu'avec l'accord du visiteur. Les identifiants ne sont pas secrets (visibles dans le HTML).
    """

    meta_actif = models.BooleanField("Meta Pixel actif", default=False)
    meta_pixel_id = models.CharField(
        "identifiant du pixel",
        max_length=20,
        blank=True,
        validators=[FORMAT_META],
        help_text="Dans le Gestionnaire d'événements de Meta, ouvrez votre pixel : l'identifiant est le "
        "nombre affiché sous son nom. Contrôle ensuite avec l'extension Meta Pixel Helper.",
    )
    ga4_actif = models.BooleanField("Google Analytics 4 actif", default=False)
    ga4_mesure_id = models.CharField(
        "identifiant de mesure",
        max_length=20,
        blank=True,
        validators=[FORMAT_GA4],
        help_text="Dans Google Analytics : Administration, Flux de données, votre flux web. L'identifiant "
        "commence par G-. Contrôle ensuite avec DebugView.",
    )
    ads_actif = models.BooleanField("Google Ads actif", default=False)
    ads_conversion_id = models.CharField(
        "identifiant de conversion",
        max_length=20,
        blank=True,
        validators=[FORMAT_ADS_ID],
        help_text="Dans Google Ads : Objectifs, Conversions, votre action de conversion, configuration de la "
        "balise. L'identifiant commence par AW-.",
    )
    ads_libelle = models.CharField(
        "libellé de conversion",
        max_length=40,
        blank=True,
        validators=[FORMAT_ADS_LIBELLE],
        help_text="Au même endroit : dans l'extrait fourni, le libellé suit l'identifiant dans send_to "
        "(AW-123456789/libellé). La conversion part à la confirmation d'une réservation.",
    )
    tiktok_actif = models.BooleanField("TikTok Pixel actif", default=False)
    tiktok_pixel_id = models.CharField(
        "identifiant du pixel",
        max_length=30,
        blank=True,
        validators=[FORMAT_TIKTOK],
        help_text="Dans TikTok Ads Manager : Outils, Événements, votre pixel. L'identifiant est une suite de "
        "lettres majuscules et de chiffres. Contrôle ensuite avec TikTok Pixel Helper.",
    )

    class Meta:
        verbose_name = "suivi marketing"
        verbose_name_plural = "suivi marketing"

    def __str__(self) -> str:
        return "Suivi marketing"

    def clean(self) -> None:
        requis = [
            ("meta_actif", "meta_pixel_id", "Meta Pixel"),
            ("ga4_actif", "ga4_mesure_id", "Google Analytics 4"),
            ("ads_actif", "ads_conversion_id", "Google Ads"),
            ("ads_actif", "ads_libelle", "Google Ads"),
            ("tiktok_actif", "tiktok_pixel_id", "TikTok Pixel"),
        ]
        erreurs = {
            champ: f"Obligatoire pour activer {nom}."
            for actif, champ, nom in requis
            if getattr(self, actif) and not getattr(self, champ)
        }
        if erreurs:
            raise ValidationError(erreurs)

    def configuration(self) -> dict:
        """Intégrations actives et complètes, telles que le site les lit."""
        out: dict = {}
        if self.meta_actif and self.meta_pixel_id:
            out["meta"] = {"pixel_id": self.meta_pixel_id}
        if self.ga4_actif and self.ga4_mesure_id:
            out["ga4"] = {"mesure_id": self.ga4_mesure_id}
        if self.ads_actif and self.ads_conversion_id and self.ads_libelle:
            out["ads"] = {"conversion_id": self.ads_conversion_id, "libelle": self.ads_libelle}
        if self.tiktok_actif and self.tiktok_pixel_id:
            out["tiktok"] = {"pixel_id": self.tiktok_pixel_id}
        return out


```

- [ ] **Step 4: Générer la migration**

Run: `cd apps/api && env -u VIRTUAL_ENV uv run python manage.py makemigrations contenus -n suivimarketing`
Expected: `contenus/migrations/0003_suivimarketing.py` créé, avec `CreateModel` `SuiviMarketing`.

- [ ] **Step 5: Lancer les tests, constater le succès**

Run: `cd apps/api && env -u VIRTUAL_ENV uv run pytest contenus/tests/test_suivi.py -v`
Expected: tous les tests passent.

- [ ] **Step 6: Commit**

```bash
git add apps/api/contenus/models.py apps/api/contenus/migrations/0003_suivimarketing.py apps/api/contenus/tests/test_suivi.py
git commit -m "API : fiche Suivi marketing et formats d'identifiants

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Exposition par `/api/site` et rafraîchissement du site

**Files:**
- Modify: `apps/api/contenus/reglages.py`
- Modify: `apps/api/contenus/signals.py`
- Modify: `apps/api/contenus/tests/test_suivi.py`

- [ ] **Step 1: Ajouter les tests qui échouent**

Ajouter à la fin de `apps/api/contenus/tests/test_suivi.py`, et ajouter `from contenus import reglages` aux imports :

```python
def _enregistrer(**valeurs):
    SuiviMarketing.objects.update_or_create(pk=1, defaults=valeurs)


def test_une_fiche_vide_n_expose_rien(client):
    assert client.get("/api/site").json()["parametres"]["suivi"] == {}


def test_les_integrations_actives_et_completes_sont_exposees(client):
    _enregistrer(
        meta_actif=True,
        meta_pixel_id=VALIDES["meta_pixel_id"],
        ga4_actif=True,
        ga4_mesure_id=VALIDES["ga4_mesure_id"],
        ads_actif=True,
        ads_conversion_id=VALIDES["ads_conversion_id"],
        ads_libelle=VALIDES["ads_libelle"],
        tiktok_actif=True,
        tiktok_pixel_id=VALIDES["tiktok_pixel_id"],
    )
    assert client.get("/api/site").json()["parametres"]["suivi"] == {
        "meta": {"pixel_id": "1234567890123456"},
        "ga4": {"mesure_id": "G-ABCDE12345"},
        "ads": {"conversion_id": "AW-123456789", "libelle": "AbC_dEf-123"},
        "tiktok": {"pixel_id": "C1A2B3C4D5E6F7G8H9"},
    }


def test_une_integration_desactivee_n_est_plus_exposee_mais_garde_son_identifiant(client):
    _enregistrer(meta_actif=False, meta_pixel_id=VALIDES["meta_pixel_id"], ga4_actif=True, ga4_mesure_id="G-ABCDE12345")
    assert client.get("/api/site").json()["parametres"]["suivi"] == {"ga4": {"mesure_id": "G-ABCDE12345"}}
    assert SuiviMarketing.charger().meta_pixel_id == VALIDES["meta_pixel_id"]


def test_les_donnees_incompletes_ne_sont_pas_exposees(client):
    # Écrites hors de l'admin (shell, import) : l'API ne doit jamais envoyer une balise à moitié configurée.
    _enregistrer(ads_actif=True, ads_conversion_id="AW-123456789", ads_libelle="", meta_actif=True)
    assert reglages.public()["suivi"] == {}


def test_un_enregistrement_du_suivi_rafraichit_le_site(monkeypatch, django_capture_on_commit_callbacks):
    appels = []
    monkeypatch.setattr("contenus.tasks.rafraichir_site.delay", lambda: appels.append(1))
    with django_capture_on_commit_callbacks(execute=True):
        fiche = SuiviMarketing.charger()
        fiche.meta_actif = False
        fiche.save()
    assert appels == [1]
```

- [ ] **Step 2: Constater l'échec**

Run: `cd apps/api && env -u VIRTUAL_ENV uv run pytest contenus/tests/test_suivi.py -v`
Expected: `KeyError: 'suivi'` sur les tests d'API, et `assert [] == [1]` sur le rafraîchissement.

- [ ] **Step 3: Brancher l'API publique et le signal**

Dans `apps/api/contenus/reglages.py`, remplacer l'import et ajouter le bloc :

```python
from .models import Coordonnees, Identite, InformationsLegales, Notifications, Referencement, SuiviMarketing
```

et, dans le dictionnaire retourné par `public()`, après la clé `"referencement": {...}` :

```python
        "suivi": SuiviMarketing.charger().configuration(),
```

Dans `apps/api/contenus/signals.py`, remplacer l'import et le tuple :

```python
from .models import Coordonnees, Identite, InformationsLegales, Notifications, Referencement, SuiviMarketing, Texte

SURVEILLES = (Identite, Coordonnees, InformationsLegales, Referencement, Notifications, SuiviMarketing, Texte)
```

- [ ] **Step 4: Constater le succès**

Run: `cd apps/api && env -u VIRTUAL_ENV uv run pytest contenus -v`
Expected: tous les tests de `contenus` passent (y compris les tests du lot 7).

- [ ] **Step 5: Commit**

```bash
git add apps/api/contenus/reglages.py apps/api/contenus/signals.py apps/api/contenus/tests/test_suivi.py
git commit -m "API : le bloc suivi est servi par /api/site et rafraîchit le site

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Admin, menu et permissions de l'administrateur

**Files:**
- Modify: `apps/api/contenus/admin.py`
- Modify: `apps/api/tableau/navigation.py`
- Create: `apps/api/templates/contenus/suivi_intro.html`
- Create: `apps/api/contenus/migrations/0004_suivi_marketing_roles.py`
- Modify: `apps/api/contenus/tests/test_suivi.py`

- [ ] **Step 1: Ajouter les tests qui échouent**

Ajouter à `apps/api/contenus/tests/test_suivi.py` (et `from django.urls import reverse` aux imports). La fiche n'existe en base qu'une fois chargée (la liste de l'admin la crée) : `_url()` la charge avant de viser sa page.

```python
URL = "admin:contenus_suivimarketing_change"


def _url():
    # La fiche n'existe qu'une fois chargée (la liste de l'admin la crée) : on la crée avant de viser sa page.
    return reverse(URL, args=[SuiviMarketing.charger().pk])


def test_l_administrateur_active_puis_desactive(client_admin):
    # La liste crée la fiche et y redirige, comme en usage réel.
    liste = client_admin.get(reverse("admin:contenus_suivimarketing_changelist"))
    assert liste.status_code == 302 and liste.url.endswith("/contenus/suivimarketing/1/change/")
    url = _url()

    reponse = client_admin.post(url, {"meta_actif": "on", "meta_pixel_id": "1234567890", "_save": "1"})
    assert reponse.status_code == 302
    assert reglages.public()["suivi"] == {"meta": {"pixel_id": "1234567890"}}

    # Case décochée : désactivée, identifiant conservé.
    reponse = client_admin.post(url, {"meta_pixel_id": "1234567890", "_save": "1"})
    assert reponse.status_code == 302
    assert reglages.public()["suivi"] == {}
    assert SuiviMarketing.charger().meta_pixel_id == "1234567890"


def test_l_admin_refuse_une_integration_active_sans_identifiant(client_admin):
    reponse = client_admin.post(_url(), {"ga4_actif": "on", "_save": "1"})
    assert reponse.status_code == 200
    assert "Obligatoire pour activer Google Analytics 4" in reponse.content.decode()
    assert SuiviMarketing.charger().ga4_actif is False


def test_l_admin_refuse_un_identifiant_mal_forme(client_admin):
    reponse = client_admin.post(
        _url(), {"tiktok_actif": "on", "tiktok_pixel_id": "x'; alert(1)//", "_save": "1"}
    )
    assert reponse.status_code == 200
    assert SuiviMarketing.charger().tiktok_pixel_id == ""


def test_la_page_affiche_l_aide_de_chaque_champ(client_admin):
    page = client_admin.get(_url()).content.decode()
    for champ in ("meta_pixel_id", "ga4_mesure_id", "ads_conversion_id", "ads_libelle", "tiktok_pixel_id"):
        assert f'name="{champ}"' in page
        # Unfold affiche l'aide telle quelle (texte du développeur, non échappé).
        assert SuiviMarketing._meta.get_field(champ).help_text in page


def test_la_page_rappelle_une_seule_fois_l_accord_du_visiteur(client_admin):
    page = client_admin.get(_url()).content.decode()
    assert page.count("Les balises ne se chargent qu'avec l'accord du visiteur") == 1
    assert page.index("Les balises ne se chargent") < page.index("Meta Pixel (Facebook")


def test_le_commercial_n_a_pas_acces_au_suivi(client_commercial):
    assert client_commercial.get(_url()).status_code == 403


def test_le_menu_de_l_administrateur_propose_le_suivi(client_admin):
    page = client_admin.get(reverse("admin:index")).content.decode()
    assert "/admin/contenus/suivimarketing/" in page
```

- [ ] **Step 2: Constater l'échec**

Run: `cd apps/api && env -u VIRTUAL_ENV uv run pytest contenus/tests/test_suivi.py -v`
Expected: `NoReverseMatch` (modèle non enregistré dans l'admin).

- [ ] **Step 3: Enregistrer l'admin**

Dans `apps/api/contenus/admin.py`, remplacer l'import :

```python
from .models import (
    Coordonnees,
    Identite,
    InformationsLegales,
    Notifications,
    Referencement,
    SuiviMarketing,
    Texte,
)
```

et ajouter après `NotificationsAdmin` :

```python
@admin.register(SuiviMarketing)
class SuiviMarketingAdmin(FicheUniqueAdmin):
    """Une section par intégration : interrupteur, puis seulement les champs nécessaires."""

    # Phrase valable pour toute la page, affichée une fois au-dessus des sections.
    change_form_before_template = "contenus/suivi_intro.html"
    fieldsets = [
        (
            "Meta Pixel (Facebook et Instagram)",
            {"fields": ["meta_actif", "meta_pixel_id"]},
        ),
        (
            "Google Analytics 4",
            {"fields": ["ga4_actif", "ga4_mesure_id"]},
        ),
        (
            "Google Ads",
            {"fields": ["ads_actif", "ads_conversion_id", "ads_libelle"]},
        ),
        (
            "TikTok Pixel",
            {"fields": ["tiktok_actif", "tiktok_pixel_id"]},
        ),
    ]
```

Créer `apps/api/templates/contenus/suivi_intro.html` (rappel au-dessus des sections ; un fieldset vide afficherait un cadre vide dans Unfold) :

```html
{% comment %}Rappel affiché au-dessus des sections de la fiche Suivi marketing (valable pour toute la page).{% endcomment %}
<p class="leading-relaxed max-w-4xl text-subtle mb-6">
  Les balises ne se chargent qu'avec l'accord du visiteur (bandeau du site). Elles n'apparaissent pas tant que l'intégration est inactive ou incomplète.
</p>
```

Dans `apps/api/tableau/navigation.py`, après l'élément « Référencement » (le bloc `_item("Référencement", "travel_explore", ..., admin_only=True),`), ajouter :

```python
                    _item(
                        "Suivi marketing",
                        "ads_click",
                        "admin:contenus_suivimarketing_changelist",
                        admin_only=True,
                    ),
```

- [ ] **Step 4: Donner les permissions à l'administrateur (migration de données)**

Créer `apps/api/contenus/migrations/0004_suivi_marketing_roles.py` :

```python
from django.contrib.auth.management import create_permissions
from django.db import migrations

from accounts.roles import apply_roles


def permissions_et_roles(apps, schema_editor):
    # Les permissions d'un modèle neuf n'existent qu'après post_migrate : on les crée ici, puis on
    # réapplique les rôles (l'administrateur reçoit toutes les permissions de l'application contenus).
    for config in apps.get_app_configs():
        config.models_module = True
        create_permissions(config, apps=apps, verbosity=0)
        config.models_module = None
    apply_roles(apps)


class Migration(migrations.Migration):
    dependencies = [
        ("contenus", "0003_suivimarketing"),
        ("accounts", "0004_roles_lot_6"),
    ]

    operations = [migrations.RunPython(permissions_et_roles, migrations.RunPython.noop)]
```

- [ ] **Step 5: Constater le succès, puis le lint**

Run: `cd apps/api && env -u VIRTUAL_ENV uv run pytest contenus tableau -v`
Expected: tous les tests passent. Si `test_le_menu_de_l_administrateur_propose_le_suivi` échoue parce que le tableau de bord n'affiche pas le menu sur `admin:index`, lire `tableau/tests/` pour l'URL qui l'affiche et l'adapter.

Run: `make lint`
Expected: aucune erreur (corriger le formatage avec `make format` au besoin).

- [ ] **Step 6: Commit**

```bash
git add apps/api/contenus/admin.py apps/api/templates/contenus/suivi_intro.html apps/api/tableau/navigation.py apps/api/contenus/migrations/0004_suivi_marketing_roles.py apps/api/contenus/tests/test_suivi.py
git commit -m "Admin : rubrique Suivi marketing réservée à l'administrateur

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Types et lecture côté site

**Files:**
- Create: `apps/web/lib/suivi/types.ts`
- Create: `apps/web/lib/suivi/formats.ts`
- Create: `apps/web/lib/suivi/chemins.ts`
- Modify: `apps/web/lib/site-data.ts`

- [ ] **Step 1: Créer les types**

`apps/web/lib/suivi/types.ts` :

```ts
/** Intégrations actives et complètes, telles que l'API les envoie (GET /api/site, bloc « suivi »). */
export interface ConfigSuivi {
  meta?: { pixel_id: string };
  ga4?: { mesure_id: string };
  ads?: { conversion_id: string; libelle: string };
  tiktok?: { pixel_id: string };
}

export type IdFournisseur = "meta" | "ga4" | "ads" | "tiktok";

/** Catégorie de consentement : « mesure » (audience) ou « publicite ». Ce sont aussi les clés du choix enregistré. */
export type Categorie = "mesure" | "publicite";

/** « page » : page affichée. Les autres viennent de track() ou de l'écran de confirmation de réservation. */
export type Etape = "page" | "solution" | "reservation_debut" | "reservation";
export type EtapeSignalee = Exclude<Etape, "page">;
```

- [ ] **Step 2: Créer les formats (double contrôle côté site)**

`apps/web/lib/suivi/formats.ts` :

```ts
import type { ConfigSuivi } from "./types";

/**
 * Mêmes formats que l'API (apps/api/contenus/models.py). Ils sont revérifiés ici parce que les identifiants
 * entrent dans des adresses de script : une valeur qui ne les respecte pas n'est jamais utilisée.
 */
export const FORMATS = {
  meta: /^\d{10,20}$/,
  ga4: /^G-[A-Z0-9]{6,12}$/,
  adsId: /^AW-\d{6,12}$/,
  adsLibelle: /^[A-Za-z0-9_-]{6,40}$/,
  tiktok: /^[A-Z0-9]{10,30}$/,
} as const;

export function valider(c: ConfigSuivi | undefined): ConfigSuivi {
  const out: ConfigSuivi = {};
  if (!c) return out;
  // Le JSON de l'API peut en théorie contenir autre chose qu'une chaîne : le type est contrôlé avant le format.
  if (c.meta && typeof c.meta.pixel_id === "string" && FORMATS.meta.test(c.meta.pixel_id)) {
    out.meta = { pixel_id: c.meta.pixel_id };
  }
  if (c.ga4 && typeof c.ga4.mesure_id === "string" && FORMATS.ga4.test(c.ga4.mesure_id)) {
    out.ga4 = { mesure_id: c.ga4.mesure_id };
  }
  if (
    c.ads &&
    typeof c.ads.conversion_id === "string" &&
    FORMATS.adsId.test(c.ads.conversion_id) &&
    typeof c.ads.libelle === "string" &&
    FORMATS.adsLibelle.test(c.ads.libelle)
  ) {
    out.ads = { conversion_id: c.ads.conversion_id, libelle: c.ads.libelle };
  }
  if (c.tiktok && typeof c.tiktok.pixel_id === "string" && FORMATS.tiktok.test(c.tiktok.pixel_id)) {
    out.tiktok = { pixel_id: c.tiktok.pixel_id };
  }
  return out;
}
```

- [ ] **Step 3: Créer la liste des pages muettes**

`apps/web/lib/suivi/chemins.ts` :

```ts
/**
 * Pages qui n'envoient jamais rien aux balises : l'adresse d'un rendez-vous contient un jeton secret
 * (lien de l'e-mail), l'espace visiteur montre des données personnelles, et les deux autres ne sont pas
 * des visites. Les balises lisent l'adresse complète de la page : sur ces pages, elles ne sont pas chargées.
 */
const MUETTES = [/^\/rendez-vous(\/|$)/, /^\/mon-espace(\/|$)/, /^\/interne(\/|$)/, /^\/apercu-effets(\/|$)/];

export function pageMuette(chemin: string = window.location.pathname): boolean {
  return MUETTES.some((motif) => motif.test(chemin));
}
```

- [ ] **Step 4: Lire le bloc `suivi` dans `site-data.ts`**

Dans `apps/web/lib/site-data.ts` :

1. Ajouter l'import : `import type { ConfigSuivi } from "./suivi/types";`
2. Dans `interface Parametres`, après la ligne `referencement: {...};` ajouter : `  suivi: ConfigSuivi;`
3. Dans `PARAMETRES_VIDES`, après la ligne `referencement: { indexation: true, google_verification: "", bing_verification: "" },` ajouter : `  suivi: {},`
4. Dans `fusion`, après la ligne `referencement: { ...base.referencement, ...recu.referencement },` ajouter : `    suivi: recu.suivi ?? {},`

- [ ] **Step 5: Vérifier**

Run: `pnpm --filter @cyrsoftlab/web lint && pnpm -r typecheck`
Expected: aucune erreur.

- [ ] **Step 6: Commit**

```bash
git add apps/web/lib/suivi apps/web/lib/site-data.ts
git commit -m "Site : types du suivi marketing et lecture du bloc suivi

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Consentement, fournisseurs et cœur du module

**Files:**
- Create: `apps/web/lib/suivi/consentement.ts`
- Create: `apps/web/lib/suivi/evenements.ts`
- Create: `apps/web/lib/suivi/fournisseurs.ts`
- Create: `apps/web/lib/suivi/index.ts`

Ce module n'a pas de test unitaire propre (le site n'a pas d'outil de test unitaire) : il est couvert par Playwright à la tâche 10. Les fonctions pures sont gardées petites pour cette raison.

- [ ] **Step 1: Le choix de consentement**

`apps/web/lib/suivi/consentement.ts` :

```ts
import type { Categorie } from "./types";

/** À augmenter quand les catégories ou les fournisseurs changent : le choix est alors redemandé. */
export const VERSION = 1;
/** Clé du choix dans localStorage (lue aussi par index.ts pour l'évènement « storage »). */
export const CLE = "cs-consent";

/** Émis (window) à chaque enregistrement du choix ; le détail est le choix. */
export const EVENEMENT_CHOIX = "cs-consent";
/** Émis (window) par « Gérer mes cookies » pour rouvrir le bandeau. */
export const EVENEMENT_OUVRIR = "cs-consent-ouvrir";

export type Choix = Record<Categorie, boolean> & { version: number; date: string };

/** Lecture d'une valeur brute du stockage ; null si absente, illisible ou d'une autre version. */
export function analyser(brut: string): Choix | null {
  if (!brut) return null;
  try {
    const c = JSON.parse(brut) as Partial<Choix>;
    if (c.version !== VERSION || typeof c.mesure !== "boolean" || typeof c.publicite !== "boolean") return null;
    return { version: c.version, mesure: c.mesure, publicite: c.publicite, date: String(c.date ?? "") };
  } catch {
    return null;
  }
}

export function brut(): string {
  try {
    return localStorage.getItem(CLE) ?? "";
  } catch {
    return "";
  }
}

export const lire = (): Choix | null => analyser(brut());

export function enregistrer(mesure: boolean, publicite: boolean): Choix {
  // Date en UTC (ISO 8601), comme toutes les dates du projet.
  const choix: Choix = { version: VERSION, mesure, publicite, date: new Date().toISOString() };
  try {
    localStorage.setItem(CLE, JSON.stringify(choix));
  } catch {
    // Stockage bloqué : le choix vaut pour la page affichée seulement.
  }
  window.dispatchEvent(new CustomEvent<Choix>(EVENEMENT_CHOIX, { detail: choix }));
  return choix;
}

/** Abonnement pour useSyncExternalStore : le choix change dans cet onglet ou dans un autre. */
export function abonner(rappel: () => void): () => void {
  window.addEventListener(EVENEMENT_CHOIX, rappel);
  window.addEventListener("storage", rappel);
  return () => {
    window.removeEventListener(EVENEMENT_CHOIX, rappel);
    window.removeEventListener("storage", rappel);
  };
}

export const demanderLeChoix = (): void => {
  window.dispatchEvent(new Event(EVENEMENT_OUVRIR));
};

/**
 * Cookies posés par les balises, par catégorie (noms documentés par les fournisseurs, à recontrôler si l'un
 * d'eux change) : mesure = Google Analytics _ga et _ga_<id> ; publicité = Meta _fbp et _fbc, Google Ads
 * _gcl_*, TikTok _ttp et _tt_enable_cookie.
 */
const COOKIES_TIERS: Record<Categorie, RegExp> = {
  mesure: /^(_ga|_ga_.+)$/,
  publicite: /^(_fbp|_fbc|_gcl_.+|_ttp|_tt_enable_cookie)$/,
};

/** Efface les cookies des balises des catégories données, sur le domaine de la page et ses domaines parents. */
export function supprimerCookiesTiers(categories: Categorie[]): void {
  if (categories.length === 0) return;
  const motifs = categories.map((c) => COOKIES_TIERS[c]);
  const parties = window.location.hostname.split(".");
  const domaines: (string | null)[] = [null];
  for (let i = 0; i < parties.length - 1; i++) domaines.push(parties.slice(i).join("."));
  for (const morceau of document.cookie.split(";")) {
    const nom = morceau.split("=")[0]?.trim();
    if (!nom || !motifs.some((m) => m.test(nom))) continue;
    for (const domaine of domaines) {
      document.cookie = `${nom}=; Max-Age=0; Path=/${domaine ? `; Domain=${domaine}` : ""}`;
    }
  }
}
```

- [ ] **Step 2: La table de correspondance des événements**

`apps/web/lib/suivi/evenements.ts` :

```ts
import type { Etape, IdFournisseur } from "./types";

/**
 * Nom de l'événement chez chaque fournisseur, pour chaque étape du site. Une étape absente n'est pas
 * envoyée à ce fournisseur. Seul fichier à modifier pour changer une correspondance (spécification du lot 8).
 * TikTok : « page » est la méthode ttq.page(), les autres sont des événements ttq.track().
 */
export const NOMS: Record<IdFournisseur, Partial<Record<Etape, string>>> = {
  meta: { page: "PageView", solution: "ViewContent", reservation_debut: "InitiateCheckout", reservation: "Schedule" },
  ga4: { page: "page_view", solution: "view_item", reservation_debut: "begin_checkout", reservation: "generate_lead" },
  ads: { reservation: "conversion" },
  tiktok: { page: "page", solution: "ViewContent", reservation_debut: "InitiateCheckout", reservation: "SubmitForm" },
};
```

- [ ] **Step 3: Les quatre fournisseurs**

`apps/web/lib/suivi/fournisseurs.ts` :

```ts
import { NOMS } from "./evenements";
import type { Categorie, ConfigSuivi, Etape, IdFournisseur } from "./types";

/**
 * Domaines contactés par chaque balise. Liste de départ établie d'après la documentation des fournisseurs ;
 * à compléter en navigateur réel avec les violations de CSP. `scripts/verifier-csp.ts` contrôle que chaque
 * domaine figure dans la CSP de `infra/Caddyfile`.
 */
export const DOMAINES: Record<IdFournisseur, { script: string[]; connect: string[]; img: string[] }> = {
  meta: {
    script: ["https://connect.facebook.net"],
    connect: ["https://www.facebook.com", "https://connect.facebook.net"],
    img: ["https://www.facebook.com"],
  },
  ga4: {
    script: ["https://www.googletagmanager.com"],
    connect: ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com"],
    img: ["https://*.google-analytics.com", "https://*.googletagmanager.com"],
  },
  ads: {
    script: ["https://www.googletagmanager.com"],
    connect: ["https://*.g.doubleclick.net", "https://www.google.com"],
    img: ["https://*.g.doubleclick.net", "https://www.google.com"],
  },
  tiktok: {
    script: ["https://analytics.tiktok.com"],
    connect: ["https://analytics.tiktok.com"],
    img: ["https://analytics.tiktok.com"],
  },
};

export interface Fournisseur {
  categorie: Categorie;
  /** L'intégration est-elle présente dans la configuration ? */
  configure(c: ConfigSuivi): boolean;
  charger(c: ConfigSuivi): void;
  envoyer(c: ConfigSuivi, etape: Etape, detail: string): void;
}

type Appel = (...args: unknown[]) => void;

interface Fbq extends Appel {
  queue: unknown[];
  push: Fbq;
  loaded: boolean;
  version: string;
  callMethod?: Appel;
  disablePushState?: boolean;
}
interface Ttq extends Array<unknown> {
  _i: Record<string, unknown[] & { _u?: string }>;
  _t: Record<string, number>;
  _o: Record<string, object>;
  [methode: string]: unknown;
}
interface Fenetre {
  fbq?: Fbq;
  _fbq?: Fbq;
  dataLayer?: unknown[];
  gtag?: Appel;
  ttq?: Ttq;
  TiktokAnalyticsObject?: string;
}
const fenetre = (): Fenetre => window as unknown as Fenetre;

function ajouterScript(src: string): void {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

// ---------- Meta Pixel ----------

const meta: Fournisseur = {
  categorie: "publicite",
  configure: (c) => Boolean(c.meta),
  charger(c) {
    const id = c.meta?.pixel_id;
    if (!id) return;
    const w = fenetre();
    if (!w.fbq) {
      // File d'attente reprise par fbevents.js à son chargement (même contrat que l'extrait de Meta).
      const fbq: Fbq = ((...args: unknown[]) => {
        if (fbq.callMethod) fbq.callMethod(...args);
        else fbq.queue.push(args);
      }) as Fbq;
      fbq.queue = [];
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = "2.0";
      // Pas de PageView automatique de fbevents.js à chaque navigation interne : le module les envoie
      // lui-même. Comportement documenté par Meta, à contrôler avec Meta Pixel Helper avant l'ouverture.
      fbq.disablePushState = true;
      w.fbq = fbq;
      w._fbq = fbq;
    }
    ajouterScript("https://connect.facebook.net/en_US/fbevents.js");
    w.fbq("init", id);
  },
  envoyer(c, etape, detail) {
    const nom = NOMS.meta[etape];
    const fbq = fenetre().fbq;
    if (!nom || !c.meta || !fbq) return;
    if (etape === "solution") fbq("track", nom, { content_name: detail });
    else fbq("track", nom);
  },
};

// ---------- Google (gtag.js, partagé par GA4 et Google Ads) ----------

function initialiserGtag(idPourLeScript: string): void {
  const w = fenetre();
  if (w.gtag) return;
  w.dataLayer = w.dataLayer ?? [];
  w.gtag = function gtag() {
    // gtag.js ne reconnaît que des objets « arguments » dans dataLayer, pas des tableaux.
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer?.push(arguments);
  };
  w.gtag("js", new Date());
  ajouterScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(idPourLeScript)}`);
}

const ga4: Fournisseur = {
  categorie: "mesure",
  configure: (c) => Boolean(c.ga4),
  charger(c) {
    const id = c.ga4?.mesure_id;
    if (!id) return;
    initialiserGtag(id);
    // Les pages vues sont envoyées une par une (navigation interne comprise) : pas d'envoi automatique.
    fenetre().gtag?.("config", id, { send_page_view: false });
  },
  envoyer(c, etape, detail) {
    const nom = NOMS.ga4[etape];
    const gtag = fenetre().gtag;
    if (!nom || !c.ga4 || !gtag) return;
    // send_to : sans lui, gtag envoie aussi l'événement à Google Ads quand les deux sont chargés.
    const send_to = c.ga4.mesure_id;
    if (etape === "page") {
      // Adresse complète : garde les utm_* et le gclid nécessaires à l'attribution des campagnes.
      gtag("event", nom, { send_to, page_title: document.title, page_location: window.location.href });
    } else if (etape === "solution") {
      gtag("event", nom, { send_to, items: [{ item_id: detail, item_name: detail }] });
    } else {
      gtag("event", nom, { send_to });
    }
  },
};

const ads: Fournisseur = {
  categorie: "publicite",
  configure: (c) => Boolean(c.ads),
  charger(c) {
    const id = c.ads?.conversion_id;
    if (!id) return;
    initialiserGtag(id);
    // Google Ads ne reçoit que la conversion (spécification) : pas de page vue automatique.
    fenetre().gtag?.("config", id, { send_page_view: false });
  },
  envoyer(c, etape) {
    const nom = NOMS.ads[etape];
    const gtag = fenetre().gtag;
    if (!nom || !c.ads || !gtag) return;
    gtag("event", nom, { send_to: `${c.ads.conversion_id}/${c.ads.libelle}` });
  },
};

// ---------- TikTok Pixel ----------

const METHODES_TIKTOK = [
  "page",
  "track",
  "identify",
  "instances",
  "debug",
  "on",
  "off",
  "once",
  "ready",
  "alias",
  "group",
  "enableCookie",
  "disableCookie",
  "holdConsent",
  "revokeConsent",
  "grantConsent",
];

const tiktok: Fournisseur = {
  categorie: "publicite",
  configure: (c) => Boolean(c.tiktok),
  charger(c) {
    const id = c.tiktok?.pixel_id;
    if (!id) return;
    const w = fenetre();
    w.TiktokAnalyticsObject = "ttq";
    // File d'attente reprise par events.js : même contrat que l'extrait de TikTok (méthodes différées,
    // _i, _t et _o par identifiant, _u adresse du script). À comparer à l'extrait actuel du Gestionnaire
    // d'événements.
    const ttq = (w.ttq = w.ttq ?? (Object.assign([], { _i: {}, _t: {}, _o: {} }) as unknown as Ttq));
    for (const methode of METHODES_TIKTOK) {
      ttq[methode] = ttq[methode] ?? ((...args: unknown[]) => ttq.push([methode, ...args]));
    }
    ttq._i[id] = Object.assign([], { _u: "https://analytics.tiktok.com/i18n/pixel/events.js" });
    ttq._t[id] = Date.now();
    ttq._o[id] = {};
    ajouterScript(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(id)}&lib=ttq`);
  },
  envoyer(c, etape, detail) {
    const nom = NOMS.tiktok[etape];
    const ttq = fenetre().ttq;
    if (!nom || !c.tiktok || !ttq) return;
    if (etape === "page") (ttq.page as Appel)();
    else if (etape === "solution") (ttq.track as Appel)(nom, { content_name: detail });
    else (ttq.track as Appel)(nom);
  },
};

export const FOURNISSEURS: Record<IdFournisseur, Fournisseur> = { meta, ga4, ads, tiktok };
export const IDS = Object.keys(FOURNISSEURS) as IdFournisseur[];
```

- [ ] **Step 4: Le cœur du module**

`apps/web/lib/suivi/index.ts` :

```ts
import { pageMuette } from "./chemins";
import { CLE, type Choix, EVENEMENT_CHOIX, lire, supprimerCookiesTiers } from "./consentement";
import { valider } from "./formats";
import { FOURNISSEURS, IDS } from "./fournisseurs";
import type { Categorie, ConfigSuivi, EtapeSignalee, IdFournisseur } from "./types";

/**
 * Suivi marketing côté navigateur. Rien n'est chargé ni envoyé sans l'accord de la catégorie du fournisseur.
 * Les événements du site arrivent par signaler() ; les pages vues par pageAffichee() (SuiviClient).
 */

let config: ConfigSuivi = {};
let choix: Choix | null = null;
let initialise = false;
const charges = new Set<IdFournisseur>();
// Événements émis avant l'initialisation (l'ordre d'hydratation n'est pas garanti) : rejoués ensuite.
const attente: Array<[EtapeSignalee, string]> = [];

function autorise(id: IdFournisseur): boolean {
  const f = FOURNISSEURS[id];
  return f.configure(config) && choix?.[f.categorie] === true;
}

function activer(id: IdFournisseur): void {
  FOURNISSEURS[id].charger(config);
  charges.add(id);
  FOURNISSEURS[id].envoyer(config, "page", "");
}

const CATEGORIES: Categorie[] = ["mesure", "publicite"];

/** Nouveau choix (cet onglet ou un autre) ; null vaut refus complet. */
function surChoix(nouveau: Choix | null): void {
  const ancien = choix;
  choix = nouveau;
  // Catégorie retirée : ses cookies sont effacés, même sans balise chargée (visite précédente).
  const retirees = CATEGORIES.filter((cat) => ancien?.[cat] === true && nouveau?.[cat] !== true);
  supprimerCookiesTiers(retirees);
  // Une balise chargée dont la catégorie n'est plus acceptée : rechargement pour retirer ses scripts.
  if ([...charges].some((id) => !autorise(id))) {
    window.location.reload();
    return;
  }
  if (pageMuette()) return;
  for (const id of IDS) if (autorise(id) && !charges.has(id)) activer(id);
}

export function initialiser(c: ConfigSuivi): void {
  if (initialise) return;
  initialise = true;
  config = valider(c);
  choix = lire();
  window.addEventListener(EVENEMENT_CHOIX, (e) => surChoix((e as CustomEvent<Choix>).detail));
  // Choix modifié dans un autre onglet (key null : stockage vidé). Valeur disparue = refus complet.
  window.addEventListener("storage", (e) => {
    if (e.key === CLE || e.key === null) surChoix(lire());
  });
}

/** À chaque page affichée : chargement des balises autorisées (première fois) ou page vue, puis événements en attente. */
export function pageAffichee(): void {
  if (!initialise || pageMuette()) return;
  for (const id of IDS) {
    if (!autorise(id)) continue;
    if (charges.has(id)) FOURNISSEURS[id].envoyer(config, "page", "");
    else activer(id);
  }
  for (const [etape, detail] of attente.splice(0)) signaler(etape, detail);
}

/** Étape du parcours (solution consultée, réservation commencée ou confirmée) vers les balises chargées. */
export function signaler(etape: EtapeSignalee, detail = ""): void {
  if (typeof window === "undefined") return;
  if (!initialise) {
    attente.push([etape, detail]);
    return;
  }
  if (pageMuette()) return;
  for (const id of IDS) if (autorise(id) && charges.has(id)) FOURNISSEURS[id].envoyer(config, etape, detail);
}
```

- [ ] **Step 5: Vérifier**

Run: `pnpm --filter @cyrsoftlab/web lint && pnpm -r typecheck`
Expected: aucune erreur. Si le lint refuse `prefer-rest-params` malgré le commentaire de désactivation, vérifier que le commentaire est sur la ligne juste avant `w.dataLayer?.push(arguments)`.

- [ ] **Step 6: Commit**

```bash
git add apps/web/lib/suivi
git commit -m "Site : module de suivi (consentement, quatre balises, événements)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Branchement sur les événements existants

**Files:**
- Modify: `apps/web/lib/track.ts`
- Modify: `apps/web/components/reservation/BookingFlow.tsx`

- [ ] **Step 1: `track()` transmet `solution` et `reservation_debut`**

Dans `apps/web/lib/track.ts` :

1. Ajouter en tête, après le commentaire d'en-tête : `import { signaler } from "./suivi";`
2. Remplacer la fonction `track` par :

```ts
export function track(name: TrackName, detail = ""): void {
  // Balises marketing : seules ces deux étapes ont un équivalent (la page vue vient de SuiviClient).
  if (name === "solution" || name === "reservation_debut") signaler(name, detail);
  if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") return;
  const body = JSON.stringify({ name, path: window.location.pathname, detail });
  try {
    navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }));
  } catch {
    // Mesure facultative : une erreur d'envoi ne doit jamais gêner le visiteur.
  }
}
```

`trackOnce` appelle `track` : `solution` y passe aussi, sans autre changement.

- [ ] **Step 2: La confirmation de réservation émet `reservation`**

Dans `apps/web/components/reservation/BookingFlow.tsx` :

1. Ajouter l'import : `import { signaler } from "@/lib/suivi";`
2. Dans `confirm()`, remplacer :

```ts
      setAppointment(a);
      go(5);
```

par :

```ts
      setAppointment(a);
      // Conversion pour les balises (réservation confirmée ou demande de rencontre envoyée).
      signaler("reservation");
      go(5);
```

- [ ] **Step 3: Vérifier**

Run: `pnpm --filter @cyrsoftlab/web lint && pnpm -r typecheck`
Expected: aucune erreur.

- [ ] **Step 4: Commit**

```bash
git add apps/web/lib/track.ts apps/web/components/reservation/BookingFlow.tsx
git commit -m "Site : les étapes du parcours alimentent les balises

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Bandeau, initialisation et bouton « Gérer mes cookies »

**Files:**
- Create: `apps/web/components/suivi/Bandeau.tsx`
- Create: `apps/web/components/suivi/suivi.css`
- Create: `apps/web/components/suivi/SuiviClient.tsx`
- Create: `apps/web/components/suivi/Suivi.tsx`
- Create: `apps/web/components/suivi/GererCookies.tsx`
- Modify: `apps/web/app/layout.tsx`
- Modify: `apps/web/components/SiteFooter.tsx`

- [ ] **Step 1: Le bandeau**

`apps/web/components/suivi/Bandeau.tsx` :

```tsx
"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ds";
import { surPageApercu } from "@/lib/effets/apercu";
import { abonner, analyser, brut, enregistrer, EVENEMENT_OUVRIR } from "@/lib/suivi/consentement";
import { valider } from "@/lib/suivi/formats";
import type { ConfigSuivi } from "@/lib/suivi/types";
import "./suivi.css";

/**
 * Bandeau de consentement : visible tant qu'aucun choix n'est enregistré (ou si le visiteur le rouvre).
 * « Tout refuser » et « Tout accepter » ont le même poids. Fermer sans choisir n'est pas possible :
 * sans choix, aucune balise ne se charge.
 */
export function Bandeau({ config }: { config: ConfigSuivi }) {
  // null : rendu serveur ou hydratation, le stockage n'est pas encore lu (évite un écart d'hydratation).
  const stocke = useSyncExternalStore(abonner, brut, () => null);
  const [rouvert, setRouvert] = useState(false);
  const [detail, setDetail] = useState(false);
  const [mesure, setMesure] = useState(false);
  const [publicite, setPublicite] = useState(false);
  // Choix fait sur cette page : masque le bandeau même si le stockage est bloqué (le choix vaut pour la page).
  const [masque, setMasque] = useState(false);
  const zone = useRef<HTMLElement>(null);
  // Élément qui avait le focus avant la réouverture, pour le lui rendre après le choix.
  const precedent = useRef<HTMLElement | null>(null);

  // Seules les intégrations valides sont proposées (mêmes formats que le module de suivi).
  const valide = valider(config);
  const aMesure = Boolean(valide.ga4);
  const aPublicite = Boolean(valide.meta ?? valide.ads ?? valide.tiktok);
  const choix = stocke === null ? null : analyser(stocke);

  useEffect(() => {
    const rouvrir = () => {
      const actif = document.activeElement;
      if (actif instanceof HTMLElement && !zone.current?.contains(actif)) precedent.current = actif;
      const actuel = analyser(brut());
      setMesure(Boolean(actuel?.mesure));
      setPublicite(Boolean(actuel?.publicite));
      setDetail(true);
      setRouvert(true);
      setMasque(false);
      // Déjà ouvert : l'effet ci-dessous ne se redéclenche pas, le focus est donné ici.
      zone.current?.focus();
    };
    window.addEventListener(EVENEMENT_OUVRIR, rouvrir);
    return () => window.removeEventListener(EVENEMENT_OUVRIR, rouvrir);
  }, []);

  // Rouvert par le visiteur : le focus va au bandeau (jamais à la première apparition).
  useEffect(() => {
    if (rouvert) zone.current?.focus();
  }, [rouvert]);

  const visible = stocke !== null && (choix === null || rouvert);
  if (!visible || masque || surPageApercu()) return null;

  function choisir(m: boolean, p: boolean) {
    enregistrer(aMesure && m, aPublicite && p);
    setRouvert(false);
    setDetail(false);
    setMasque(true);
    // Bandeau rouvert : le focus revient là où le visiteur l'avait laissé.
    const retour = precedent.current;
    precedent.current = null;
    if (retour) requestAnimationFrame(() => retour.focus());
  }

  const objets = [
    aMesure ? "nous mesurons l’audience du site" : null,
    aPublicite ? "nous suivons l’efficacité de nos publicités" : null,
  ].filter(Boolean);

  return (
    <section
      ref={zone}
      tabIndex={-1}
      aria-labelledby="cs-consent-titre"
      className="cs-consent fixed inset-x-4 z-50 rounded-lg border border-line-strong bg-bg-raised p-5 shadow-float outline-none md:right-auto md:max-w-[30rem]"
    >
      <h2 id="cs-consent-titre" className="label m-0 mb-2 text-ink">
        {aMesure ? "Cookies et mesure d’audience" : "Cookies publicitaires"}
      </h2>
      <p className="body-s m-0 mb-4 text-ink-muted">
        Avec votre accord, {objets.join(" et ")}. Sans accord, aucune balise de ce type n’est chargée. Vous pouvez
        changer d’avis à tout moment depuis le pied de page.{" "}
        <Link href="/confidentialite" className="cs-focusable text-ember-text">
          Politique de confidentialité
        </Link>
      </p>
      {detail ? (
        <fieldset className="m-0 mb-4 flex flex-col gap-3 border-0 p-0">
          <legend className="sr-only">Catégories de cookies</legend>
          {aMesure ? (
            <label className="body-s flex items-start gap-3 text-ink">
              <input
                type="checkbox"
                className="cs-focusable mt-1"
                checked={mesure}
                onChange={(e) => setMesure(e.target.checked)}
              />
              <span>
                Mesure d’audience
                <span className="block text-ink-muted">Google Analytics : pages vues et parcours.</span>
              </span>
            </label>
          ) : null}
          {aPublicite ? (
            <label className="body-s flex items-start gap-3 text-ink">
              <input
                type="checkbox"
                className="cs-focusable mt-1"
                checked={publicite}
                onChange={(e) => setPublicite(e.target.checked)}
              />
              <span>
                Publicité
                <span className="block text-ink-muted">
                  Meta, Google Ads et TikTok : mesurer les résultats de nos annonces.
                </span>
              </span>
            </label>
          ) : null}
        </fieldset>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button variant="glass" size="sm" onClick={() => choisir(false, false)}>
          Tout refuser
        </Button>
        <Button variant="glass" size="sm" onClick={() => choisir(true, true)}>
          Tout accepter
        </Button>
        {detail ? (
          <Button variant="ghost" size="sm" onClick={() => choisir(mesure, publicite)}>
            Enregistrer mon choix
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setDetail(true)}>
            Personnaliser
          </Button>
        )}
      </div>
    </section>
  );
}
```

`apps/web/components/suivi/suivi.css` (position du bandeau : au-dessus du bouton de l'assistant et de la barre mobile, sans les cacher) :

```css
/* Bandeau de consentement : position seulement ; le reste passe par les classes Tailwind (tokens). */
.cs-consent { bottom: var(--space-4); }

/* Sur mobile, le bandeau se place au-dessus du bouton de l'assistant (48 px, bottom = space-4) et,
   quand elle est affichée, de la barre « Réserver un échange » (60 px) sous laquelle ce bouton est remonté
   (voir assistant.css et home.css) : il ne cache aucun des deux. */
@media (max-width: 767px) {
  .cs-consent { bottom: calc(var(--space-4) * 2 + 48px); }
  body:has(.cs-mobilebar) .cs-consent { bottom: calc(var(--space-4) * 3 + 60px + 48px); }
}
```

- [ ] **Step 2: L'initialisation côté client**

`apps/web/components/suivi/SuiviClient.tsx` :

```tsx
"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { surPageApercu } from "@/lib/effets/apercu";
import { initialiser, pageAffichee } from "@/lib/suivi";
import type { ConfigSuivi } from "@/lib/suivi/types";
import { Bandeau } from "./Bandeau";

/** Initialise le module de suivi et envoie une page vue à chaque page affichée (navigation interne comprise). */
export function SuiviClient({ config }: { config: ConfigSuivi }) {
  const pathname = usePathname();
  useEffect(() => {
    if (surPageApercu()) return;
    initialiser(config);
    pageAffichee();
  }, [config, pathname]);
  return <Bandeau config={config} />;
}
```

- [ ] **Step 3: Le composant serveur**

`apps/web/components/suivi/Suivi.tsx` :

```tsx
import { getSite } from "@/lib/site-data";
import { SuiviClient } from "./SuiviClient";

/** Lit les intégrations actives (admin, rubrique Suivi marketing). Sans intégration : rien, ni bandeau ni balise. */
export async function Suivi() {
  const { parametres } = await getSite();
  if (Object.keys(parametres.suivi).length === 0) return null;
  return <SuiviClient config={parametres.suivi} />;
}
```

- [ ] **Step 4: Le bouton du pied de page**

`apps/web/components/suivi/GererCookies.tsx` :

```tsx
"use client";

import { demanderLeChoix } from "@/lib/suivi/consentement";

/** Rouvre le bandeau pour changer ou retirer son choix. */
export function GererCookies({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={`${className ?? ""} cursor-pointer border-0 bg-transparent p-0 text-left`}
      onClick={demanderLeChoix}
    >
      Gérer mes cookies
    </button>
  );
}
```

- [ ] **Step 5: Brancher dans le gabarit et le pied de page**

Dans `apps/web/app/layout.tsx` :

1. Ajouter l'import : `import { Suivi } from "@/components/suivi/Suivi";`
2. Remplacer :

```tsx
        {children}
        <Track name="visite" once />
```

par :

```tsx
        {/* Avant les pages : le module est initialisé avant les premiers événements (une file d'attente couvre le reste). */}
        <Suspense fallback={null}>
          <Suivi />
        </Suspense>
        {children}
        <Track name="visite" once />
```

Dans `apps/web/components/SiteFooter.tsx` :

1. Ajouter l'import : `import { GererCookies } from "./suivi/GererCookies";`
2. Après le bloc `{conditions ? (...) : null}` de la ligne de liens légaux, avant `<span className="body-s text-ink-muted">© {identite.nom}</span>`, ajouter :

```tsx
        {Object.keys(parametres.suivi).length ? <GererCookies className={link} /> : null}
```

- [ ] **Step 6: Vérifier**

Run: `pnpm --filter @cyrsoftlab/web lint && pnpm -r typecheck && pnpm tokens && pnpm --filter @cyrsoftlab/web build`
Expected: aucune erreur, build réussi. Si le build signale un accès dynamique non couvert (usePathname), s'assurer que `<Suivi />` reste dans le `<Suspense fallback={null}>`.

Si `shadow-float`, `bg-bg-raised` ou `border-line-strong` ne produisent pas de style (classe inconnue de Tailwind), les remplacer par des classes déjà utilisées dans `apps/web/components/assistant/` (le bandeau ne doit contenir aucune couleur ni rayon en dur).

- [ ] **Step 7: Commit**

```bash
git add apps/web/components/suivi apps/web/app/layout.tsx apps/web/components/SiteFooter.tsx
git commit -m "Site : bandeau de consentement et bouton Gérer mes cookies

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Texte de la page Confidentialité

**Files:**
- Modify: `apps/web/lib/content/textes.ts` (corps de la politique de confidentialité, vers les lignes 118 à 140)
- Modify: `apps/api/contenus/textes_par_defaut.json` (généré)

- [ ] **Step 1: Réécrire les deux paragraphes concernés**

Dans le corps de la politique de confidentialité de `apps/web/lib/content/textes.ts` :

1. Remplacer la ligne :

```
- Quand vous êtes connecté, un cookie de session et un cookie de protection des formulaires sont posés. Le site n’utilise aucun cookie publicitaire ni de mesure d’audience.
```

par :

```
- Quand vous êtes connecté, un cookie de session et un cookie de protection des formulaires sont posés.
- Avec votre accord seulement, le site charge des balises de mesure d’audience (Google Analytics) et de publicité (Meta, Google Ads, TikTok). Quand l’équipe en active une, un bandeau vous propose le choix à votre première visite, et le lien « Gérer mes cookies », en bas de page, permet de le modifier à tout moment. Ces balises posent leurs propres cookies et reçoivent votre adresse IP, la page consultée et les étapes de votre parcours : page vue, solution consultée, réservation commencée ou confirmée. Sans votre accord, elles ne sont pas chargées. Elles ne le sont jamais dans votre espace ni sur le lien de votre rendez-vous. Votre choix est gardé dans votre navigateur.
```

2. Remplacer la ligne :

```
Ces données servent à préparer et suivre vos rendez-vous, à vous répondre et à améliorer le site. Elles ne sont ni vendues ni utilisées pour de la publicité.
```

par :

```
Ces données servent à préparer et suivre vos rendez-vous, à vous répondre et à améliorer le site. Elles ne sont pas vendues. Les données de votre compte, de vos rendez-vous et de vos conversations ne sont pas transmises aux régies publicitaires : seules les balises que vous avez acceptées reçoivent les informations décrites plus haut.
```

3. Dans la liste « Prestataires », ajouter à la fin : `- Meta, Google (Analytics et Ads) et TikTok : mesure d’audience et publicité, seulement si vous les avez acceptées et si l’équipe les a activées.`
4. Dans « Ce que nous enregistrons », remplacer « Des statistiques de visite » par « Nos propres statistiques de visite », pour ne pas les confondre avec les balises.

Ces textes sont à relire par un juriste, comme le reste de la page (l'avertissement « Projet à faire valider par un juriste » est déjà affiché).

- [ ] **Step 2: Exporter les textes d'origine vers l'API**

Run: `pnpm --filter @cyrsoftlab/web contenus:export && pnpm --filter @cyrsoftlab/web contenus:verifier`
Expected: « N textes exportés » puis « Textes d'origine à jour. »

- [ ] **Step 3: Vérifier la limite de longueur**

Run: `cd apps/api && env -u VIRTUAL_ENV uv run pytest contenus -v`
Expected: tout passe. Si un test signale une longueur maximale dépassée pour `confidentialite.corps`, relever la limite dans `apps/api/contenus/textes.py` (la valeur est dans `META`/la table des longueurs) en la justifiant dans le message de commit.

- [ ] **Step 4: Commit**

```bash
git add apps/web/lib/content/textes.ts apps/api/contenus/textes_par_defaut.json
git commit -m "Textes : la page Confidentialité décrit les balises avec consentement

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 9: CSP de Caddy et contrôle en CI

**Files:**
- Modify: `infra/Caddyfile` (bloc final `handle { ... }`, ligne `header Content-Security-Policy` du site)
- Create: `apps/web/scripts/verifier-csp.ts`
- Modify: `apps/web/package.json`
- Modify: `.github/workflows/ci.yml`

- [ ] **Step 1: Le script de contrôle (échoue d'abord)**

`apps/web/scripts/verifier-csp.ts` :

```ts
/**
 * Contrôle que la CSP du site (infra/Caddyfile, bloc « Tout le reste ») autorise chaque domaine des balises
 * du module de suivi, dans script-src, connect-src et img-src.
 *   pnpm --filter @cyrsoftlab/web suivi:verifier-csp
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { DOMAINES } from "../lib/suivi/fournisseurs";

const caddyfile = readFileSync(path.join(import.meta.dirname, "../../../infra/Caddyfile"), "utf8");
const lignes = caddyfile.split("\n");
const debut = lignes.findIndex((l) => l.includes("# Tout le reste : le site Next.js."));
const csp = lignes.slice(debut).find((l) => l.includes("Content-Security-Policy")) ?? "";
if (debut < 0 || !csp) {
  console.error("CSP du site introuvable dans infra/Caddyfile (bloc « Tout le reste : le site Next.js. »).");
  process.exit(1);
}

const directive = (nom: string): string[] => {
  const m = csp.match(new RegExp(`${nom} ([^;"]+)`));
  return m ? m[1].trim().split(/\s+/) : [];
};

const manquants: string[] = [];
for (const [fournisseur, parType] of Object.entries(DOMAINES)) {
  for (const [type, nom] of [["script", "script-src"], ["connect", "connect-src"], ["img", "img-src"]] as const) {
    const autorises = directive(nom);
    for (const domaine of parType[type]) {
      if (!autorises.includes(domaine)) manquants.push(`${fournisseur} : ${domaine} absent de ${nom}`);
    }
  }
}
if (manquants.length) {
  console.error(`CSP du Caddyfile incomplète :\n- ${manquants.join("\n- ")}`);
  process.exit(1);
}
console.log("CSP du Caddyfile : tous les domaines des balises sont autorisés.");
```

Dans `apps/web/package.json`, ajouter dans `scripts`, après `"verifier:appels-internes"` (sans oublier la virgule) :

```json
    "suivi:verifier-csp": "tsx scripts/verifier-csp.ts"
```

Run: `pnpm --filter @cyrsoftlab/web suivi:verifier-csp`
Expected: échec, « CSP du Caddyfile incomplète » avec la liste des domaines absents.

- [ ] **Step 2: Compléter la CSP du site**

Dans `infra/Caddyfile`, dans le bloc final (celui qui suit `# Tout le reste : le site Next.js.`), remplacer la ligne `header Content-Security-Policy "..."` par la suivante, et la faire précéder du commentaire :

```
		# Balises de suivi (lot 8) : domaines de Meta, Google (Analytics et Ads) et TikTok, uniquement pour les
		# scripts, les requêtes et les pixels. Liste tenue dans apps/web/lib/suivi/fournisseurs.ts ;
		# `pnpm --filter @cyrsoftlab/web suivi:verifier-csp` vérifie qu'elles correspondent. Les balises ne se
		# chargent qu'avec le consentement du visiteur et si l'équipe les a activées dans l'admin.
		header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' https://connect.facebook.net https://www.googletagmanager.com https://analytics.tiktok.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://www.facebook.com https://*.google-analytics.com https://*.googletagmanager.com https://*.g.doubleclick.net https://www.google.com https://analytics.tiktok.com; font-src 'self' data:; connect-src 'self' https://www.facebook.com https://connect.facebook.net https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.g.doubleclick.net https://www.google.com https://analytics.tiktok.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests"
```

Ne toucher ni au bloc `/admin/` et `/api/`, ni au bloc de l'aperçu des effets, ni à `/media/*`.

Run: `pnpm --filter @cyrsoftlab/web suivi:verifier-csp`
Expected: « CSP du Caddyfile : tous les domaines des balises sont autorisés. »

- [ ] **Step 3: Valider la syntaxe du Caddyfile si Caddy est disponible**

Run: `command -v caddy && caddy validate --config infra/Caddyfile --adapter caddyfile || echo "caddy absent : validation faite par la CI (job images)"`
Expected: « Valid configuration » ou le message d'absence. Ne pas déployer ni recharger Caddy en production sans l'accord de Dev.

- [ ] **Step 4: Ajouter le contrôle à la CI**

Dans `.github/workflows/ci.yml`, job `web`, après l'étape `Textes d'origine exportés vers l'API` (`run: pnpm --filter @cyrsoftlab/web contenus:verifier`), ajouter :

```yaml
      - name: CSP de Caddy et domaines des balises de suivi
        run: pnpm --filter @cyrsoftlab/web suivi:verifier-csp
```

- [ ] **Step 5: Commit**

```bash
git add infra/Caddyfile apps/web/scripts/verifier-csp.ts apps/web/package.json .github/workflows/ci.yml
git commit -m "Infra : la CSP du site autorise les balises de suivi, contrôle en CI

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Tests Playwright du déclenchement des balises

**Files:**
- Modify: `apps/web/e2e/helpers.ts` (reprend `waitForMail` de `reservation.spec.ts`)
- Modify: `apps/web/e2e/reservation.spec.ts`
- Create: `apps/web/e2e/suivi.spec.ts`

Le test pilote la vraie fiche de l'admin (comme `administration.spec.ts`), intercepte les scripts des fournisseurs (aucune requête réelle ne part) et lit les files d'attente des balises (`fbq.queue`, `dataLayer`, `ttq`). Il demande `E2E_ADMIN_EMAIL` et `E2E_ADMIN_PASSWORD` (déjà fournis en CI) et Mailpit pour la réservation.

- [x] **Step 1: Partager `waitForMail`**

Dans `apps/web/e2e/helpers.ts`, ajouter à la fin du fichier (et `import type { Page } from "@playwright/test";` existe déjà en tête) :

```ts
const MAILPIT = process.env.MAILPIT_URL || "http://localhost:8025";

export interface MailSummary {
  ID: string;
  Subject: string;
  Attachments: number;
}

/** Attend un e-mail dans Mailpit (recherche sur le destinataire, puis sur l'objet). */
export async function waitForMail(
  page: Page,
  to: string,
  subject: RegExp,
): Promise<{ summary: MailSummary; text: string }> {
  for (let i = 0; i < 40; i++) {
    const res = await page.request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    const { messages } = (await res.json()) as { messages: MailSummary[] };
    const found = messages.find((m) => subject.test(m.Subject));
    if (found) {
      const full = (await (await page.request.get(`${MAILPIT}/api/v1/message/${found.ID}`)).json()) as { Text: string };
      return { summary: found, text: full.Text };
    }
    await page.waitForTimeout(500);
  }
  throw new Error(`Aucun e-mail « ${subject} » pour ${to}`);
}
```

Dans `apps/web/e2e/reservation.spec.ts` : supprimer la déclaration locale `interface MailSummary {...}` et la fonction `waitForMail` (lignes 17 à 35 environ), supprimer la constante `MAILPIT` si elle n'est plus utilisée ailleurs dans le fichier (`grep -n MAILPIT apps/web/e2e/reservation.spec.ts`), et changer l'import : `import { setTheme, waitForMail } from "./helpers";`.

Run: `pnpm --filter @cyrsoftlab/web lint && pnpm -r typecheck`
Expected: aucune erreur.

- [x] **Step 2: Écrire le test**

`apps/web/e2e/suivi.spec.ts` :

```ts
import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { waitForMail } from "./helpers";

/**
 * Suivi marketing : l'administrateur configure les balises dans l'admin, le site les charge avec l'accord du
 * visiteur et elles cessent de se déclencher une fois désactivées. Les scripts des fournisseurs sont remplacés
 * par un faux fichier vide : on lit les files d'attente des balises (fbq.queue, dataLayer, ttq).
 * Demande E2E_ADMIN_EMAIL et E2E_ADMIN_PASSWORD (comme administration.spec.ts) et, pour la conversion, Mailpit.
 * Le dernier scénario vide la fiche (et afterAll la vide si la série s'est arrêtée avant) : les autres tests
 * tournent sans balise.
 */
const API = process.env.API_INTERNAL_URL ?? "http://localhost:8000";
const EMAIL = process.env.E2E_ADMIN_EMAIL ?? "";
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";

const ID = {
  meta: "1234567890123456",
  ga4: "G-TESTE12345",
  ads: "AW-123456789",
  libelle: "AbC_dEf-123",
  tiktok: "C1A2B3C4D5E6F7G8H9",
};
const FOURNISSEURS = /connect\.facebook\.net|googletagmanager\.com|analytics\.tiktok\.com/;
const TOUT_ACTIF = {
  meta_actif: true,
  meta_pixel_id: ID.meta,
  ga4_actif: true,
  ga4_mesure_id: ID.ga4,
  ads_actif: true,
  ads_conversion_id: ID.ads,
  ads_libelle: ID.libelle,
  tiktok_actif: true,
  tiktok_pixel_id: ID.tiktok,
};
// Titre du bandeau quand Google Analytics est configuré (sinon « Cookies publicitaires »).
const BANDEAU = "Cookies et mesure d’audience";
const AUCUN_APPEL = { meta: null, google: null, tiktok: null, tiktokIds: null };

type Valeurs = Record<string, string | boolean>;

async function configurer(admin: Page, valeurs: Valeurs) {
  await admin.goto(`${API}/admin/contenus/suivimarketing/`);
  if (admin.url().includes("/login")) {
    await admin.locator('input[name="login"]').fill(EMAIL);
    await admin.locator('input[name="password"]').fill(PASSWORD);
    await admin.locator('input[name="password"]').press("Enter");
    await admin.waitForURL(/\/admin\/contenus\/suivimarketing\//);
  }
  // Interrupteurs d'Unfold : le dernier peut passer sous la barre d'enregistrement collante, un clic y
  // atterrirait. La case est cochée directement, comme le ferait le clic.
  for (const nom of ["meta_actif", "ga4_actif", "ads_actif", "tiktok_actif"]) {
    await admin
      .locator(`input[name="${nom}"]`)
      .evaluate((el, coche) => ((el as HTMLInputElement).checked = coche), valeurs[nom] === true);
  }
  for (const nom of ["meta_pixel_id", "ga4_mesure_id", "ads_conversion_id", "ads_libelle", "tiktok_pixel_id"]) {
    await admin.locator(`input[name="${nom}"]`).fill(String(valeurs[nom] ?? ""));
  }
  await admin.locator('input[name="_save"], button[name="_save"]').first().click();
  await expect(admin.getByText("Le site est mis à jour dans quelques secondes")).toBeVisible();
}

/**
 * Recharge la page jusqu'à ce que le site reflète la fiche (rafraîchissement par Celery, puis nouvelle lecture).
 * Le bouton « Gérer mes cookies » du pied de page est rendu par le serveur : son absence est fiable dès le
 * chargement, contrairement au bandeau qui n'apparaît qu'après l'hydratation.
 */
async function attendreSite(page: Page, actif: boolean) {
  await expect(async () => {
    await page.goto("/");
    const bouton = page.getByRole("button", { name: "Gérer mes cookies" });
    if (actif) {
      await expect(bouton).toBeVisible({ timeout: 1_000 });
      await expect(page.getByRole("region", { name: BANDEAU })).toBeVisible({ timeout: 2_000 });
    } else {
      await expect(bouton).toHaveCount(0, { timeout: 1_000 });
    }
  }).toPass({ timeout: 40_000 });
}

/** Faux scripts des fournisseurs, statistiques internes simulées et, au besoin, choix déjà enregistré. */
async function preparer(page: Page, choix?: { mesure: boolean; publicite: boolean }) {
  const requetes: string[] = [];
  page.on("request", (r) => {
    if (FOURNISSEURS.test(r.url())) requetes.push(r.url());
  });
  await page.route(FOURNISSEURS, (route) => route.fulfill({ contentType: "application/javascript", body: "/* faux */" }));
  await page.route("**/api/statistiques/evenements", (route) => route.fulfill({ status: 204 }));
  if (choix) {
    // Seulement si aucun choix n'est enregistré : un choix fait pendant le test doit survivre au rechargement.
    await page.addInitScript((c) => {
      if (!localStorage.getItem("cs-consent")) {
        localStorage.setItem("cs-consent", JSON.stringify({ version: 1, ...c, date: "2026-12-16T00:00:00.000Z" }));
      }
    }, choix);
  }
  return requetes;
}

/** File d'attente de chaque balise, sous forme de tableaux simples. */
const appels = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as {
      fbq?: { queue: ArrayLike<unknown>[] };
      dataLayer?: ArrayLike<unknown>[];
      ttq?: ArrayLike<unknown>[] & { _i?: Record<string, unknown> };
    };
    const liste = (l?: ArrayLike<unknown>[]) => (l ? Array.from(l, (a) => Array.from(a)) : null);
    return {
      meta: liste(w.fbq?.queue),
      google: liste(w.dataLayer),
      tiktok: liste(w.ttq),
      tiktokIds: w.ttq?._i ? Object.keys(w.ttq._i) : null,
    };
  });

/** Les deux boîtes englobantes se recouvrent-elles ? */
async function serecouvrent(a: Locator, b: Locator): Promise<boolean> {
  const [x, y] = [await a.boundingBox(), await b.boundingBox()];
  if (!x || !y) throw new Error("Élément sans boîte englobante");
  return !(x.x + x.width <= y.x || y.x + y.width <= x.x || x.y + x.height <= y.y || y.y + y.height <= x.y);
}

test.describe("Suivi marketing", () => {
  // Une seule fiche partagée : un navigateur, les scénarios l'un après l'autre.
  test.describe.configure({ mode: "serial" });
  test.skip(({ browserName, isMobile }) => browserName !== "chromium" || isMobile, "Chrome ordinateur seulement");
  test.skip(!EMAIL || !PASSWORD, "E2E_ADMIN_EMAIL et E2E_ADMIN_PASSWORD absents");

  let ficheVide = true;

  // Série interrompue par un échec : la fiche est vidée pour ne pas laisser les balises aux autres tests.
  test.afterAll(async ({ browser }) => {
    if (ficheVide) return;
    const admin = await browser.newPage();
    await configurer(admin, {});
    await admin.close();
  });

  test("l'administrateur enregistre les quatre intégrations", async ({ page, context }) => {
    test.setTimeout(90_000);
    const site = await context.newPage();
    ficheVide = false;
    await configurer(page, TOUT_ACTIF);
    await attendreSite(site, true);
  });

  test("sur mobile, le bandeau ne cache ni l'assistant ni la barre « Réserver »", async ({ page }) => {
    await preparer(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const bandeau = page.locator("section[aria-labelledby=cs-consent-titre]");
    const assistant = page.locator(".cs-assist-launch");
    const barre = page.locator(".cs-mobilebar");
    await expect(bandeau).toBeVisible();
    await expect(assistant).toBeVisible();
    expect(await serecouvrent(bandeau, assistant)).toBe(false);

    // La barre n'apparaît qu'hors de l'ouverture, de l'établi et de la conclusion.
    await expect(async () => {
      await page.locator("#methode").scrollIntoViewIfNeeded();
      await page.evaluate(() => document.getElementById("methode")?.scrollIntoView({ block: "center" }));
      await expect(barre).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(bandeau).toBeVisible();
    await expect(assistant).toBeVisible();
    expect(await serecouvrent(bandeau, barre)).toBe(false);
    expect(await serecouvrent(bandeau, assistant)).toBe(false);

    await page.goto("/solutions/restauration");
    await expect(bandeau).toBeVisible();
    expect(await serecouvrent(bandeau, assistant)).toBe(false);
  });

  test("sans choix, rien ne se charge ; Refuser garde tout éteint", async ({ page }) => {
    const requetes = await preparer(page);
    await page.goto("/");
    await expect(page.getByRole("region", { name: BANDEAU })).toBeVisible();
    await page.waitForTimeout(1_000);
    expect(requetes).toEqual([]);
    expect(await appels(page)).toEqual(AUCUN_APPEL);

    await page.getByRole("button", { name: "Tout refuser" }).click();
    await expect(page.getByRole("region", { name: BANDEAU })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("button", { name: "Gérer mes cookies" })).toBeVisible();
    await page.waitForTimeout(1_000);
    await expect(page.getByRole("region", { name: BANDEAU })).toHaveCount(0);
    expect(requetes).toEqual([]);
    expect(await appels(page)).toEqual(AUCUN_APPEL);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cs-consent") ?? "{}"))).toMatchObject({
      version: 1,
      mesure: false,
      publicite: false,
    });
  });

  test("Tout accepter : chaque balise se charge avec son identifiant et reçoit la page vue", async ({ page }) => {
    const requetes = await preparer(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Tout accepter" }).click();
    await expect(page.getByRole("region", { name: BANDEAU })).toHaveCount(0);
    // GA4 et Google Ads partagent un seul gtag.js : trois scripts pour quatre balises.
    await expect.poll(() => requetes.length).toBe(3);
    expect(requetes.some((u) => u.includes("connect.facebook.net/en_US/fbevents.js"))).toBe(true);
    expect(requetes.some((u) => u.includes(`googletagmanager.com/gtag/js?id=${ID.ga4}`))).toBe(true);
    expect(requetes.some((u) => u.includes(`analytics.tiktok.com/i18n/pixel/events.js?sdkid=${ID.tiktok}`))).toBe(true);

    const a = await appels(page);
    expect(a.meta).toEqual([
      ["init", ID.meta],
      ["track", "PageView"],
    ]);
    // Pas de PageView automatique de fbevents.js aux navigations internes : le module les envoie lui-même.
    const sansPushState = await page.evaluate(
      () => (window as unknown as { fbq: { disablePushState?: boolean } }).fbq.disablePushState,
    );
    expect(sansPushState).toBe(true);
    expect(a.google).toEqual([
      ["js", expect.anything()],
      ["config", ID.ga4, { send_page_view: false }],
      [
        "event",
        "page_view",
        { send_to: ID.ga4, page_title: expect.any(String), page_location: "http://localhost:3200/" },
      ],
      ["config", ID.ads, { send_page_view: false }],
    ]);
    expect(a.tiktokIds).toEqual([ID.tiktok]);
    expect(a.tiktok).toEqual([["page"]]);
    expect(JSON.stringify(a)).not.toContain("conversion");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cs-consent") ?? "{}"))).toMatchObject({
      version: 1,
      mesure: true,
      publicite: true,
    });
  });

  test("un événement émis avant le choix n'est pas rejoué à l'acceptation", async ({ page }) => {
    const requetes = await preparer(page);
    await page.goto("/solutions/restauration?utm_source=e2e");
    await expect(page.getByRole("region", { name: BANDEAU })).toBeVisible();
    await page.getByRole("button", { name: "Tout accepter" }).click();
    await expect.poll(() => requetes.length).toBe(3);
    const a = await appels(page);
    // Seule la page vue de la page affichée part ; la solution consultée avant le choix est abandonnée.
    expect(a.meta).toEqual([
      ["init", ID.meta],
      ["track", "PageView"],
    ]);
    expect(a.tiktok).toEqual([["page"]]);
    expect(a.google?.filter((x) => x[0] === "event")).toEqual([
      [
        "event",
        "page_view",
        {
          send_to: ID.ga4,
          page_title: expect.any(String),
          page_location: "http://localhost:3200/solutions/restauration?utm_source=e2e",
        },
      ],
    ]);
  });

  test("Personnaliser : la mesure d'audience seule ne charge que Google Analytics", async ({ page }) => {
    const requetes = await preparer(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await page.getByRole("checkbox", { name: /^Mesure d’audience/ }).check();
    await page.getByRole("button", { name: "Enregistrer mon choix" }).click();
    await expect.poll(() => requetes.length).toBe(1);
    expect(requetes[0]).toContain(`gtag/js?id=${ID.ga4}`);
    await page.waitForTimeout(500);
    expect(requetes).toHaveLength(1);
    const a = await appels(page);
    expect(a.meta).toBeNull();
    expect(a.tiktok).toBeNull();
    // Google Ads est configuré mais relève de la publicité, non acceptée : seule la configuration GA4 est présente.
    expect(a.google?.map((x) => x.slice(0, 2))).toEqual([
      ["js", expect.anything()],
      ["config", ID.ga4],
      ["event", "page_view"],
    ]);
  });

  test("Personnaliser : la publicité seule charge Meta, Google Ads et TikTok", async ({ page }) => {
    const requetes = await preparer(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await page.getByRole("checkbox", { name: /^Publicité/ }).check();
    await page.getByRole("button", { name: "Enregistrer mon choix" }).click();
    await expect.poll(() => requetes.length).toBe(3);
    // Le script gtag.js est alors chargé au nom de Google Ads.
    expect(requetes.some((u) => u.includes(`googletagmanager.com/gtag/js?id=${ID.ads}`))).toBe(true);
    const a = await appels(page);
    expect(a.meta).toEqual([
      ["init", ID.meta],
      ["track", "PageView"],
    ]);
    expect(a.google).toEqual([
      ["js", expect.anything()],
      ["config", ID.ads, { send_page_view: false }],
    ]);
    expect(a.tiktok).toEqual([["page"]]);
  });

  test("la solution consultée part vers Meta, Google et TikTok", async ({ page }) => {
    await preparer(page, { mesure: true, publicite: true });
    await page.goto("/solutions/restauration");
    await expect.poll(async () => (await appels(page)).meta?.length).toBe(3);
    const a = await appels(page);
    expect(a.meta).toContainEqual(["track", "ViewContent", { content_name: "restauration" }]);
    expect(a.google).toContainEqual([
      "event",
      "view_item",
      { send_to: ID.ga4, items: [{ item_id: "restauration", item_name: "restauration" }] },
    ]);
    expect(a.tiktok).toContainEqual(["track", "ViewContent", { content_name: "restauration" }]);
    expect(JSON.stringify(a.google)).not.toContain("conversion");
  });

  test("retirer son accord arrête les balises après rechargement", async ({ page }) => {
    const requetes = await preparer(page, { mesure: true, publicite: true });
    await page.goto("/");
    await expect.poll(() => requetes.length).toBe(3);
    await page.getByRole("button", { name: "Gérer mes cookies" }).click();
    await expect(page.getByRole("region", { name: BANDEAU })).toBeFocused();
    await page.getByRole("button", { name: "Tout refuser" }).click();
    // Balises chargées dont l'accord est retiré : la page se recharge pour retirer leurs scripts.
    await page.waitForLoadState("load");
    await expect.poll(async () => (await appels(page)).meta).toBeNull();
    expect(await appels(page)).toEqual(AUCUN_APPEL);
    requetes.length = 0;
    await page.reload();
    await page.waitForTimeout(1_000);
    expect(requetes).toEqual([]);
  });

  test("les pages privées n'envoient rien", async ({ page }) => {
    const requetes = await preparer(page, { mesure: true, publicite: true });
    await page.goto("/mon-espace");
    await page.waitForTimeout(1_000);
    expect(requetes).toEqual([]);
    expect(await appels(page)).toEqual(AUCUN_APPEL);
  });

  test("le bandeau n'a pas de violation d'accessibilité, fermé ou ouvert", async ({ page }) => {
    await preparer(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("region", { name: BANDEAU })).toBeVisible();
    const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
    const zone = "section[aria-labelledby=cs-consent-titre]";
    expect((await new AxeBuilder({ page }).include(zone).withTags(tags).analyze()).violations).toEqual([]);
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await expect(page.getByRole("checkbox", { name: /^Mesure d’audience/ })).toBeVisible();
    expect((await new AxeBuilder({ page }).include(zone).withTags(tags).analyze()).violations).toEqual([]);
    // Page entière avec le bandeau ouvert.
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  });

  test("la réservation confirmée déclenche la conversion", async ({ page }, info) => {
    test.setTimeout(120_000);
    await preparer(page, { mesure: true, publicite: true });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const email = `e2e-suivi-${Date.now()}@exemple.tg`;

    await page.goto("/reserver");
    await page.getByLabel("Votre adresse e-mail").fill(email);
    await page.getByRole("button", { name: "Recevoir mon code" }).click();
    const { text } = await waitForMail(page, email, /code de connexion/);
    await page.getByLabel("Chiffre 1 sur 6").fill(text.match(/CyrSoftLab : (\d{6})/)?.[1] ?? "");

    await expect(page.getByRole("heading", { name: "Parlez-nous de votre projet" })).toBeVisible();
    // Début de réservation : déjà parti à la demande du code.
    const debut = await appels(page);
    expect(debut.meta).toContainEqual(["track", "InitiateCheckout"]);
    expect(debut.google).toContainEqual(["event", "begin_checkout", { send_to: ID.ga4 }]);
    expect(debut.tiktok).toContainEqual(["track", "InitiateCheckout"]);
    await page.getByLabel("Votre nom").fill("Visiteur [DÉMO]");
    await page.getByLabel("Votre projet en quelques mots").fill("[DÉMO] Test du suivi.");
    await page.getByRole("button", { name: "Continuer" }).click();
    await page.getByRole("button", { name: /Visioconférence/ }).click();
    await page.getByRole("button", { name: "Choisir un créneau" }).click();

    // Jour et créneau choisis loin de ceux de reservation.spec.ts (premiers jours, premiers créneaux).
    const jours = page.getByRole("group", { name: "Jour" }).getByRole("button");
    await expect(jours.first()).toBeVisible();
    await jours.nth(Math.min(4 + info.parallelIndex, (await jours.count()) - 1)).click();
    await page.getByRole("group", { name: "Créneaux disponibles" }).getByRole("button").last().click();
    await page.getByRole("button", { name: "Confirmer la réservation" }).click();
    await expect(page.getByRole("heading", { name: "C’est réservé." })).toBeVisible();

    const a = await appels(page);
    expect(a.meta).toContainEqual(["track", "Schedule"]);
    expect(a.google).toContainEqual(["event", "generate_lead", { send_to: ID.ga4 }]);
    expect(a.google).toContainEqual(["event", "conversion", { send_to: `${ID.ads}/${ID.libelle}` }]);
    expect(a.tiktok).toContainEqual(["track", "SubmitForm"]);
    // La réservation n'est envoyée qu'une fois à chaque balise.
    expect(a.meta?.filter((x) => x[1] === "Schedule")).toHaveLength(1);
    expect(a.google?.filter((x) => x[1] === "conversion")).toHaveLength(1);
    expect(a.google?.filter((x) => x[1] === "generate_lead")).toHaveLength(1);
    expect(a.tiktok?.filter((x) => x[1] === "SubmitForm")).toHaveLength(1);
  });

  test("une intégration désactivée cesse de se déclencher, les autres continuent", async ({ page, context }) => {
    test.setTimeout(90_000);
    const site = await context.newPage();
    const requetes = await preparer(site, { mesure: true, publicite: true });
    await configurer(page, { ...TOUT_ACTIF, meta_actif: false });
    // Le bandeau reste affiché (d'autres intégrations sont actives) : on attend que Meta disparaisse du site.
    await expect(async () => {
      await site.goto("/solutions/restauration");
      await expect.poll(async () => (await appels(site)).tiktok?.length, { timeout: 3_000 }).toBeGreaterThan(0);
      expect((await appels(site)).meta).toBeNull();
    }).toPass({ timeout: 40_000 });

    requetes.length = 0;
    await site.goto("/solutions/restauration");
    await expect.poll(async () => (await appels(site)).tiktok?.length).toBe(2);
    const a = await appels(site);
    expect(a.meta).toBeNull();
    expect(a.google).toContainEqual(["config", ID.ga4, { send_page_view: false }]);
    expect(a.google).toContainEqual(["config", ID.ads, { send_page_view: false }]);
    expect(a.google).toContainEqual([
      "event",
      "view_item",
      { send_to: ID.ga4, items: [{ item_id: "restauration", item_name: "restauration" }] },
    ]);
    expect(a.tiktokIds).toEqual([ID.tiktok]);
    expect(a.tiktok).toContainEqual(["track", "ViewContent", { content_name: "restauration" }]);
    expect(requetes).toHaveLength(2);
    expect(requetes.some((u) => u.includes("connect.facebook.net"))).toBe(false);
  });

  test("tout désactiver supprime bandeau, bouton et balises", async ({ page, context }) => {
    test.setTimeout(90_000);
    const site = await context.newPage();
    await configurer(page, {});
    ficheVide = true;
    await attendreSite(site, false);
    // Aucun choix enregistré sur cette page : sans intégration, le bandeau ne vient pas après l'hydratation.
    await site.waitForTimeout(1_000);
    await expect(site.locator("section[aria-labelledby=cs-consent-titre]")).toHaveCount(0);
    const requetes = await preparer(site, { mesure: true, publicite: true });
    await site.goto("/");
    await site.waitForTimeout(1_000);
    expect(requetes).toEqual([]);
    expect(await appels(site)).toEqual(AUCUN_APPEL);
  });
});
```

Écarts avec la première version du plan, constatés à l'exécution : les interrupteurs d'Unfold sont cochés par `evaluate` (le dernier passe sous la barre d'enregistrement collante, un clic forcé y atterrit) ; les cases du bandeau sont cherchées par rôle (`getByLabel` trouve aussi la région, nommée par le même texte) ; l'absence du site se vérifie sur le bouton « Gérer mes cookies », rendu par le serveur (le bandeau n'apparaît qu'après l'hydratation) ; les attentes suivent le code réel (`send_to` sur chaque événement GA4, page_view avec page_title et page_location, `config` avec `send_page_view: false`, un seul gtag.js pour GA4 et Ads, `fbq.disablePushState`). Scénarios ajoutés : bandeau sur mobile (390×844) sans recouvrement du bouton de l'assistant ni de la barre « Réserver », événement antérieur au choix non rejoué, publicité seule, et `afterAll` qui vide la fiche si la série s'arrête. Le test axe a révélé un vrai défaut, corrigé à part : le lien « Politique de confidentialité » du bandeau n'était pas souligné (link-in-text-block).

- [x] **Step 3: Lancer le test en local (API, Celery, Mailpit et compte admin sans 2FA requis)**

Prérequis : une API à jour des migrations, son worker Celery (avec `WEB_INTERNAL_URL` et `REVALIDATION_SECRET`, comme le job `e2e` de `.github/workflows/ci.yml`), Mailpit et un compte administrateur sans 2FA créé comme dans ce job. Le site est construit et lancé avec `API_INTERNAL_URL` pointant vers cette API et le même `REVALIDATION_SECRET`, puis :

```bash
pnpm tokens && pnpm --filter @cyrsoftlab/web build
E2E_ADMIN_EMAIL=<email> E2E_ADMIN_PASSWORD=<mot de passe> API_INTERNAL_URL=<adresse de l'API> pnpm --filter @cyrsoftlab/web exec playwright test --project=suivi --no-deps
```

`suivi.spec.ts` ne tourne que dans le projet « suivi » de `playwright.config.ts` (Chrome ordinateur), qui dépend des six autres : sans `--no-deps`, Playwright les lance d'abord. Expected: 17 tests passent. En cas d'échec d'un scénario, lire la trace (`playwright-report/`) avant de modifier le test : un échec de lecture des files (`fbq.queue`, `dataLayer`, `ttq`) indique un écart avec le contrat des balises à corriger dans `fournisseurs.ts`, pas dans le test.

- [x] **Step 4: Vérifier que les autres tests passent avec le bandeau actif**

La fiche est unique et lue par toutes les pages : `playwright.config.ts` exclut `suivi.spec.ts` des six projets (`testIgnore`) et le lance dans un projet « suivi » qui dépend d'eux (`dependencies`), donc après eux, une fois tous les autres fichiers terminés. Le dernier scénario vide la fiche ; si la série s'arrête avant, `afterAll` la vide.

Run: `pnpm --filter @cyrsoftlab/web test:e2e --project=ordinateur` (puis `--project=suivi --no-deps`). En CI, `test:e2e` lance tous les projets, « suivi » en dernier.
Expected: tous les tests passent.

- [x] **Step 5: Commit**

```bash
git add apps/web/e2e
git commit -m "Tests : déclenchement des balises, consentement et désactivation (Playwright)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Journal, spécification, vérification finale et branche

**Files:**
- Modify: `docs/journal.md`
- Modify: `docs/lot-8-suivi-marketing.md`

Rédiger le journal avec le skill `redaction-naturelle` : faits vérifiés, limites dites franchement, pas de formule creuse.

- [ ] **Step 1: Lancer toutes les vérifications**

Run, dans cet ordre :

```bash
make lint
make test
pnpm --filter @cyrsoftlab/web contenus:verifier
pnpm --filter @cyrsoftlab/web suivi:verifier-csp
pnpm --filter @cyrsoftlab/web lint
pnpm -r typecheck
pnpm tokens && pnpm --filter @cyrsoftlab/web build
```

Expected: tout passe. Noter les nombres de tests pour le journal.

- [ ] **Step 2: Mettre à jour la spécification**

Dans `docs/lot-8-suivi-marketing.md` :

1. Cocher dans « Critères de validation » chaque case réellement vérifiée à l'étape 1 et par le test Playwright, en nommant le test ou la commande. Laisser décochées « Essai en production avec les outils des fournisseurs » et les cases dont la vérification n'a pas eu lieu.

- [ ] **Step 3: Écrire l'entrée du journal**

Ajouter à la fin de `docs/journal.md` une entrée « 16 décembre 2026 : suivi marketing administrable (lot 8) » qui contient : ce qui est fait (fiche, bandeau, quatre balises, CSP, texte de confidentialité, tests), comment lancer (commandes de l'étape 1 et du test Playwright avec ses variables), ce qui est vérifié (résultats réels des commandes, sans les arrondir) et ce qui reste : déploiement avec rechargement de Caddy (accord de Dev requis), saisie des identifiants réels par l'administrateur, essai en production avec Meta Pixel Helper, GA4 DebugView et TikTok Pixel Helper, relevé des violations de CSP, relecture juridique du texte de confidentialité, comparaison du stub TikTok avec l'extrait actuel du fournisseur.

- [ ] **Step 4: Commit et envoi de la branche**

```bash
git add docs/journal.md docs/lot-8-suivi-marketing.md
git commit -m "Docs : journal et critères de validation du lot 8

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
git push -u origin lot-8/suivi-marketing
```

Ne pas fusionner dans `main` : la fusion attend la validation de Dev. Ne pas déployer.

---

## Corrections après la revue finale

Le code final diffère des blocs des tâches ci-dessus sur les points suivants (les blocs n'ont pas été réécrits) :

- Tâche 4 : `fusion()` de `apps/web/lib/site-data.ts` passe `recu.suivi` par `valider()`. Le bandeau, `Suivi.tsx` et le bouton « Gérer mes cookies » du pied de page lisent donc une configuration déjà validée ; `Bandeau.tsx` n'appelle plus `valider()` et ne s'affiche pas sans catégorie à proposer.
- Tâche 5, `consentement.ts` : la valeur `cs-consent` porte `offre` (catégories proposées au moment du choix) ; `enregistrer(mesure, publicite, offre)` ; `incomplet(choix, proposees)` dit si une catégorie proposée aujourd'hui ne l'était pas. Une valeur sans `offre` est lue avec `offre` à `false` partout, donc redemandée. `VERSION` reste à 1.
- Tâche 5, `index.ts` : `pageAffichee()` sur une page muette recharge la page si des balises sont chargées (`charges.size > 0`), sinon vide la file d'attente.
- Tâche 5, `fournisseurs.ts` et tâche 9, `Caddyfile` : `https://www.googleadservices.com` ajouté à Google Ads (script, connect, img) et à la CSP du bloc du site.
- Tâche 7, `Bandeau.tsx` : visible aussi quand le choix enregistré est incomplet ; « Personnaliser » coche les réponses déjà données.
- Tâche 8 : texte de la page Confidentialité réécrit (ce que le site envoie aux balises, ce qu'elles recueillent d'elles-mêmes, pages sans balise, promesse limitée à ce que nous transmettons) ; l'aide de l'admin (`suivi_intro.html`) recommande de désactiver la correspondance avancée automatique (Meta, TikTok) et la mesure améliorée liée à l'historique et aux formulaires (GA4).
- Tâche 10 : projet Playwright « suivi » isolé (voir Step 3 et 4) ; scénarios ajoutés : bandeau redemandé après l'ajout d'une catégorie, choix sans `offre` redemandé, page vue à la navigation interne, lien d'un rendez-vous muet, lien « votre espace » après la réservation (rechargement sans balise). 17 tests.

## Auto-relecture du plan contre la spécification

| Exigence de la spécification | Tâche |
| --- | --- |
| Fiche unique, champs par intégration, aides, interrupteurs séparés | 1, 3 |
| Formats d'identifiants stricts (sécurité des scripts) | 1, 4 |
| Admin refuse une intégration active incomplète ; API n'expose que l'actif et complet | 1, 2 |
| Réservé à l'administrateur, rafraîchissement du site | 2, 3 |
| Bandeau (Accepter, Refuser, Personnaliser), deux catégories, version et date UTC, bouton pied de page | 5, 7 |
| Bandeau seulement si une intégration est active | 7 (`Suivi.tsx`), 10 |
| Aucun chargement sans accord, retrait de l'accord | 5, 10 |
| Page vue à chaque page (navigation interne comprise), pas de script en ligne | 5, 7 |
| Correspondance des événements, `reservation` émis à la confirmation | 5, 6, 10 |
| Pages privées muettes | 4, 5, 10 |
| CSP de Caddy et contrôle en CI | 9 |
| Texte de la page Confidentialité | 8 |
| Tests pytest, Playwright, axe du bandeau | 1 à 3, 10 |
| Journal et critères de validation | 11 |
