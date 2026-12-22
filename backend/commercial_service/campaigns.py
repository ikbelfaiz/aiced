"""Creator-scoped planning. No customer targeting, messaging or financial execution."""
from uuid import UUID
from zoneinfo import ZoneInfo
from django.conf import settings
from django.db import transaction
from django.db.models import Q,F,Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied,ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from core.admission import barrier
from commercial.campaign_contract import ACTION_TYPES, STATES, CampaignInput,CampaignOutput,CampaignFilters
from commercial_store.models import CampaignDraft,ActorRef
from internal_api.client import ServiceUnavailable
from .access import principal
from .gate import admit
from .journal import record
from .pipeline import PipelinePagination,database_fail_closed
from .views import Conflict


def metadata():
    zone=settings.COMMERCIAL_TIME_ZONE
    return {'business_timezone':zone,'business_date':timezone.now().astimezone(ZoneInfo(zone)).date().isoformat()}


def permissions(data,write=False):
    """IAM decides active membership/grants. These objects reference no Client data.

    Assigned grants permit only one's own preparation; no team ownership or
    customer targeting rule is inferred from either scope.
    """
    try:
        viewed=set();managed=set();names={}
        for org in data['organizations']:
            ident=UUID(org['id'])
            if not isinstance(org['name'],str) or not 0<len(org['name'])<=160:raise ValueError()
            names[ident]=org['name']
        for row in data['grants']:
            org=UUID(row['organization_id']);UUID(row['membership_id'])
            if org not in names or row['scope'] not in ['assigned','organization']:raise ValueError()
            if row['capability']=='opportunities.view':viewed.add(org)
            if row['capability']=='opportunities.manage':managed.add(org)
    except (KeyError,TypeError,ValueError,AttributeError):raise ServiceUnavailable()
    if not viewed:raise PermissionDenied()
    return (viewed & managed if write else viewed),viewed & managed,names


def visible(actor,orgs):
    return CampaignDraft.objects.filter(creator_id=actor.pk,organization_id__in=orgs).select_related("creator")


def counts(items):
    return items.aggregate(**{key:Count("pk",filter=Q(status=key)) for key in STATES})


def children(item):
    return item.actions.filter(creator_id=item.creator_id,organization_id=item.organization_id,kind="action")


def output(item,managed,progress=None):
    item.can_edit=item.organization_id in managed and item.status in ("planned","ongoing")
    item.can_track = bool(settings.CAMPAIGN_MILESTONES and item.can_edit and item.parent_id
                          and item.kind == "action" and item.status == "ongoing")
    item.progress={}
    if item.kind=="campaign" and item.status!="draft":
        item.progress=counts(children(item)) if progress is None else progress.get(item.pk,dict.fromkeys(STATES,0))
    return CampaignOutput(item).data


def apply_plan(item, values, parent, actor):
    creating=item._state.adding
    milestone=values.pop("milestone",None)
    transition=values.pop("transition",None)
    reason=values.pop("reason","")
    if item.status not in ("planned","ongoing"):
        raise ValidationError("Cette fiche est en lecture seule.")
    if parent and parent.status not in ("planned","ongoing"):
        raise ValidationError("La campagne n’est pas ouverte.")
    if milestone:
        if not settings.CAMPAIGN_MILESTONES:
            raise PermissionDenied()
        if creating or transition or values or reason or item.kind != "action" or not parent:
            raise ValidationError("Sélectionnez une action rattachée à une campagne.")
        if item.status != "ongoing" or parent.status != "ongoing":
            raise ValidationError("La campagne et l’action doivent être en cours.")
        recorded = {entry["event"] for entry in item.history}
        if milestone in recorded:
            raise ValidationError("Cette étape est déjà enregistrée.")
        if milestone == "response" and "contact" not in recorded:
            raise ValidationError("Enregistrez d’abord le contact.")
    elif transition:
        if creating or values:
            raise ValidationError("Enregistrez les modifications avant de changer le statut.")
        if transition=="start" and item.status!="planned":
            raise ValidationError("Activité déjà démarrée.")
        if transition=="complete" and item.status!="ongoing":
            raise ValidationError("Démarrez cette activité avant de la terminer.")
        if transition=="cancel" and not reason:
            raise ValidationError("Précisez le motif d’annulation.")
        if transition!="cancel" and parent and parent.status!="ongoing":
            raise ValidationError("Démarrez d’abord la campagne.")
        if transition!="start" and item.kind=="campaign" and children(item).filter(status__in=["planned","ongoing"]).exists():
            raise ValidationError("Terminez ou annulez les actions ouvertes avant la clôture.")
        item.status={"start":"ongoing","complete":"completed","cancel":"cancelled"}[transition]
    else:
        if reason or not values:
            raise ValidationError("Modification invalide.")
        for key,value in values.items():
            setattr(item,key,value)
        if item.planned_start and item.planned_end and item.planned_end<item.planned_start:
            raise ValidationError({"planned_end":"La fin doit être postérieure ou égale au début."})
        if item.kind=="action":
            if item.category not in ACTION_TYPES or not item.planned_end or not item.objective:
                raise ValidationError("Indiquez le type, l’objectif et l’échéance de l’action.")
            if item.targeting_notes:
                raise ValidationError("Le ciblage est indisponible.")
    item.history.append(dict(at=timezone.now().isoformat(),actor=actor.username,status=item.status,
        event=milestone or transition or ("create" if creating else "edit"),reason=reason))


class CampaignBase(APIView):
    permission_classes=[IsAuthenticated]
    def actor(self,request,write=False):
        admit();barrier()  # IAM admission through local transaction/required audit
        actor,data=principal(request.user.credentials)
        if actor.pk!=request.user.pk:raise ServiceUnavailable()
        orgs,managed,names=permissions(data,write)
        return actor,orgs,managed,names


class CampaignContextView(CampaignBase):
    http_method_names=['get','options']
    @database_fail_closed
    @transaction.atomic
    def get(self,request):
        actor,orgs,managed,names=self.actor(request)
        return Response({**metadata(),'organizations':[{'id':str(i),'name':names[i]} for i in sorted(managed,key=str)]})


class CampaignsView(CampaignBase):
    http_method_names=['get','post','options']
    @database_fail_closed
    @transaction.atomic
    def get(self,request):
        actor,orgs,managed,_=self.actor(request)
        filters=CampaignFilters(data=request.query_params);filters.is_valid(raise_exception=True)
        values=filters.validated_data;items=visible(actor,orgs)
        kind=values.get("kind","campaign")
        items=items.filter(status="draft") if kind=="archive" else items.filter(kind=kind).exclude(status="draft")
        if "parent_id" in values:
            items=items.filter(parent_id=values["parent_id"])
        if values.get('search'):
            term=values['search'];items=items.filter(Q(name__icontains=term)|Q(description__icontains=term)|Q(targeting_notes__icontains=term)|Q(objective__icontains=term)|Q(category__icontains=term))
        totals=counts(items)
        if "status" in values:
            items=items.filter(status=values["status"])
        ordering=values.get('ordering','-updated_at');field=F(ordering.lstrip('-'))
        items=items.order_by(field.desc(nulls_last=True) if ordering.startswith('-') else field.asc(nulls_last=True),'id')
        paginator=PipelinePagination();page=paginator.paginate_queryset(items,request)
        progress={}
        if kind=="campaign" and page:
            linked=visible(actor,orgs).filter(kind="action",parent_id__in=[row.pk for row in page],
                                              organization_id=F("parent__organization_id"))
            for row in linked.order_by().values("parent_id","status").annotate(total=Count("id")):
                progress.setdefault(row["parent_id"],dict.fromkeys(STATES,0))[row["status"]]=row["total"]
        response=paginator.get_paginated_response([output(item,managed,progress) for item in page])
        response.data.update(metadata(),totals=totals)
        self.fresh(request,actor,orgs,managed=managed)
        return response

    def fresh(self,request,actor,orgs,write=False,managed=None):
        current,data=principal(request.user.credentials)
        current_orgs,current_managed,_=permissions(data,write)
        if current.pk!=actor.pk or current_orgs!=orgs or (managed is not None and current_managed!=managed):raise ServiceUnavailable()

    def post(self,request):return self.save(request)

    @database_fail_closed
    @transaction.atomic
    def save(self,request,campaign_id=None):
        actor,orgs,managed,_=self.actor(request,write=True)
        schema=CampaignInput(data=request.data,partial=campaign_id is not None);schema.is_valid(raise_exception=True)
        values=dict(schema.validated_data)
        parent=None
        if campaign_id:
            if {"organization_id","kind","parent_id"} & values.keys():
                raise ValidationError("Organisation, nature et rattachement immuables.")
            candidate=get_object_or_404(visible(actor,orgs),pk=campaign_id)
            org=candidate.organization_id
            parent_id=candidate.parent_id
        else:
            org=values.pop("organization_id")
            if org not in orgs:raise PermissionDenied()
            parent_id=values.pop("parent_id",None)
            if parent_id and values.get("kind")!="action":
                raise ValidationError("Seule une action peut être rattachée à une campagne.")
        # Lock the parent before every linked write so closure cannot race a new task.
        locked=visible(actor,[org]).select_for_update(of=("self",))
        if parent_id:
            parent=get_object_or_404(locked,pk=parent_id,kind="campaign")
        if campaign_id:
            item=get_object_or_404(locked,pk=campaign_id)
            if values.pop('version',None)!=item.version:raise Conflict()
        else:
            if 'version' in values:raise ValidationError({'version':'Interdite à la création.'})
            if not values.get('name'):raise ValidationError({'name':'Ce champ est obligatoire.'})
            creator,_=ActorRef.objects.get_or_create(pk=actor.pk,defaults={'username':actor.username})
            item=CampaignDraft(organization_id=org,creator=creator,parent=parent,kind=values.pop("kind","campaign"))
        apply_plan(item,values,parent,actor)
        if campaign_id:item.version+=1
        self.fresh(request,actor,orgs,write=True)
        item.save()
        # Retain the signed Commercial audit code accepted by IAM. History carries the actual transition.
        if record('commercial.campaign_draft_saved',actor=actor,organization_id=item.organization_id,target_id=item.pk,request=request) is None:
            raise RuntimeError('Required campaign audit missing')
        return Response(output(item,managed),status=200 if campaign_id else 201)


class CampaignDetailView(CampaignsView):
    http_method_names=['get','patch','options']
    @database_fail_closed
    @transaction.atomic
    def get(self,request,campaign_id):
        actor,orgs,managed,_=self.actor(request)
        item=get_object_or_404(visible(actor,orgs),pk=campaign_id)
        self.fresh(request,actor,orgs,managed=managed)
        return Response(output(item,managed))
    def patch(self,request,campaign_id):return self.save(request,campaign_id)
