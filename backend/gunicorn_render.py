"""Render single-service lifecycle; DB advisory locking selects one sync runner."""


def post_worker_init(worker):
    from django.conf import settings
    if settings.AICED_LOCAL_IMPORT_SYNC:
        from clients.local_import_source import check_configuration
        from clients.operational_worker import start
        check_configuration()
        worker.aiced_import_sync = start()
        worker.log.info('Published-import synchronization started (single database).')


def worker_exit(server, worker):
    running = getattr(worker, 'aiced_import_sync', None)
    if running:
        stop, thread = running
        stop.set()
        thread.join(timeout=10)
