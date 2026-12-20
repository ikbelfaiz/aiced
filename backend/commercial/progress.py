"""Shared fields for the two deployment modes of the same opportunity table."""
from django.db import models


class OpportunityProgress(models.Model):
    followups = models.JSONField(null=True)
    # Null represents missing historical facts. Never infer dates from updated_at.
    stage = models.CharField(max_length=20, null=True)
    opportunity_type = models.CharField(max_length=120, null=True)
    next_action = models.CharField(max_length=160, null=True)
    owner_id = models.UUIDField(null=True)
    owner_name = models.CharField(max_length=150, null=True)
    created_on = models.DateField(null=True)
    closed_on = models.DateField(null=True)
    loss_reason = models.CharField(max_length=500, null=True)
    actual_amount = models.DecimalField(max_digits=18, decimal_places=3, null=True)
    completion_reference = models.CharField(max_length=160, null=True, unique=True)
    transitions = models.JSONField(null=True)

    class Meta:
        abstract = True
