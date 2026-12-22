"""Q06. A commitment exists only after explicit entry in the CRM."""
from decimal import Decimal

from django.db import transaction
from django.db.models import Count, F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import extend_schema, OpenApiTypes
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record
from commercial.followups import today
from core.serializers import StrictSerializer
from .models import Renewal, FinancialAccount, OperationalAccountProjection
from .pagination import ClientPagination
from .policies import client_queryset
from .views import require_client_permission
from .workspace import accessible, check_version, validate


class RenewalFilters(serializers.Serializer):
    due_only = serializers.BooleanField(required=False)
    party_id = serializers.UUIDField(required=False)
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)
    reminder_from = serializers.DateField(required=False)
    reminder_to = serializers.DateField(required=False)
    mine = serializers.BooleanField(required=False)
    archive = serializers.BooleanField(required=False, allow_null=True)
    search = serializers.CharField(required=False, max_length=200, allow_blank=True)
    page = serializers.IntegerField(required=False, min_value=1)
    page_size = serializers.IntegerField(required=False, min_value=1, max_value=50)

    def validate(self, data):
        for prefix in ["date", "reminder"]:
            start, end = data.get(prefix+"_from"), data.get(prefix+"_to")
            if start and end and start > end:
                raise serializers.ValidationError("La période est inversée.")
        return data


class RenewalCreate(StrictSerializer):
    party_id = serializers.UUIDField()
    account_id = serializers.UUIDField(required=False)
    operational_id = serializers.UUIDField(required=False)
    reference = serializers.CharField(max_length=100)
    product = serializers.CharField(max_length=160)
    due = serializers.DateField()
    reminder = serializers.DateField(required=False)
    owner = serializers.ChoiceField(choices=["me", "party"], default="me")


class RenewalChange(StrictSerializer):
    action = serializers.ChoiceField(choices=["edit", "renew", "decline"])
    version = serializers.IntegerField(min_value=1)
    product = serializers.CharField(required=False, max_length=160)
    due = serializers.DateField(required=False)
    reminder = serializers.DateField(required=False)
    owner = serializers.ChoiceField(choices=["me", "party"], required=False)
    effective = serializers.DateField(required=False)
    reason = serializers.CharField(max_length=500, required=False)

    def validate(self, data):
        fields = set(data) - {"version","action"}
        action = data["action"]
        if action == "edit":
            valid = bool(fields) and fields <= {"product","due","reminder","owner"}
        elif action == "renew":
            valid = fields == {"effective"} and data["effective"] <= today()
        else:
            valid = fields == {"reason"}
        if not valid:
            raise serializers.ValidationError("Vérifiez le motif ou la date effective. Une réalisation future est interdite.")
        return data


def customers(actor):
    return client_queryset(actor,"clients.view_financial").filter(
        pk__in=client_queryset(actor,"clients.view").values("pk"), prospect__isnull=True)


def visible(actor):
    # A changed source mapping must never disclose another customer's account.
    return Renewal.objects.filter(party_id__in=customers(actor).values("pk")).filter(
        Q(account=None) | Q(account__party_id=F("party_id")),
        Q(operational=None) | Q(operational__party_id=F("party_id"),
                                operational__organization_id=F("party__organization_id")))


def cohort(rows):
    counts = rows.aggregate(due=Count("pk"), renewed=Count("pk",filter=Q(outcome="renewed")))
    counts["rate"] = Decimal(100)*counts["renewed"]/counts["due"] if counts["due"] else None
    return counts


def snapshot(item):
    return dict(product=item.product, owner=item.owner, due=item.due.isoformat(),
                reminder=item.reminder.isoformat(), outcome=item.outcome,
                effective=item.effective.isoformat() if item.effective else None)


def output(item, day, editable):
    status = item.outcome or ("planned" if item.due > day else "late" if item.due < day else "due")
    account = item.account.external_id if item.account_id else item.operational.source_id if item.operational_id else None
    return dict(**snapshot(item), id=str(item.pk), reference=item.reference, party_id=str(item.party_id),
                party_name=item.party.display_name, account=account, version=item.version, status=status,
                history=item.history, can_edit=editable and not item.outcome,
                reminder_state={"renewed":"completed","declined":"cancelled"}.get(item.outcome,
                    "late" if item.reminder < day else "due" if item.reminder == day else "planned"))


@transaction.atomic
def save(request, renewal_id=None):
    actor = request.user
    data = validate(RenewalChange if renewal_id else RenewalCreate, request.data)
    party_id = get_object_or_404(visible(actor),pk=renewal_id).party_id if renewal_id else data.pop("party_id")
    accessible(actor,party_id,"clients.update_crm",lock=True,request=request)
    party = get_object_or_404(customers(actor),pk=party_id)
    if renewal_id:
        item = get_object_or_404(visible(actor).select_for_update(of=("self",)),pk=renewal_id,party=party)
        check_version(item,data)
        if item.outcome:
            raise serializers.ValidationError("Cet engagement est déjà clôturé.")
        item.version += 1
    else:
        if "account_id" in data and "operational_id" in data:
            raise serializers.ValidationError("Sélectionnez un seul compte.")
        if "account_id" in data:
            get_object_or_404(FinancialAccount,pk=data["account_id"],party=party)
        if "operational_id" in data:
            get_object_or_404(OperationalAccountProjection,pk=data["operational_id"],party=party,
                              organization_id=party.organization_id)
        if Renewal.objects.filter(party=party,reference__iexact=data["reference"]).exists():
            raise serializers.ValidationError("Référence déjà utilisée pour ce client.")
        data.setdefault("reminder",data["due"])
        item = Renewal(party=party)
    action = data.pop("action","create")
    reason = data.pop("reason","")
    if "owner" in data:
        if data.pop("owner") == "party":
            if not party.assigned_to_id:
                raise serializers.ValidationError("Aucun responsable sur cette fiche.")
            owner = party.assigned_to.user
        else:
            owner = actor
        item.owner_id, item.owner = owner.pk, owner.username
    for field,value in data.items():
        setattr(item,field,value)
    if action in ("renew","decline"):
        item.outcome = "renewed" if action == "renew" else "declined"
    item.history.append(dict(**snapshot(item), action=action, reason=reason,
                             at=timezone.now().isoformat(), actor=actor.username))
    item.save()
    if record("clients.renewal_saved",actor=actor,organization_id=party.organization_id,
              target_id=item.pk,request=request) is None:
        raise RuntimeError("Required renewal audit missing")
    return output(item,today(),True)


class RenewalsView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(parameters=[RenewalFilters],responses={200:OpenApiTypes.OBJECT})
    def get(self,request):
        actor = request.user
        for code in ("clients.view","clients.view_financial"):
            require_client_permission(actor,code)
        values = validate(RenewalFilters,request.query_params)
        rows = visible(actor)
        if values.get("party_id"):
            rows = rows.filter(party_id=values["party_id"])
        if values.get("mine"):
            rows = rows.filter(owner_id=actor.pk)
        if values.get("search"):
            term = values["search"]
            rows = rows.filter(Q(product__icontains=term)|Q(reference__icontains=term)|Q(party__display_name__icontains=term))
        for key,column in [("date_from","due__gte"),("date_to","due__lte")]:
            if key in values:
                rows = rows.filter(**{column:values[key]})
        measures = cohort(rows)
        day = today()
        if values.get("due_only"):
            rows = rows.filter(outcome="", due__lte=day)
        for key,column in [("reminder_from","reminder__gte"),("reminder_to","reminder__lte")]:
            if key in values:
                rows = rows.filter(**{column:values[key]})
        if values.get("archive") is not None:
            rows = rows.exclude(outcome="") if values["archive"] else rows.filter(outcome="")
        order = "reminder" if "reminder_from" in values else "due"
        paginator = ClientPagination()
        page = paginator.paginate_queryset(rows.select_related("party","account","operational").order_by(order,"id"),request)
        editable = set(client_queryset(actor,"clients.update_crm").filter(pk__in=[i.party_id for i in page]).values_list("pk",flat=True))
        response = paginator.get_paginated_response([output(i,day,i.party_id in editable) for i in page])
        response.data.update(cohort=measures,business_date=day.isoformat())
        return response

    @extend_schema(request=RenewalCreate,responses={201:OpenApiTypes.OBJECT})
    def post(self,request):
        return Response(save(request),status=201)


class RenewalView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=RenewalChange,responses={200:OpenApiTypes.OBJECT})
    def patch(self,request,renewal_id):
        return Response(save(request,renewal_id))
