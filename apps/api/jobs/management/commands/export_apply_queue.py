import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from jobs.apply_queue import build_apply_queue
from jobs.models import Search, Vacancy


class Command(BaseCommand):
    help = (
        "Gera a fila de vagas (apply-queue.json) que a skill gupy-apply lê. "
        "Sem --output, o JSON sai no stdout. O formato está em "
        ".claude/skills/gupy-apply/references/apply-queue.md."
    )

    def add_arguments(self, parser):
        parser.add_argument('--search-id', type=int, required=True, help='Id da busca')
        parser.add_argument('--min-score', type=int, help='Nota mínima de aderência (0 a 100)')
        parser.add_argument('--ids', help='Ids das vagas escolhidas, separados por vírgula (ex.: 1,2,3)')
        parser.add_argument('--limit', type=int, help='Máximo de vagas no arquivo')
        parser.add_argument('--output', help='Caminho do arquivo de saída (padrão: stdout)')
        parser.add_argument('--no-description', action='store_true', help='Não inclui a descrição das vagas')
        parser.add_argument(
            '--review',
            choices=['sim', 'nao'],
            help='Grava options.review_before_submit na fila (ausente: não grava)',
        )

    def handle(self, *args, **options):
        search_id = options['search_id']
        try:
            search = Search.objects.select_related('config').get(id=search_id)
        except Search.DoesNotExist:
            raise CommandError(f"Busca {search_id} não existe")

        if options['limit'] is not None and options['limit'] < 1:
            raise CommandError("--limit precisa ser 1 ou mais")
        if options['min_score'] is not None and not 0 <= options['min_score'] <= 100:
            raise CommandError("--min-score precisa estar entre 0 e 100")

        selected_ids = None
        if options['ids']:
            selected_ids = set()
            for item in options['ids'].split(','):
                item = item.strip()
                if not item:
                    continue
                try:
                    selected_ids.add(int(item))
                except ValueError:
                    raise CommandError(f"Id de vaga inválido em --ids: {item!r}")

        vacancies = (
            Vacancy.objects.filter(searches__id=search_id, deleted_at__isnull=True)
            .distinct()
            .order_by('-published_date', '-id')
        )
        if selected_ids is not None:
            vacancies = vacancies.filter(id__in=selected_ids)
            found = set(vacancies.values_list('id', flat=True))
            for missing in sorted(selected_ids - found):
                self.stderr.write(f"Aviso: vaga {missing} não está na busca {search_id} (ou foi excluída)")
            if options['min_score'] is not None:
                self.stderr.write("Aviso: a nota mínima não corta vaga selecionada com --ids")

        review = {'sim': True, 'nao': False}.get(options['review'])
        queue = build_apply_queue(
            search,
            vacancies,
            selected_ids=selected_ids,
            min_score=options['min_score'],
            limit=options['limit'],
            include_description=not options['no_description'],
            review_before_submit=review,
        )
        payload = json.dumps(queue, ensure_ascii=False, indent=2)

        if options['output']:
            path = Path(options['output'])
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(payload, encoding='utf-8')
            self.stderr.write(f"{len(queue['jobs'])} vaga(s) em {path}")
        else:
            self.stdout.write(payload)
