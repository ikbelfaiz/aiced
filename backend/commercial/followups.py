"""Objective-linked reminders, changed only under the owning record's version lock."""
from uuid import uuid4
from zoneinfo import ZoneInfo

from django.utils import timezone
from rest_framework import serializers

from core.serializers import StrictSerializer


def today():
    return timezone.localdate(timezone.now(), ZoneInfo("Africa/Tunis"))


class FollowupCommand(StrictSerializer):
    action = serializers.ChoiceField(choices=["create", "edit", "attempt", "complete", "cancel", "call"])
    id = serializers.UUIDField(required=False)
    kind = serializers.ChoiceField(choices=["conversion", "call", "opportunity", "other"], required=False)
    objective = serializers.CharField(max_length=160, required=False)
    due = serializers.DateField(required=False)
    owner = serializers.ChoiceField(choices=["me", "parent"], required=False)
    reason = serializers.CharField(max_length=500, required=False)

    def validate(self, data):
        action = data["action"]
        required, optional = {
            "create": ({"kind", "objective", "due"}, {"owner"}),
            "edit": ({"id", "objective", "due"}, {"owner"}),
            "attempt": ({"id", "reason"}, {"due"}),
            "complete": ({"id", "reason"}, set()),
            "cancel": ({"id", "reason"}, set()),
            "call": ({"id", "reason"}, set()),
        }[action]
        fields = set(data) - {"action"}
        if not required <= fields or fields - required - optional:
            raise serializers.ValidationError("Champs manquants ou incompatibles avec cette action.")
        return data


def log(task, actor, action, reason="", interaction=None):
    entry = dict(at=timezone.now().isoformat(), actor=actor.username, action=action,
                 reason=reason, due=task["due"], owner=task["owner"], objective=task["objective"])
    if interaction:
        entry["interaction_id"] = str(interaction.pk)
    task["history"].append(entry)
    if action in ("cancel", "complete", "call"):
        task.update(state="cancelled" if action == "cancel" else "completed",
                    closed_at=entry["at"], reason=reason)


def close_linked(parent, actor, kind, reason, cancelled=False):
    for task in parent.followups or []:
        if task["kind"] == kind and task["state"] == "pending":
            log(task, actor, "cancel" if cancelled else "complete", reason)


def change_task(parent, actor, command, *, link, owner, closed, record_call=None):
    tasks = parent.followups or []
    action = command["action"]
    if action == "create":
        kind = command["kind"]
        if kind != "other" and kind != link and not (kind == "call" and record_call):
            raise serializers.ValidationError("Objectif incompatible avec cette fiche.")
        if kind == link and closed:
            raise serializers.ValidationError("Cet objectif est déjà clôturé.")
        task = dict(id=str(uuid4()), kind=kind, state="pending", history=[])
        tasks.append(task)
    else:
        task = next((t for t in tasks if t["id"] == str(command["id"])), None)
        if not task or task["state"] != "pending":
            raise serializers.ValidationError("Relance inconnue ou déjà clôturée.")
    if action in ("create", "edit"):
        task["objective"] = command["objective"]
        if "owner" in command or action == "create":
            assignee = owner if command.get("owner") == "parent" else actor
            if not assignee:
                raise serializers.ValidationError("Aucun responsable affecté à cette fiche.")
            task.update(owner=assignee.username, owner_id=str(assignee.pk))
    if "due" in command:
        task["due"] = command["due"].isoformat()
    if any(t is not task and t["state"] == "pending" and t["kind"] == task["kind"]
           and t["objective"].casefold() == task["objective"].casefold() and t["due"] == task["due"]
           for t in tasks) and action in ("create", "edit", "attempt"):
        raise serializers.ValidationError("Cette relance existe déjà à cette date.")
    if action in ("call", "attempt") and task["kind"] != "call":
        raise serializers.ValidationError("Cette relance ne concerne pas un appel.")
    if action == "complete" and task["kind"] != "other":
        raise serializers.ValidationError("Enregistrez le résultat sur la fiche ou l’appel associé.")
    interaction = None
    if action == "call":
        if not record_call:
            raise serializers.ValidationError("Appel indisponible.")
        interaction = record_call(task["objective"], command["reason"])
    # Interaction contents require their own grant and stay in the interaction service.
    log(task, actor, action, "Appel réalisé" if interaction else command.get("reason", ""), interaction)
    parent.followups = tasks


class TaskFilters(serializers.Serializer):
    task_mine = serializers.BooleanField(required=False)
    task_archive = serializers.BooleanField(required=False, allow_null=True)
    tasks = serializers.BooleanField(required=False)
    task_state = serializers.ChoiceField(choices=["planned", "today", "late", "completed", "cancelled"], required=False)
    task_owner = serializers.CharField(max_length=150, required=False)
    task_from = serializers.DateField(required=False)
    task_to = serializers.DateField(required=False)

    def validate(self, data):
        if data.get("task_from") and data.get("task_to") and data["task_from"] > data["task_to"]:
            raise serializers.ValidationError("Période de relance invalide.")
        return data


def matching_tasks(tasks, filters, day, actor):
    result = []
    for task in tasks or []:
        if filters.get("task_mine") and task["owner_id"] != str(actor.pk):
            continue
        if filters.get("task_archive") is not None and filters["task_archive"] != (task["state"] != "pending"):
            continue
        due = task["due"]
        state = task["state"]
        if state == "pending":
            state = "late" if due < day else "today" if due == day else "planned"
        if filters.get("task_state") and filters["task_state"] != state:
            continue
        if filters.get("task_owner", "").casefold() not in task["owner"].casefold():
            continue
        if filters.get("task_from") and due < filters["task_from"].isoformat():
            continue
        if filters.get("task_to") and due > filters["task_to"].isoformat():
            continue
        history = [{k: v for k, v in event.items() if k != "interaction_id"} for event in task["history"]]
        result.append({k: v for k, v in task.items() if k != "owner_id"} | {"state": state, "history": history})
    return result
