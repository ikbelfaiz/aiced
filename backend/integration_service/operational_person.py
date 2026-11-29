"""Private, bounded reader for published physical-person observations."""
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from core.serializers import StrictSerializer
from internal_api.base import PrivateView
from internal_api.contracts import Credentials
from ingestion.operational_reader import published_people, discovery, page


class DiscoveryInput(StrictSerializer):
    offset = serializers.IntegerField(min_value=0, max_value=100000, default=0)


class PageInput(StrictSerializer):
    organization_id = serializers.UUIDField()
    batch_id = serializers.UUIDField()
    offset = serializers.IntegerField(min_value=0, max_value=50000)


class StatusInput(StrictSerializer):
    credentials = Credentials()
    actor_id = serializers.UUIDField()
    organization_id = serializers.UUIDField()
    batch_id = serializers.UUIDField()


class OperationalPersonDiscovery(PrivateView):
    audience = 'integration'

    def post(self, request):
        if self.service != 'client_crm':
            raise PermissionDenied()
        data = self.validated(DiscoveryInput, request)
        offset = data['offset']
        return Response(discovery(offset))


class OperationalPersonPage(PrivateView):
    audience = 'integration'

    def post(self, request):
        if self.service != 'client_crm':
            raise PermissionDenied()
        data = self.validated(PageInput, request)
        return Response(page(data['organization_id'], data['batch_id'], data['offset']))


class OperationalPersonStatusAccess(PrivateView):
    audience = 'integration'

    def post(self, request):
        if self.service != 'client_crm':
            raise PermissionDenied()
        data = self.validated(StatusInput, request)
        from integration_store.models import ActorRef
        from .access import RemoteAccess
        actor = ActorRef(pk=data['actor_id'])
        actor.credentials = data['credentials']
        RemoteAccess().authorize(actor, data['organization_id'])
        batch = get_object_or_404(published_people(), pk=data['batch_id'], organization_id=data['organization_id'])
        return Response({'actor_id': str(actor.pk), 'organization_id': str(batch.organization_id), 'batch_id': str(batch.pk)})
