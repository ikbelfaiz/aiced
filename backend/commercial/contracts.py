"""Stable public opportunity input, independent of Client and IAM models."""

from rest_framework import serializers
from core.serializers import StrictSerializer
from .followups import FollowupCommand

STAGES = ("identified", "qualified", "proposal", "negotiation", "pending", "won", "lost")
PROGRESS_FIELDS = ("stage", "opportunity_type", "next_action", "owner_name", "created_on",
                   "closed_on", "actual_amount", "loss_reason", "transitions")


class OpportunityInput(StrictSerializer):
    retry_id = serializers.UUIDField(required=False, write_only=True)

    def validate(self, attrs):
        if self.partial and "retry_id" in attrs:
            raise serializers.ValidationError("Identifiant de reprise réservé à la création.")
        return attrs

    followup = FollowupCommand(required=False)
    version = serializers.IntegerField(min_value=1, required=False)
    title = serializers.CharField(max_length=160)
    notes = serializers.CharField(max_length=5000, allow_blank=True, default="")
    amount = serializers.DecimalField(
        max_digits=18, decimal_places=3, min_value=0, allow_null=True, default=None
    )
    currency = serializers.ChoiceField(choices=["TND"], default="TND")
    status = serializers.ChoiceField(choices=["open", "won", "lost"], required=False)
    due_date = serializers.DateField(allow_null=True, default=None)
    stage = serializers.ChoiceField(choices=STAGES, required=False)
    opportunity_type = serializers.CharField(max_length=120, allow_blank=True, required=False)
    next_action = serializers.CharField(max_length=160, allow_blank=True, required=False)
    loss_reason = serializers.CharField(max_length=500, allow_blank=True, required=False)
    assign_to_me = serializers.BooleanField(required=False)
