from io import StringIO

from django.core.management import call_command
from django.test import TestCase

from jobs.models import Config, Search


class RecoverStaleSearchesTest(TestCase):
    def setUp(self):
        self.config = Config.objects.create(title_keywords='python')

    def _search(self, status):
        return Search.objects.create(
            config=self.config, config_snapshot={}, status=status
        )

    def test_marks_pending_and_running_as_error(self):
        pending = self._search('pending')
        running = self._search('running')

        out = StringIO()
        call_command('recover_stale_searches', stdout=out)

        for search in (pending, running):
            search.refresh_from_db()
            self.assertEqual(search.status, 'error')
            self.assertIn('reiniciado', search.error_message)
            self.assertIsNotNone(search.completed_at)
        self.assertIn('2 busca(s)', out.getvalue())

    def test_keeps_finished_searches(self):
        completed = self._search('completed')
        errored = self._search('error')

        call_command('recover_stale_searches', stdout=StringIO())

        completed.refresh_from_db()
        errored.refresh_from_db()
        self.assertEqual(completed.status, 'completed')
        self.assertEqual(errored.status, 'error')
        self.assertIsNone(errored.error_message)
