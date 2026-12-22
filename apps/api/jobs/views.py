from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from django.utils import timezone
from django.db import transaction
from datetime import datetime
import threading
import logging

from .models import Config, Search, Vacancy, SearchVacancy
from .serializers import ConfigSerializer, SearchSerializer, VacancySerializer, VacancyListSerializer
from gupy_scraper import JobScraperService
from .utils import parse_keywords, parse_date_from_snapshot
from .ranking import score_vacancy

logger = logging.getLogger(__name__)


def run_search_task(search_id):
    """
    Executa a busca de vagas em background
    """
    try:
        search = Search.objects.get(id=search_id)
        search.status = 'running'
        search.started_at = timezone.now()
        search.save()
        
        config = search.config
        config_snapshot = search.config_snapshot
        
        # Usa o snapshot (config no momento da busca); a config viva só como fallback
        title_keywords = parse_keywords(config_snapshot.get('title_keywords') or config.title_keywords)
        description_keywords = parse_keywords(config_snapshot.get('description_required_keywords', ''))
        
        date_start_dt = parse_date_from_snapshot(config_snapshot.get('date_start'))

        logger.debug(
            "Search %s: config_id=%s títulos=%s descrição=%s date_start=%s",
            search_id, config.id, title_keywords, description_keywords, date_start_dt
        )
        
        scraper = JobScraperService(
            date_start=date_start_dt if date_start_dt else None,
            description_required_keywords=description_keywords,
            workplace_types=config_snapshot.get('workplace_types', []),
            exclude_keywords=config_snapshot.get('exclude_keywords', []),
            state=config_snapshot.get('state') or None,
            country=config_snapshot.get('country') or None,
            job_types=config_snapshot.get('job_types', [])
        )
        
        vacancies_data, stats = scraper.search_jobs(title_keywords)
        
        logger.info(f"Search {search_id}: Encontradas {len(vacancies_data)} vagas válidas")
        logger.info(f"Search {search_id}: Stats: {stats}")
        
        saved_count = 0
        with transaction.atomic():
            for vacancy_data in vacancies_data:
                defaults = {
                    'company_id': vacancy_data.get('company_id', ''),
                    'name': vacancy_data.get('name', ''),
                    'description': vacancy_data.get('description', ''),
                    'career_page_name': vacancy_data.get('career_page_name', ''),
                    'type': vacancy_data.get('type', ''),
                    'published_date': vacancy_data.get('published_date'),
                    'workplace_types': vacancy_data.get('workplace_types', []),
                    'city': vacancy_data.get('city', ''),
                    'state': vacancy_data.get('state', ''),
                    'country': vacancy_data.get('country', ''),
                    'job_url': vacancy_data.get('job_url', ''),
                }
                # get_or_create já trata a corrida com uma busca concorrente:
                # cria dentro de um savepoint e, se der IntegrityError, busca a
                # vaga que a outra busca gravou (created=False).
                vacancy, created = Vacancy.objects.get_or_create(
                    job_id=vacancy_data['job_id'],
                    defaults=defaults
                )

                SearchVacancy.objects.get_or_create(
                    search=search,
                    vacancy=vacancy
                )

                if created:
                    saved_count += 1
        
        if stats.get('erros_api'):
            search.error_message = f"{stats['erros_api']} palavra(s)-chave falharam ao consultar a API da Gupy"
        
        search.status = 'completed'
        search.completed_at = timezone.now()
        search.save()
        
        logger.info(f"Search {search_id}: Concluída. {saved_count} novas vagas salvas")
        
    except Exception as e:
        logger.error(f"Erro ao executar busca {search_id}: {str(e)}", exc_info=True)
        try:
            search = Search.objects.get(id=search_id)
            search.status = 'error'
            search.error_message = str(e)
            search.completed_at = timezone.now()
            search.save()
        except Exception as save_error:
            logger.error(f"Erro ao salvar status de erro da busca {search_id}: {str(save_error)}", exc_info=True)


class ConfigViewSet(viewsets.ModelViewSet):
    """
    ViewSet para gerenciar configurações de busca
    """
    queryset = Config.objects.all()
    serializer_class = ConfigSerializer
    permission_classes = [AllowAny]
    
    @action(detail=False, methods=['get'])
    def latest(self, request):
        """Retorna a última configuração criada"""
        latest_config = self.queryset.first()
        if latest_config:
            serializer = self.get_serializer(latest_config)
            return Response(serializer.data)
        return Response(None, status=status.HTTP_404_NOT_FOUND)
    
    @action(detail=True, methods=['get'], url_path='latest_search')
    def latest_search(self, request, pk=None):
        """Retorna a última busca de uma config específica"""
        config = self.get_object()
        latest_search = Search.objects.filter(config=config).order_by('-created_at').first()
        if latest_search:
            serializer = SearchSerializer(latest_search)
            return Response(serializer.data)
        return Response(None, status=status.HTTP_404_NOT_FOUND)


class SearchViewSet(viewsets.ModelViewSet):
    """
    ViewSet para gerenciar buscas de vagas
    """
    queryset = Search.objects.all()
    serializer_class = SearchSerializer
    permission_classes = [AllowAny]
    # Buscas são imutáveis: só criar e consultar
    http_method_names = ['get', 'post', 'head', 'options']
    
    def create(self, request, *args, **kwargs):
        """Cria uma nova busca e inicia processamento em background"""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        search = serializer.save()
        
        thread = threading.Thread(target=run_search_task, args=(search.id,))
        thread.daemon = True
        thread.start()
        
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['get'], url_path='status')
    def status(self, request, pk=None):
        """Retorna o status de uma busca específica"""
        search = self.get_object()
        serializer = self.get_serializer(search)
        return Response(serializer.data)


class VacancyViewSet(viewsets.ModelViewSet):
    """
    ViewSet para listar e gerenciar vagas
    """
    queryset = Vacancy.objects.all()
    permission_classes = [AllowAny]
    
    def get_serializer_class(self):
        if self.action == 'list':
            return VacancyListSerializer
        return VacancySerializer
    
    def get_queryset(self):
        queryset = Vacancy.objects.all()
        
        search_id = self.request.query_params.get('search_id', None)
        if search_id:
            queryset = queryset.filter(searches__id=search_id)
        
        exclude_deleted = self.request.query_params.get('exclude_deleted', 'true')
        if exclude_deleted.lower() == 'true':
            queryset = queryset.filter(deleted_at__isnull=True)
        
        job_types = parse_keywords(self.request.query_params.get('type', ''))
        if job_types:
            queryset = queryset.filter(type__in=job_types)
        
        # -id desempata vagas com a mesma data: sem ele a ordem dos empates
        # não é garantida e a paginação pode repetir ou pular vagas
        queryset = queryset.order_by('-published_date', '-id')
        
        return queryset.distinct()
    
    def _ranking_config(self):
        """Config da busca pedida em search_id; os termos de ranking vêm dela.

        Usa a config atual (não o snapshot) para que mudar a stack desejada
        reordene as vagas sem precisar rodar a busca de novo.
        """
        search_id = self.request.query_params.get('search_id')
        if not search_id:
            return None
        search = Search.objects.select_related('config').filter(id=search_id).first()
        return search.config if search else None
    
    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        
        try:
            min_score = int(request.query_params['min_score']) if request.query_params.get('min_score') else None
        except ValueError:
            return Response(
                {'error': 'min_score deve ser um número inteiro'},
                status=status.HTTP_400_BAD_REQUEST
            )
        order_by_score = request.query_params.get('ordering') == 'score'
        
        config = self._ranking_config()
        ranked = bool(config and (config.preferred_keywords or config.penalty_keywords))

        def score_all(vacancies):
            return {
                v.id: score_vacancy(v.name, v.description, config.preferred_keywords, config.penalty_keywords)
                for v in vacancies
            }

        rankings = {}
        if ranked and (min_score is not None or order_by_score):
            # filtrar/ordenar pela nota exige a nota de todas as vagas da busca
            vacancies = list(queryset)
            rankings = score_all(vacancies)
            if min_score is not None:
                vacancies = [v for v in vacancies if rankings[v.id]['score'] >= min_score]
            if order_by_score:
                # sort estável: empates seguem a ordem do queryset (data, depois id)
                vacancies.sort(key=lambda v: rankings[v.id]['score'], reverse=True)
            queryset = vacancies

        page = self.paginate_queryset(queryset)
        items = page if page is not None else queryset
        if ranked and not rankings:
            # ordem por data: basta a nota das vagas desta página
            items = list(items)
            rankings = score_all(items)

        context = self.get_serializer_context()
        context['rankings'] = rankings
        serializer = self.get_serializer(items, many=True, context=context)
        if page is not None:
            return self.get_paginated_response(serializer.data)
        return Response(serializer.data)
    
    def create(self, request, *args, **kwargs):
        return Response(
            {'error': 'Criação de vagas não permitida via API'},
            status=status.HTTP_405_METHOD_NOT_ALLOWED
        )
    
    def update(self, request, *args, **kwargs):
        return Response(
            {'error': 'Atualização de vagas não permitida via API'},
            status=status.HTTP_405_METHOD_NOT_ALLOWED
        )
    
    def destroy(self, request, *args, **kwargs):
        return Response(
            {'error': 'Use o endpoint /delete/ para soft delete'},
            status=status.HTTP_405_METHOD_NOT_ALLOWED
        )
    
    @action(detail=True, methods=['post'], url_path='view')
    def view(self, request, pk=None):
        """Marca uma vaga como vista"""
        vacancy = self.get_object()
        if not vacancy.viewed_at:
            vacancy.viewed_at = timezone.now()
            vacancy.save()
        serializer = self.get_serializer(vacancy)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'], url_path='delete')
    def delete_vacancy(self, request, pk=None):
        """Soft delete de uma vaga"""
        vacancy = self.get_object()
        if not vacancy.deleted_at:
            vacancy.deleted_at = timezone.now()
            vacancy.save()
        serializer = self.get_serializer(vacancy)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'], url_path='open-all-unviewed')
    def open_all_unviewed(self, request):
        """Retorna URLs de todas as vagas não vistas de uma search específica"""
        search_id = request.query_params.get('search_id', None)
        if not search_id:
            return Response(
                {'error': 'search_id é obrigatório'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            search = Search.objects.get(id=search_id)
        except Search.DoesNotExist:
            return Response(
                {'error': 'Search não encontrada'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        vacancies = Vacancy.objects.filter(
            searches=search,
            viewed_at__isnull=True,
            deleted_at__isnull=True
        ).values_list('job_url', flat=True)
        
        urls = list(vacancies)
        
        return Response({
            'urls': urls,
            'count': len(urls)
        })

