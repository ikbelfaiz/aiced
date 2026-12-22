"""Run inside the caller's authorized, version-checked write transaction."""
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from uuid import UUID
from types import SimpleNamespace
from .followups import change_task, close_linked
from core.create_retry import create_id, previous_create
from zoneinfo import ZoneInfo
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import ValidationError

TUNIS = ZoneInfo("Africa/Tunis")


@dataclass(frozen=True)
class VerifiedCompletion:
    """Internal C2 handoff only. Never construct this from a public request."""
    party_id: UUID
    opportunity_id: UUID
    reference: str
    effective_at: datetime
    actual_amount: Decimal | None


def apply_verified_completion(item, evidence: VerifiedCompletion, actor):
    """Prepare a locked row for the future reconciliation writer. No public binding.

    The trusted producer must verify provenance and authorize the operation before
    entering this function. Persistence and audit belong in its transaction.
    """
    if (item._state.adding or evidence.party_id != item.party_id or evidence.opportunity_id != item.pk
            or not evidence.reference.strip() or len(evidence.reference) > 160):
        raise ValidationError("La preuve ne correspond pas à cette opportunité.")
    now = timezone.now()
    if timezone.is_naive(evidence.effective_at) or evidence.effective_at > now:
        raise ValidationError("Date de réalisation invalide.")
    closed = evidence.effective_at.astimezone(TUNIS).date()
    if item.created_on and closed < item.created_on:
        raise ValidationError("Réalisation antérieure à la création.")
    amount = serializers.DecimalField(max_digits=18, decimal_places=3, min_value=0, allow_null=True
                                      ).run_validation(evidence.actual_amount)
    if item.status == "won" and (item.completion_reference, item.closed_on, item.actual_amount) == (
        evidence.reference, closed, amount
    ):
        # A calendar day alone cannot identify the original completion instant.
        recorded = next((entry.get("effective_at") for entry in reversed(item.transitions or [])
                         if entry.get("stage") == "won"), None)
        try:
            original = datetime.fromisoformat(recorded)
        except (TypeError, ValueError):
            original = None
        if original is None or original != evidence.effective_at:
            raise ValidationError("Date de réalisation contradictoire ou non vérifiable.")
        return False
    if item.status != "open" or item.completion_reference:
        raise ValidationError("Résultat incompatible avec la preuve. Vérification requise.")
    item.completion_reference = evidence.reference
    item.actual_amount, item.closed_on = amount, closed
    item.transitions = [*(item.transitions or []), {
        "from": item.stage, "stage": "won", "at": now.isoformat(),
        "effective_at": evidence.effective_at.isoformat(), "actor": actor.username, "reason": None,
    }]
    item.status = item.stage = "won"
    close_linked(item, actor, "opportunity", "Opportunité concrétisée")
    item.version += 1
    return True


def previous_opportunity(item, token):
    """Call after normalizing the create payload, inside the party lock."""
    item.pk = create_id("opportunity", item.author_id, item.party_id, token)
    rows = type(item).objects.filter(party_id=item.party_id, author_id=item.author_id)
    fields = ("title", "notes", "amount", "currency", "due_date", "stage", "status",
              "opportunity_type", "next_action", "loss_reason")
    return previous_create(rows, item.pk, {field:getattr(item, field) for field in fields})


def apply_change(item, values, actor):
    creating = item._state.adding
    command = values.pop("followup", None)
    if command:
        if creating or values:
            raise ValidationError("Modifiez la relance séparément sur une opportunité existante.")
        owner = SimpleNamespace(pk=item.owner_id, username=item.owner_name) if item.owner_id and item.owner_name else None
        change_task(item, actor, command, link="opportunity", owner=owner, closed=item.status != "open")
        return
    now = timezone.now()
    today = now.astimezone(TUNIS).date()
    previous = item.stage or (item.status if item.status != "open" else None)
    stage = values.pop("stage", None)
    status = values.pop("status", None)
    if stage is None:
        stage = previous
        # Existing clients still send the three broad outcomes.
        if status and status != item.status:
            stage = "identified" if status == "open" else status
    if creating and not stage:
        stage = "identified"
    outcome = stage if stage in ("won", "lost") else "open"
    if status and status != outcome:
        raise ValidationError("Étape et état commercial incompatibles.")
    changed = creating or stage != previous
    if changed and (outcome == "won" or item.status == "won"):
        raise ValidationError("La concrétisation exige une preuve vérifiée pour cette opportunité.")
    reason = values.pop("loss_reason", None)
    if reason and outcome != "lost":
        raise ValidationError("Le motif de perte concerne uniquement une opportunité perdue.")
    if reason is None and not changed:
        reason = item.loss_reason
    if outcome == "lost" and (changed or item.loss_reason) and not reason:
        raise ValidationError("Précisez le motif de perte.")
    if creating:
        item.created_on = today
    if values.pop("assign_to_me", False) or creating:
        item.owner_id, item.owner_name = actor.pk, actor.username
    for field, value in values.items():
        setattr(item, field, value)
    if changed:
        item.closed_on = today if outcome == "lost" else None
        if outcome == "lost":
            close_linked(item, actor, "opportunity", "Opportunité perdue", cancelled=True)
    item.loss_reason = reason or None
    item.stage, item.status = stage, outcome
    if changed:
        item.transitions = [*(item.transitions or []), {
            "from": previous, "stage": stage, "at": now.isoformat(),
            "actor": actor.username, "reason": item.loss_reason,
        }]
