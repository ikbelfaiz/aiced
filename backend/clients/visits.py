"""Commercial reports are stored only on scoped, completed interactions."""
from django.utils import timezone
from rest_framework import serializers
from core.serializers import StrictSerializer


# The whole JSON request, including the report and escaping, is capped at 64 KiB.
MAX_ATTACHMENT_BYTES = 40_000


class TextAttachment(StrictSerializer):
    name = serializers.RegexField(r"^[\w .-]+\.txt\Z", max_length=120)
    text = serializers.CharField(max_length=MAX_ATTACHMENT_BYTES, trim_whitespace=False)

    def validate_text(self, text):
        if len(text.encode("utf-8")) > MAX_ATTACHMENT_BYTES or any(ord(c) < 32 and c not in "\n\r\t" for c in text):
            raise serializers.ValidationError("Annexe texte invalide ou supérieure à 40 Ko.")
        return text


class VisitInput(StrictSerializer):
    place = serializers.CharField(max_length=160)
    objective = serializers.CharField(max_length=160)
    needs = serializers.CharField(max_length=1000, allow_blank=True)
    products = serializers.CharField(max_length=1000, allow_blank=True)
    opportunities = serializers.CharField(max_length=1000, allow_blank=True)
    result = serializers.CharField(max_length=1000)
    next_action = serializers.CharField(max_length=160, required=False)
    due = serializers.DateField(required=False)
    attachment = TextAttachment(required=False)

    def validate(self, data):
        if ("next_action" in data) != ("due" in data):
            raise serializers.ValidationError("Précisez la prochaine action et son échéance ensemble.")
        if "due" in data:
            data["due"] = data["due"].isoformat()
        return data


def prepare_visit(actor, values, item=None):
    kind = values.get("kind", getattr(item, "kind", None))
    previous = getattr(item, "visit", None)
    if kind != "visit":
        if previous or "visit" in values:
            raise serializers.ValidationError("Un rapport doit rester associé à une visite.")
        return
    if "visit" not in values and not previous:
        if item and item.kind == "visit":
            return  # Older narrative visits remain editable.
        raise serializers.ValidationError("Complétez le rapport de visite.")
    if not values.get("notes", getattr(item, "notes", "")).strip():
        raise serializers.ValidationError("Le résumé de la visite est obligatoire.")
    if "visit" in values:
        # Always validate the whole form, even on a partial interaction PATCH.
        form = VisitInput(data=values["visit"])
        form.is_valid(raise_exception=True)
        report = dict(form.validated_data)
        report["agent"] = item.author.username if item else actor.username
        if "next_action" in report:
            report["owner"] = report["agent"]
        values["visit"] = report
    if item:
        values["visit_history"] = [*(item.visit_history or []), {
            "version": item.version, "at": timezone.now().isoformat(), "editor": actor.username,
            "subject": item.subject, "occurred_at": item.occurred_at.isoformat(),
            "notes": item.notes, "visit": previous,
        }]
