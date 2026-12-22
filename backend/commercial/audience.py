"""C5 development contract. No CRM lookup, persistence or messaging."""
from dataclasses import dataclass
from datetime import datetime
from typing import Callable
from uuid import UUID


@dataclass(frozen=True)
class Selection:
    organization: UUID
    segment_version: str
    selected_at: datetime
    parties: tuple[UUID, ...]


def review_audience(selection: Selection, *, organization: UUID, segment_version: str,
                    now: datetime, visible: Callable[[UUID], bool],
                    eligible: Callable[[UUID], bool], allowed_contact: Callable[[UUID], bool]) -> Selection:
    """Re-evaluate distinct parties using current checks scoped to the actor and channel.

    The caller supplies trusted, server-side predicates. A failed check never
    yields a partial selection. Re-run before any subsequent use.
    """
    if (not isinstance(organization, UUID) or selection.organization != organization
            or not segment_version.strip() or selection.segment_version != segment_version
            or now.utcoffset() is None or selection.selected_at.utcoffset() is None
            or selection.selected_at > now):
        raise ValueError("Sélection indisponible ou périmée.")
    if any(not isinstance(key, UUID) for key in selection.parties):
        raise ValueError("Référence AICED invalide.")
    members = tuple(key for key in dict.fromkeys(selection.parties)
                    if visible(key) is True and eligible(key) is True and allowed_contact(key) is True)
    return Selection(organization, segment_version, selection.selected_at, members)


@dataclass(frozen=True)
class CampaignScope:
    organization: UUID
    actor: UUID
    campaign: UUID
    channel: str


@dataclass(frozen=True)
class Preview:
    scope: CampaignScope
    selection: Selection
    needs_review: bool


def preview(source: Selection | Preview, *, scope: CampaignScope,
            authorized: Callable[[CampaignScope], bool], **checks) -> Preview:
    """Use only trusted in-memory snapshots and checks bound to the current scope."""
    if (not all(isinstance(key, UUID) for key in (scope.organization, scope.actor, scope.campaign))
            or not scope.channel.strip() or scope.organization != checks["organization"]
            or (isinstance(source, Preview) and source.scope != scope)
            or authorized(scope) is not True):
        raise PermissionError("Aperçu non autorisé.")
    previous = source.selection if isinstance(source, Preview) else source
    current = review_audience(previous, **checks)
    changed = isinstance(source, Preview) and (source.needs_review or current != previous)
    return Preview(scope, current, changed)


if __name__ == "__main__":
    import argparse
    from datetime import timezone

    parser = argparse.ArgumentParser(description="Aperçu C5 sur données synthétiques uniquement.")
    parser.add_argument("--revoquer", action="store_true", help="Simuler une révocation après sélection.")
    args = parser.parse_args()
    org, first, second, third, fourth = (UUID(int=n) for n in range(1, 6))
    clock = datetime.now(timezone.utc)
    demo = Selection(org, "demo-v1", clock, (first, first, second, third, fourth))
    scope = {first, second, third, fourth}
    preferences = {first:True, second:False, fourth:True}
    checks = dict(organization=org, segment_version=demo.segment_version, now=clock,
                  visible=scope.__contains__, eligible=lambda party:party != fourth,
                  allowed_contact=preferences.get)
    scope_demo = CampaignScope(org, UUID(int=6), UUID(int=7), "demo")
    checks.update(scope=scope_demo, authorized=lambda context: context == scope_demo)
    initial = preview(demo, **checks)
    if args.revoquer:
        scope.remove(first)
    final = preview(initial, **checks)
    print("Simulation C5 · aucun envoi")
    print(f"{len(demo.parties)} lignes · {len(set(demo.parties))} personnes distinctes")
    print(f"Après sélection : {len(initial.selection.parties)} · Après vérification : {len(final.selection.parties)}")
