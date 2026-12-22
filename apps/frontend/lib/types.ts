export interface Config {
  id?: number;
  name: string;
  title_keywords: string;
  date_start?: string | null;
  description_required_keywords: string;
  workplace_types: string[];
  exclude_keywords: string[];
  state?: string;
  country?: string;
  job_types?: string[];
  preferred_keywords?: string[];
  penalty_keywords?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface Search {
  id: number;
  config: number;
  config_details?: Config;
  config_snapshot: {
    name: string;
    title_keywords: string;
    date_start: string | null;
    description_required_keywords: string;
    workplace_types: string[];
    exclude_keywords: string[];
    state?: string;
    country?: string;
    job_types?: string[];
    preferred_keywords?: string[];
    penalty_keywords?: string[];
  };
  status: 'pending' | 'running' | 'completed' | 'error';
  error_message?: string;
  created_at: string;
  started_at?: string;
  completed_at?: string;
}

export interface Vacancy {
  id: number;
  job_id: string;
  company_id: string;
  name: string;
  description: string;
  career_page_name: string;
  type: string;
  type_display?: string;
  published_date: string;
  workplace_types: string[];
  workplace_types_display?: string;
  city: string;
  state: string;
  country: string;
  job_url: string;
  viewed_at?: string;
  deleted_at?: string;
  is_viewed: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  /** Nota de aderência (0 a 100); null quando a config não tem termos de ranking */
  score?: number | null;
  matched_keywords?: string[];
  penalized_keywords?: string[];
}

export interface UnviewedUrlsResponse {
  urls: string[];
  count: number;
}

