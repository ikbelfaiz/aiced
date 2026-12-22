"""Manual customer service registers and scoped Q04 aggregates."""
from datetime import timedelta
from uuid import UUID
from django.db.models import Case, Value, When

from django.db import transaction
from django.db.models import Avg, Count, Exists, F, OuterRef, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import extend_schema, OpenApiTypes
from rest_framework import serializers as s
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record
from commercial.followups import today
from core.serializers import StrictSerializer
from identity.coordination import admit
from identity.policies import organization_ids
from iam_consumer.compat import Organization
from .agenda import orgs, parties
from .models import FinancialAccount, OperationalAccountProjection, ServiceCase
from .pagination import ClientPagination
from .policies import client_queryset
from .workspace import validate, check_version

PREFIX = {"complaint":"REC", "request":"DEM", "suggestion":"PRO"}
COMPLAINT = ["new","ongoing","customer","department","resolved","unresolved"]
OTHER = ["new","ongoing","waiting","done","refused","dropped"]
CLOSED = ["resolved","done","refused","dropped"]
DEPARTMENTS = ["front","back","compliance","it","management","other"]
PRIORITIES = ["low","medium","high","critical"]
CATEGORIES = ["transaction","technical","error","delay","information","other"]
FEEDBACK = ["very_satisfied","satisfied","neutral","unsatisfied"]


class Filters(s.Serializer):
    alert = s.ChoiceField(choices=["closed","overdue","escalate","watch","normal"], required=False)
    kind = s.ChoiceField(choices=list(PREFIX), required=False)
    party_id = s.UUIDField(required=False)
    priority = s.ChoiceField(choices=PRIORITIES, required=False)
    status = s.ChoiceField(choices=COMPLAINT+OTHER, required=False)
    date_from = s.DateField(required=False)
    date_to = s.DateField(required=False)
    reminder_from = s.DateField(required=False)
    reminder_to = s.DateField(required=False)
    mine = s.BooleanField(required=False)
    archive = s.BooleanField(required=False, allow_null=True)
    search = s.CharField(required=False, max_length=200, allow_blank=True)


class Assignment(StrictSerializer):
    handler = s.ChoiceField(choices=["me","party"], required=False)
    reminder = s.DateField(required=False, allow_null=True)
    department = s.ChoiceField(choices=DEPARTMENTS)
    priority = s.ChoiceField(choices=PRIORITIES)
    next_action = s.CharField(max_length=500, required=False, allow_blank=True)


class CreateCase(Assignment):
    organization_id = s.UUIDField()
    party_id = s.UUIDField(required=False, allow_null=True)
    account = s.CharField(max_length=160, required=False)
    kind = s.ChoiceField(choices=list(PREFIX))
    received = s.DateField()
    channel = s.CharField(max_length=80)
    category = s.CharField(max_length=120)
    subject = s.CharField(max_length=160)
    description = s.CharField(max_length=5000)
    benefit = s.CharField(max_length=1000, required=False)


class ChangeCase(Assignment):
    priority = s.ChoiceField(choices=PRIORITIES, required=False)
    department = s.ChoiceField(choices=DEPARTMENTS, required=False)
    version = s.IntegerField(min_value=1)
    status = s.ChoiceField(choices=COMPLAINT+OTHER, required=False)
    response = s.CharField(max_length=5000, required=False, allow_blank=True)
    responded = s.DateField(required=False, allow_null=True)
    decision = s.ChoiceField(choices=["analyze","accepted","planned","implemented","refused","forwarded"], required=False)
    feedback = s.ChoiceField(choices=FEEDBACK, required=False)
    escalate = s.CharField(max_length=5000, required=False)
    category = s.ChoiceField(choices=CATEGORIES, required=False)


def organizations(actor, write):
    allowed = orgs(actor,write)
    if write:
        allowed = allowed.filter(pk__in=organization_ids(actor,"clients.update_crm"))
    return allowed


def customers(actor, write):
    result = parties(actor,write)
    if write:
        result = result.filter(pk__in=client_queryset(actor,"clients.update_crm").values("pk"))
    return result


def visible(actor, write=False):
    # Revalidate account ownership even after source reassignment.
    account = FinancialAccount.objects.filter(party_id=OuterRef("party_id"),external_id=OuterRef("account"))
    projection = OperationalAccountProjection.objects.filter(
        party_id=OuterRef("party_id"),organization_id=OuterRef("organization_id"),source_id=OuterRef("account"))
    return ServiceCase.objects.filter(organization_id__in=organizations(actor,write).values("pk")).filter(
        Q(party=None,owner_id=actor.pk) |
        Q(party_id__in=customers(actor,write).values("pk"),party__organization_id=F("organization_id"))
    ).filter(Q(account="") | (Q(party_id__in=client_queryset(actor,"clients.view_financial").values("pk"))
                              & (Exists(account)|Exists(projection))))


def reference(item):
    return PREFIX[item.kind]+"-"+item.pk.hex.upper() if item else None


def present(item, day, editable):
    age = (day-item.received).days
    alert = ("closed" if item.status in CLOSED else
             "overdue" if item.reminder and item.reminder < day else
             "escalate" if age > 15 else "watch" if age > 7 else "normal")
    fields = ("id party_id account kind received owner handler channel category subject description priority "
              "department status response responded benefit decision next_action feedback reminder version history")
    return dict({key:getattr(item,key) for key in fields.split()}, reference=reference(item),
                origin=reference(item.origin), complaint=reference(getattr(item,"complaint",None)),
                party_name=item.party.display_name if item.party else None, age=age, alert=alert,
                days=(item.responded-item.received).days if item.responded else None, can_edit=editable)


def persist(item, request, **extra):
    event = dict(at=timezone.now().isoformat(), actor=request.user.username, **extra)
    for field in "status handler priority department response responded reminder decision next_action feedback".split():
        value = getattr(item,field)
        event[field] = str(value) if value else ""
    item.history.append(event)
    item.save()
    if record("clients.case_saved",actor=request.user,organization_id=item.organization_id,
              target_id=item.pk,request=request) is None:
        raise RuntimeError("Missing case audit")


@transaction.atomic
def save(request, case_id=None):
    actor, day = request.user, today()
    data = validate(ChangeCase if case_id else CreateCase,request.data)
    org = get_object_or_404(visible(actor,True),pk=case_id).organization_id if case_id else data.pop("organization_id")
    if not organizations(actor,True).filter(pk=org).exists():
        raise PermissionDenied()
    Organization.objects.select_for_update().get(pk=org)
    admit(actor,request)
    if not organizations(actor,True).filter(pk=org).exists():
        raise PermissionDenied()
    if case_id:
        item = get_object_or_404(visible(actor,True).select_for_update(of=("self",)),pk=case_id)
        check_version(item,data)
        item.version += 1
        if "escalate" in data:
            if set(data)!={"escalate","category"} or item.kind!="request" or hasattr(item,"complaint"):
                raise s.ValidationError("Sélectionnez une demande sans réclamation liée et précisez le motif et le type.")
            inherited = "organization_id party_id account owner_id owner handler_id handler channel subject priority department"
            child = ServiceCase(**{k:getattr(item,k) for k in inherited.split()},origin=item,
                                kind="complaint",received=day,description=data["escalate"],category=data["category"])
            persist(child,request,origin=reference(item))
            persist(item,request,complaint=reference(child),reason=data["escalate"])
            return Response(present(child,day,True),status=201)
        if not data or "category" in data or ("feedback" in data and (item.feedback or len(data)!=1)):
            raise s.ValidationError("Modification ou avis non valide.")
        if item.status in CLOSED and set(data)!={"feedback"}:
            raise s.ValidationError("Ce dossier est clôturé.")
    else:
        party_id = data.pop("party_id",None)
        party = get_object_or_404(customers(actor,True),organization_id=org,pk=party_id) if party_id else None
        item = ServiceCase(organization_id=org,party=party,owner_id=actor.pk,owner=actor.username)
        data.setdefault("handler","me")
        if "account" in data:
            if not isinstance(request.data["account"],str):
                raise s.ValidationError("Identifiant de compte attendu en texte.")
            get_object_or_404(client_queryset(actor,"clients.view_financial"),pk=party_id)
            if not FinancialAccount.objects.filter(party=party,external_id=data["account"]).exists():
                if not OperationalAccountProjection.objects.filter(
                    organization_id=org,party=party,source_id=data["account"]).exists():
                    from django.http import Http404
                    raise Http404
    if "handler" in data:
        handler = actor
        if data.pop("handler")=="party":
            if not item.party_id or not item.party.assigned_to_id:
                raise s.ValidationError("Aucun responsable sur cette fiche.")
            handler = item.party.assigned_to.user
        item.handler_id,item.handler = handler.pk,handler.username
    for key,value in data.items():
        setattr(item,key,value)
    if item.kind=="complaint":
        if item.status not in COMPLAINT or item.category not in CATEGORIES or item.benefit or item.decision or item.next_action:
            raise s.ValidationError("Type ou suivi incompatible avec une réclamation.")
    elif item.status not in OTHER or (item.decision=="refused" and not item.response):
        raise s.ValidationError("Vérifiez le statut et indiquez le motif du refus.")
    if item.received>day or (item.reminder and item.reminder<item.received):
        raise s.ValidationError("Vérifiez la réception et la date de relance.")
    if item.status in CLOSED:
        if not item.response or not item.responded or not item.received<=item.responded<=day:
            raise s.ValidationError("Pour clôturer, précisez la réponse et sa date entre la réception et aujourd’hui.")
    elif item.responded:
        raise s.ValidationError("La date de clôture nécessite un statut final.")
    persist(item,request)
    return Response(present(item,day,True),status=200 if case_id else 201)


def metrics(rows):
    def percentage(n,d):
        return 100*n/d if d else None

    def counts(key):
        return dict(rows.order_by().values(key).annotate(total=Count("pk")).values_list(key,"total"))

    result = rows.aggregate(total=Count("pk"), complaints=Count("pk",filter=Q(kind="complaint")),
        resolved=Count("pk",filter=Q(status="resolved")), done=Count("pk",filter=Q(status="done")),
        responses=Count("pk",filter=Q(feedback__in=FEEDBACK)),
        positive=Count("pk",filter=Q(feedback__in=["very_satisfied","satisfied"])),
        duration=Avg(F("responded")-F("received")))
    duration = result.pop("duration")
    return dict(**result, by_status=counts("status"), by_priority=counts("priority"),
        mean_days=duration.total_seconds()/86400 if duration is not None else None,
        csat=percentage(result["positive"],result["responses"]),
        response_rate=percentage(result["responses"],result["total"]),
        resolution_rate=percentage(result["resolved"],result["complaints"]),
        realization_rate=percentage(result["done"],result["total"]-result["complaints"]))


class CasesView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(parameters=[Filters],responses={200:OpenApiTypes.OBJECT})
    def get(self,request):
        actor = request.user
        if not organizations(actor,False).exists():
            raise PermissionDenied()
        data = validate(Filters,request.query_params)
        rows = visible(actor).filter(**{k:data[k] for k in ("party_id","kind","priority","status") if k in data})
        for prefix,column in [("date","received"),("reminder","reminder")]:
            start,end = data.get(prefix+"_from"),data.get(prefix+"_to")
            if start and end and start>end:
                raise s.ValidationError("La période est inversée.")
            if start:
                rows = rows.filter(**{column+"__gte":start})
            if end:
                rows = rows.filter(**{column+"__lte":end})
        if data.get("mine"):
            rows = rows.filter(handler_id=actor.pk)
        if data.get("archive") is not None:
            rows = rows.filter(status__in=CLOSED) if data["archive"] else rows.exclude(status__in=CLOSED)
        if term := data.get("search"):
            match = Q(subject__icontains=term)|Q(party__display_name__icontains=term)
            for kind,prefix in PREFIX.items():
                if term.upper().startswith(prefix+"-"):
                    try:
                        key = UUID(term[4:])
                    except ValueError:
                        continue
                    match |= Q(kind=kind,pk=key)
            rows = rows.filter(match)
        day = today()
        rows = rows.annotate(alert_code=Case(
            When(status__in=CLOSED, then=Value("closed")),
            When(reminder__lt=day, then=Value("overdue")),
            When(received__lt=day-timedelta(days=15), then=Value("escalate")),
            When(received__lt=day-timedelta(days=7), then=Value("watch")),
            default=Value("normal"),
        ))
        breakdown = rows.order_by().values("alert_code").annotate(total=Count("pk"))
        by_alert = dict(breakdown.values_list("alert_code", "total"))
        if "alert" in data:
            rows = rows.filter(alert_code=data["alert"])
        paginator = ClientPagination()
        ordering = "reminder" if "reminder_from" in data else "-received"
        page = paginator.paginate_queryset(rows.select_related("party","origin","complaint").order_by(ordering,"id"),request)
        ids = visible(actor,True).filter(pk__in=[i.pk for i in page]).values_list("pk",flat=True)
        editable = set(ids)
        response = paginator.get_paginated_response([present(i,day,i.pk in editable) for i in page])
        response.data.update(metrics=metrics(rows),by_alert=by_alert,business_date=day,
                             organizations=list(organizations(actor,True).values("id","name")))
        return response

    @extend_schema(request=CreateCase,responses={201:OpenApiTypes.OBJECT})
    def post(self,request):
        return save(request)


class CaseView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=ChangeCase,responses={200:OpenApiTypes.OBJECT,201:OpenApiTypes.OBJECT})
    def patch(self,request,case_id):
        return save(request,case_id)
