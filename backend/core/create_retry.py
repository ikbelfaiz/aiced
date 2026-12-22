"""Optional POST retry tokens. Caller must reauthorize and lock the parent first."""
from uuid import UUID, uuid5
from rest_framework.exceptions import APIException


class RetryConflict(APIException):
    status_code = 409
    default_detail = "Cette création a déjà été enregistrée avec des données différentes. Vérifiez la fiche."


def create_id(kind, actor, scope, token):
    # The random operation token is unrelated to any external business identifier.
    return uuid5(UUID("f1d9c690-9e43-4b02-8af1-e43940518a26"), f"{kind}/{actor}/{scope}/{token}")


def previous_create(rows, key, fields):
    saved = rows.filter(pk=key).first()
    if saved and (saved.version != 1 or any(getattr(saved, k) != v for k, v in fields.items())):
        raise RetryConflict()
    return saved
