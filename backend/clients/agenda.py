"""Private scheduling with optional CRM links and transactional completion."""
import calendar
from datetime import datetime,date,time,timedelta,timezone as utc_timezone
from zoneinfo import ZoneInfo
from django.conf import settings
from django.utils import timezone
from django.db import transaction
from django.db.models import Q,Count
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema, PolymorphicProxySerializer, OpenApiParameter
from core.serializers import StrictSerializer
from core.create_retry import create_id, previous_create
from iam_consumer.compat import Organization
from identity.policies import organization_ids,require
from identity.coordination import admit
from audit.services import record
from .models import Appointment,Interaction
from .workspace import check_version, save_activity
from .policies import client_queryset
from .pagination import ClientPagination


def zone():return ZoneInfo(getattr(settings,'AICED_AGENDA_TIME_ZONE','Africa/Tunis'))
def orgs(actor,write=False):
    result=Organization.objects.all()
    for code in ['clients.view','interactions.view']+(['interactions.manage'] if write else []):
        result=result.filter(pk__in=organization_ids(actor,code))
    return result
def parties(actor, write=False):
    qs = client_queryset(actor, "clients.view")
    for code in ["interactions.view"] + (["interactions.manage"] if write else []):
        qs = qs.filter(pk__in=client_queryset(actor, code).values("pk"))
    return qs


def items(actor,write=False,archive=False):
    allowed=orgs(actor,write)
    if not allowed.exists():raise PermissionDenied()
    qs = Appointment.objects.filter(owner_id=actor.pk,organization_id__in=allowed.values('pk')).filter(
        Q(party__isnull=True) | Q(party_id__in=parties(actor,write).values("pk")))
    return qs if archive is None else qs.filter(outcome__isnull=not archive)


class AgendaInput(StrictSerializer):
    retry_id=serializers.UUIDField(required=False, write_only=True)
    organization_id=serializers.UUIDField()
    title=serializers.CharField(max_length=160)
    kind=serializers.ChoiceField(choices=[*Interaction._meta.get_field('kind').choices,('internal','Réunion interne')])
    party_id=serializers.UUIDField(required=False,allow_null=True)
    notes=serializers.CharField(max_length=5000,allow_blank=True,required=False)
    date=serializers.DateField()
    start_time=serializers.RegexField(r'^\d{2}:\d{2}$')
    end_time=serializers.RegexField(r'^\d{2}:\d{2}$')
    version=serializers.IntegerField(min_value=1,required=False)

    def validate(self,data):
        data["internal"] = data["kind"] == "internal"
        if data["internal"]:
            if data.get("party_id"):
                raise serializers.ValidationError("Une réunion interne ne peut pas être liée à une fiche.")
            data["kind"] = "meeting"
        if not 1900<=data['date'].year<=9998:raise serializers.ValidationError('Date hors plage autorisée (1900–9998).')
        def instant(value):
            try:local=datetime.combine(data['date'],time.fromisoformat(value))
            except ValueError:raise serializers.ValidationError('Heure invalide.')
            candidates={local.replace(tzinfo=zone(),fold=fold).astimezone(utc_timezone.utc) for fold in [0,1] if local.replace(tzinfo=zone(),fold=fold).astimezone(utc_timezone.utc).astimezone(zone()).replace(tzinfo=None)==local}
            if len(candidates)!=1:raise serializers.ValidationError('Heure ambiguë ou inexistante dans le fuseau métier.')
            return candidates.pop()
        start,end=instant(data.pop('start_time')),instant(data.pop('end_time'))
        if end<=start:raise serializers.ValidationError('La fin doit suivre le début, le même jour.')
        data.pop('date');data.update(starts_at=start,ends_at=end)
        return data


class AppointmentOutput(serializers.ModelSerializer):
    party_id=serializers.UUIDField(read_only=True,allow_null=True)
    party_name=serializers.CharField(source="party.display_name",read_only=True,allow_null=True)
    kind=serializers.SerializerMethodField()
    def get_kind(self,obj)->str:
        return "internal" if obj.internal else obj.kind
    organization_id=serializers.UUIDField(read_only=True)
    can_edit=serializers.SerializerMethodField()
    def get_can_edit(self,obj)->bool:
        actor = self.context["request"].user
        if obj.outcome or not orgs(actor,True).filter(pk=obj.organization_id).exists():
            return False
        return not obj.party_id or parties(actor,True).filter(pk=obj.party_id).exists()
    class Meta:
        model=Appointment
        fields=['id','organization_id','title','kind','notes','starts_at','ends_at','version','updated_at','can_edit','party_id','party_name','outcome']


class AgendaFilters(serializers.Serializer):
    view=serializers.ChoiceField(choices=["day","week","month"],required=False)
    archive=serializers.BooleanField(required=False,default=False)
    month=serializers.RegexField(r'^\d{4}-\d{2}$',required=False)
    day=serializers.DateField(required=False)
    search=serializers.CharField(max_length=200,allow_blank=True,required=False)
    page=serializers.IntegerField(min_value=1,required=False)
    page_size=serializers.IntegerField(min_value=1,max_value=50,required=False)
    def validate(self,data):
        today=timezone.localdate(timezone.now(),zone())
        if data.get("view") == "day" and not data.get("day") and not data.get("month"):
            data["day"] = today
        value=data.get('month',today.strftime('%Y-%m'))
        try:
            year,month=map(int,value.split('-'));first=date(year,month,1)
            if not 1900<=year<=9998:raise ValueError()
        except ValueError:raise serializers.ValidationError('Mois invalide.')
        if data.get('day') and data['day'].strftime('%Y-%m')!=value:raise serializers.ValidationError('Le jour doit appartenir au mois sélectionné.')
        data['month']=value;data['first']=first
        return data


class AgendaPage(serializers.Serializer):
    count=serializers.IntegerField()
    next=serializers.URLField(allow_null=True)
    previous=serializers.URLField(allow_null=True)
    results=AppointmentOutput(many=True)
    days=serializers.DictField(child=serializers.IntegerField())
    month=serializers.CharField()
    business_timezone=serializers.CharField()
    business_date=serializers.DateField()


class CloseInput(StrictSerializer):
    action = serializers.ChoiceField(choices=["complete","cancel","absent"])
    visit = serializers.DictField(required=False)
    version = serializers.IntegerField(min_value=1)
    summary = serializers.CharField(max_length=5000)


def finish(item, request):
    schema = CloseInput(data=request.data)
    schema.is_valid(raise_exception=True)
    values = dict(schema.validated_data)
    check_version(item, values)
    if item.outcome:
        raise serializers.ValidationError("Rendez-vous déjà clôturé.")
    now = timezone.now()
    if "visit" in values and (item.kind != "visit" or values["action"] != "complete"):
        raise serializers.ValidationError("Rapport réservé aux visites réalisées.")
    if values["action"] == "absent" and (item.kind != "visit" or item.starts_at > now):
        raise serializers.ValidationError("Absence réservée à une visite dont l’heure est passée.")
    result = {"at":now.isoformat(), "state":"cancelled"}
    if values["action"] in ("cancel", "absent"):
        if values["action"] == "absent":
            result["state"] = "absent"
        result["reason"] = values["summary"]
    else:
        if item.starts_at > now:
            raise serializers.ValidationError("Le rendez-vous n’a pas encore commencé.")
        result["state"] = "completed"
        if item.kind == "visit" and not item.party_id:
            raise serializers.ValidationError("Modifiez la visite pour lui associer un client ou un prospect.")
        if item.party_id:
            interaction = save_activity(request.user, item.party_id, "interactions", {
                "kind":item.kind, "subject":item.title, "notes":values["summary"], "occurred_at":item.starts_at,
                **({"visit":values["visit"]} if "visit" in values else {}),
            }, request=request)
            result["interaction_id"] = str(interaction.pk)
        else:
            result["summary"] = values["summary"]
    item.outcome = result


def schedule(actor, org, values, current=None):
    party_id = values.get("party_id")
    if party_id:
        get_object_or_404(parties(actor,True), pk=party_id, organization_id=org)
    duplicates = Appointment.objects.filter(owner_id=actor.pk, organization_id=org,
        party_id=party_id, outcome__isnull=True, title__iexact=values["title"],
        kind=values["kind"], starts_at=values["starts_at"], ends_at=values["ends_at"])
    duplicates = duplicates.filter(internal=True) if values["internal"] else duplicates.exclude(internal=True)
    if duplicates.exclude(pk=current).exists():
        raise serializers.ValidationError("Ce rendez-vous existe déjà.")


@transaction.atomic
def save_appointment(request,appointment_id=None):
    actor=request.user
    if appointment_id and "retry_id" in request.data:
        raise serializers.ValidationError("Identifiant de reprise réservé à la création.")
    if appointment_id:
        candidate=get_object_or_404(items(actor,True,None),pk=appointment_id)
        org=candidate.organization_id
    else:
        # Validate before touching any object or accepting authority fields.
        schema=AgendaInput(data=request.data);schema.is_valid(raise_exception=True)
        org=schema.validated_data['organization_id']
        if not orgs(actor,True).filter(pk=org).exists():raise PermissionDenied()
    Organization.objects.select_for_update().get(pk=org)
    admit(actor,request)
    if not orgs(actor,True).filter(pk=org).exists():raise PermissionDenied()
    if appointment_id:
        item=get_object_or_404(items(actor,True,None).select_for_update(),pk=appointment_id)
        if 'organization_id' in request.data:raise serializers.ValidationError('Organisation immuable.')
        start=item.starts_at.astimezone(zone());end=item.ends_at.astimezone(zone())
        initial={'organization_id':str(org),'title':item.title,'kind':item.kind,'notes':item.notes,'date':start.date().isoformat(),'start_time':start.strftime('%H:%M'),'end_time':end.strftime('%H:%M')}
        if 'action' in request.data:
            finish(item,request)
        else:
            if item.outcome:
                raise serializers.ValidationError("Rendez-vous déjà clôturé.")
            initial.update(party_id=item.party_id,kind="internal" if item.internal else item.kind)
            schema=AgendaInput(data={**initial,**request.data});schema.is_valid(raise_exception=True)
            values=dict(schema.validated_data);check_version(item,values);values.pop('organization_id')
            if item.party_id and values.get("party_id") != item.party_id:
                raise serializers.ValidationError("La fiche liée ne peut pas être remplacée.")
            schedule(actor,org,values,item.pk)
            for key,value in values.items():setattr(item,key,value)
        item.version+=1;item.save()
    else:
        values=dict(schema.validated_data)
        if 'version' in values:raise serializers.ValidationError('Version interdite à la création.')
        token = values.pop("retry_id", None)
        if token:
            key = create_id("agenda", actor.pk, org, token)
            saved = previous_create(items(actor, True, None), key, {"party_id":None, "notes":"", **values})
            if saved:
                return saved
            values["id"] = key
        schedule(actor,org,values)
        item=Appointment.objects.create(owner=actor,**values)
    if record('clients.appointments_saved',actor=actor,organization_id=org,target_id=item.pk,request=request) is None:raise RuntimeError('Required appointment audit missing')
    return item


class AgendaView(APIView):
    permission_classes=[IsAuthenticated]
    http_method_names=['get','post','options']
    @extend_schema(parameters=[AgendaFilters],responses={200:AgendaPage})
    def get(self,request):
        filters=AgendaFilters(data=request.query_params);filters.is_valid(raise_exception=True);values=filters.validated_data
        scoped=items(request.user,archive=values["archive"]).select_related("party")
        first=values['first'];last=first+timedelta(days=calendar.monthrange(first.year,first.month)[1])
        scoped=scoped.filter(starts_at__gte=datetime.combine(first,time.min,zone()),starts_at__lt=datetime.combine(last,time.min,zone()))
        if values.get('search'):
            term = values['search']
            scoped = scoped.filter(Q(title__icontains=term)|Q(notes__icontains=term)|Q(party__display_name__icontains=term))
        days={row['day'].isoformat():row['count'] for row in scoped.order_by().annotate(day=TruncDate('starts_at',tzinfo=zone())).values('day').annotate(count=Count('pk'))}
        if values.get('day'):
            day=values['day'];scoped=scoped.filter(starts_at__gte=datetime.combine(day,time.min,zone()),starts_at__lt=datetime.combine(day+timedelta(days=1),time.min,zone()))
        paginator=ClientPagination();page=paginator.paginate_queryset(scoped.order_by('starts_at','id'),request)
        response=paginator.get_paginated_response(AppointmentOutput(page,many=True,context={'request':request}).data)
        response.data.update(days=days,month=values['month'],business_timezone=str(zone()),business_date=timezone.localdate(timezone.now(),zone()).isoformat())
        return response
    @extend_schema(request=AgendaInput,responses={201:AppointmentOutput})
    def post(self,request):return Response(AppointmentOutput(save_appointment(request),context={'request':request}).data,status=201)


class AppointmentView(APIView):
    permission_classes=[IsAuthenticated]
    http_method_names=['get','patch','options']
    @extend_schema(responses={200:AppointmentOutput})
    def get(self,request,appointment_id):return Response(AppointmentOutput(get_object_or_404(items(request.user,archive=None),pk=appointment_id),context={'request':request}).data)
    @extend_schema(request=PolymorphicProxySerializer(component_name="AppointmentChange",
        serializers=[AgendaInput,CloseInput],resource_type_field_name=None),responses={200:AppointmentOutput})
    def patch(self,request,appointment_id):return Response(AppointmentOutput(save_appointment(request,appointment_id),context={'request':request}).data)


class AgendaContext(serializers.Serializer):
    parties=serializers.ListField(child=serializers.DictField())
    organizations=serializers.ListField(child=serializers.DictField())
    business_timezone=serializers.CharField()
    business_date=serializers.DateField()


class AgendaContextView(APIView):
    permission_classes=[IsAuthenticated]
    http_method_names=['get','options']
    @extend_schema(parameters=[OpenApiParameter("search",str)],responses={200:AgendaContext})
    def get(self,request):
        items(request.user)
        search = request.query_params.get("search","").strip()
        matches = []
        if 2 <= len(search) <= 200:
            matches = list(parties(request.user,True).filter(display_name__icontains=search)
                .order_by("display_name","pk").values("id","display_name","organization_id")[:20])
        return Response({'parties':matches,'organizations':list(orgs(request.user,True).values('id','name')),'business_timezone':str(zone()),'business_date':timezone.localdate(timezone.now(),zone()).isoformat()})
