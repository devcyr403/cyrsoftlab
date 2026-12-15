"""Client du modèle simulé : chaque test fournit les réponses, aucun appel réseau."""

from types import SimpleNamespace

import pytest

from assistant import llm


def _block(**data):
    return SimpleNamespace(**data, to_dict=lambda: dict(data))


def texte(text: str):
    return _block(type="text", text=text)


def outil(name: str, data: dict, id_: str = "toolu_1"):
    return _block(type="tool_use", id=id_, name=name, input=data)


def reponse(*blocks, stop="end_turn", entree=1000, sortie=200):
    return SimpleNamespace(
        stop_reason=stop,
        content=list(blocks),
        model="claude-opus-5-5",
        usage=SimpleNamespace(
            input_tokens=entree,
            output_tokens=sortie,
            cache_read_input_tokens=0,
            cache_creation_input_tokens=0,
        ),
    )


class FauxClient:
    def __init__(self):
        self.reponses = []
        self.appels = []
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self._create))

    def _create(self, **kwargs):
        # Copie de l'historique au moment de l'appel : la liste est ensuite complétée par la boucle.
        kwargs["messages"] = [dict(m) for m in kwargs["messages"]]
        self.appels.append(kwargs)
        suivante = self.reponses.pop(0)
        if isinstance(suivante, Exception):
            raise suivante
        return suivante


@pytest.fixture
def modele(settings, monkeypatch):
    settings.LLM_API_KEY = "cle-de-test"
    faux = FauxClient()
    monkeypatch.setattr(llm, "client", lambda: faux)
    return faux
