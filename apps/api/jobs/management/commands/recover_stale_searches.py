from django.core.management.base import BaseCommand
from django.utils import timezone

from jobs.models import Search


class Command(BaseCommand):
    help = (
        "Marca como erro as buscas presas em 'pending'/'running'. "
        "A busca roda em uma thread; se o servidor reinicia, ela morre e a "
        "busca nunca termina."
    )

    def handle(self, *args, **options):
        count = Search.objects.filter(status__in=['pending', 'running']).update(
            status='error',
            error_message='Interrompida (servidor reiniciado)',
            completed_at=timezone.now(),
        )
        self.stdout.write(f"{count} busca(s) órfã(s) marcada(s) como erro")
