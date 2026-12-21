"""Explicit target ownership. Fail closed for new, unclassified tables/routes."""

SCHEMAS = {
    "iam": "aiced_iam",
    "client_crm": "aiced_client_crm",
    "commercial": "aiced_commercial",
    "integration": "aiced_integration",
}


def table_owner(table):
    if table == "django_migrations":
        return "legacy_registry"
    if table.startswith(("identity_", "auth_")) or table in (
        "django_session",
        "django_content_type",
        "audit_auditevent",
        "audit_auditoutbox",
        "audit_auditreceipt",
    ):
        return "iam"
    if table in ("clients_opportunity","commercial_store_campaigndraft"):
        return "commercial"
    if table in (
        "clients_party",
        "clients_physicalperson",
        "clients_legalentity",
        "clients_crmprofile",
        "clients_externalidentity",
        "clients_financialaccount",
        "clients_prospect",
        "clients_prospectrevision",
        "clients_interaction",
        "clients_appointment",
        "clients_renewal",
        "clients_servicecase",
        "clients_syntheticimportprojection",
        "clients_syntheticimportjob",
        "clients_operationalpersonprojection",
        "clients_operationalcompanyprojection",
        "clients_operationalaccountprojection",
        "clients_operationalimportjob",
    ):
        return "client_crm"
    if table in (
        "ingestion_importpolicy",
        "ingestion_importbatch",
        "ingestion_stagingrow",
        "ingestion_sourcesnapshot",
        "ingestion_runtimestate",
    ):
        return "integration"
    raise ValueError(f"Unclassified table: {table}")


def route_owner(path):
    if path in ("/api/health/", "/api/schema/", "/^assets/(?P<path>.+)$",
                "/^(?!(?:api|internal)(?:/|$)).*$"):
        return "platform_contract"
    if path == "/api/audit/":
        return "iam"  # Audit bounded module, not an independent service yet.
    if path.startswith(("/api/auth/", "/api/session/", "/api/organizations/")):
        return "iam"
    if path.startswith("/api/imports/"):
        return "integration"
    if path.startswith('/api/campaigns/') or path == '/api/opportunities/' or (path.startswith("/api/clients/") and "/opportunities/" in path):
        return "commercial"
    if path.startswith(("/api/clients/", "/api/prospects/", "/api/interactions/", "/api/agenda/")):
        return "client_crm"
    raise ValueError(f"Unclassified public route: {path}")
