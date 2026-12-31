export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type MetricValueType =
  | "integer"
  | "number"
  | "decimal"
  | "percentage"
  | "currency";
export type PerformanceDirection =
  | "higher_is_better"
  | "lower_is_better"
  | "neutral";
export type ComparisonMode = "percentage" | "absolute" | "none";
export type ReportStatus = "draft" | "complete" | "published";
export type ConsolidatedReportStatus = "draft" | "published";
export type ThemePreference = "light" | "dark" | "system";
export type AppUserRole = "admin" | "member";

export type Database = {
  public: {
    Tables: {
      user_access: {
        Row: {
          user_id: string;
          role: AppUserRole;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          role?: AppUserRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          role?: AppUserRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_profiles: {
        Row: {
          user_id: string;
          display_name: string | null;
          job_title: string | null;
          avatar_url: string | null;
          theme_preference: ThemePreference;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          display_name?: string | null;
          job_title?: string | null;
          avatar_url?: string | null;
          theme_preference?: ThemePreference;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          display_name?: string | null;
          job_title?: string | null;
          avatar_url?: string | null;
          theme_preference?: ThemePreference;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      clients: {
        Row: {
          id: string;
          name: string;
          slug: string;
          logo_url: string | null;
          primary_color: string | null;
          website: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          logo_url?: string | null;
          primary_color?: string | null;
          website?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          logo_url?: string | null;
          primary_color?: string | null;
          website?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      platforms: {
        Row: {
          id: string;
          name: string;
          slug: string;
          category: string;
          is_active: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          category: string;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          category?: string;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      client_platforms: {
        Row: {
          id: string;
          client_id: string;
          platform_id: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          platform_id: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          client_id?: string;
          platform_id?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_platforms_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "client_platforms_platform_id_fkey";
            columns: ["platform_id"];
            isOneToOne: false;
            referencedRelation: "platforms";
            referencedColumns: ["id"];
          },
        ];
      };
      client_lead_sources: {
        Row: {
          id: string;
          client_id: string;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode: ComparisonMode;
          decimal_places: number;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          name: string;
          slug: string;
          value_type?: MetricValueType;
          performance_direction?: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          client_id?: string;
          name?: string;
          slug?: string;
          value_type?: MetricValueType;
          performance_direction?: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_lead_sources_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      client_lead_source_metrics: {
        Row: {
          id: string;
          client_lead_source_id: string;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode: ComparisonMode;
          decimal_places: number;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_lead_source_id: string;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          client_lead_source_id?: string;
          name?: string;
          slug?: string;
          value_type?: MetricValueType;
          performance_direction?: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_lead_source_metrics_client_lead_source_id_fkey";
            columns: ["client_lead_source_id"];
            isOneToOne: false;
            referencedRelation: "client_lead_sources";
            referencedColumns: ["id"];
          },
        ];
      };
      metric_templates: {
        Row: {
          id: string;
          platform_id: string;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode: ComparisonMode;
          decimal_places: number;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          platform_id: string;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          platform_id?: string;
          name?: string;
          slug?: string;
          value_type?: MetricValueType;
          performance_direction?: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "metric_templates_platform_id_fkey";
            columns: ["platform_id"];
            isOneToOne: false;
            referencedRelation: "platforms";
            referencedColumns: ["id"];
          },
        ];
      };
      client_metrics: {
        Row: {
          id: string;
          client_platform_id: string;
          metric_template_id: string | null;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode: ComparisonMode;
          decimal_places: number;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_platform_id: string;
          metric_template_id?: string | null;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          client_platform_id?: string;
          metric_template_id?: string | null;
          name?: string;
          slug?: string;
          value_type?: MetricValueType;
          performance_direction?: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_metrics_client_platform_id_fkey";
            columns: ["client_platform_id"];
            isOneToOne: false;
            referencedRelation: "client_platforms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "client_metrics_metric_template_id_fkey";
            columns: ["metric_template_id"];
            isOneToOne: false;
            referencedRelation: "metric_templates";
            referencedColumns: ["id"];
          },
        ];
      };
      reports: {
        Row: {
          id: string;
          client_id: string;
          client_name_snapshot: string;
          client_logo_url_snapshot: string | null;
          client_primary_color_snapshot: string | null;
          client_website_snapshot: string | null;
          allow_unpublished_previous_comparison: boolean;
          period_start: string;
          status: ReportStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          client_name_snapshot: string;
          client_logo_url_snapshot?: string | null;
          client_primary_color_snapshot?: string | null;
          client_website_snapshot?: string | null;
          allow_unpublished_previous_comparison?: boolean;
          period_start: string;
          status?: ReportStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          client_id?: string;
          client_name_snapshot?: string;
          client_logo_url_snapshot?: string | null;
          client_primary_color_snapshot?: string | null;
          client_website_snapshot?: string | null;
          allow_unpublished_previous_comparison?: boolean;
          period_start?: string;
          status?: ReportStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      consolidated_reports: {
        Row: {
          id: string;
          client_id: string;
          title: string;
          status: ConsolidatedReportStatus;
          client_name_snapshot: string;
          client_logo_url_snapshot: string | null;
          client_primary_color_snapshot: string | null;
          client_website_snapshot: string | null;
          published_payload: Json | null;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          title: string;
          status?: ConsolidatedReportStatus;
          client_name_snapshot: string;
          client_logo_url_snapshot?: string | null;
          client_primary_color_snapshot?: string | null;
          client_website_snapshot?: string | null;
          published_payload?: Json | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          client_id?: string;
          title?: string;
          status?: ConsolidatedReportStatus;
          client_name_snapshot?: string;
          client_logo_url_snapshot?: string | null;
          client_primary_color_snapshot?: string | null;
          client_website_snapshot?: string | null;
          published_payload?: Json | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "consolidated_reports_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      consolidated_report_items: {
        Row: {
          consolidated_report_id: string;
          report_id: string;
          client_id: string;
          created_at: string;
        };
        Insert: {
          consolidated_report_id: string;
          report_id: string;
          client_id: string;
          created_at?: string;
        };
        Update: {
          consolidated_report_id?: string;
          report_id?: string;
          client_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "consolidated_report_items_consolidated_report_client_fkey";
            columns: ["consolidated_report_id", "client_id"];
            isOneToOne: false;
            referencedRelation: "consolidated_reports";
            referencedColumns: ["id", "client_id"];
          },
          {
            foreignKeyName: "consolidated_report_items_report_client_fkey";
            columns: ["report_id", "client_id"];
            isOneToOne: false;
            referencedRelation: "reports";
            referencedColumns: ["id", "client_id"];
          },
        ];
      };
      consolidated_report_public_links: {
        Row: {
          id: string;
          consolidated_report_id: string;
          token: string;
          is_active: boolean;
          expires_at: string | null;
          created_at: string;
          updated_at: string;
          revoked_at: string | null;
        };
        Insert: {
          id?: string;
          consolidated_report_id: string;
          token: string;
          is_active?: boolean;
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
          revoked_at?: string | null;
        };
        Update: {
          id?: string;
          consolidated_report_id?: string;
          token?: string;
          is_active?: boolean;
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
          revoked_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "consolidated_report_public_links_consolidated_report_id_fkey";
            columns: ["consolidated_report_id"];
            isOneToOne: true;
            referencedRelation: "consolidated_reports";
            referencedColumns: ["id"];
          },
        ];
      };
      report_platforms: {
        Row: {
          id: string;
          report_id: string;
          client_id: string;
          client_platform_id: string | null;
          platform_id: string | null;
          platform_name: string;
          platform_slug: string;
          category: string;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          report_id: string;
          client_id?: string;
          client_platform_id?: string | null;
          platform_id?: string | null;
          platform_name: string;
          platform_slug: string;
          category: string;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          report_id?: string;
          client_id?: string;
          client_platform_id?: string | null;
          platform_id?: string | null;
          platform_name?: string;
          platform_slug?: string;
          category?: string;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_platforms_report_client_fkey";
            columns: ["report_id", "client_id"];
            isOneToOne: false;
            referencedRelation: "reports";
            referencedColumns: ["id", "client_id"];
          },
          {
            foreignKeyName: "report_platforms_client_platform_owner_fkey";
            columns: ["client_platform_id", "client_id"];
            isOneToOne: false;
            referencedRelation: "client_platforms";
            referencedColumns: ["id", "client_id"];
          },
          {
            foreignKeyName: "report_platforms_platform_id_fkey";
            columns: ["platform_id"];
            isOneToOne: false;
            referencedRelation: "platforms";
            referencedColumns: ["id"];
          },
        ];
      };
      report_metrics: {
        Row: {
          id: string;
          report_platform_id: string;
          client_id: string;
          client_platform_id: string | null;
          client_metric_id: string | null;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode: ComparisonMode;
          decimal_places: number;
          sort_order: number;
          value: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          report_platform_id: string;
          client_id?: string;
          client_platform_id?: string | null;
          client_metric_id?: string | null;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          value?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          report_platform_id?: string;
          client_id?: string;
          client_platform_id?: string | null;
          client_metric_id?: string | null;
          name?: string;
          slug?: string;
          value_type?: MetricValueType;
          performance_direction?: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          value?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_metrics_parent_platform_fkey";
            columns: ["report_platform_id", "client_id"];
            isOneToOne: false;
            referencedRelation: "report_platforms";
            referencedColumns: ["id", "client_id"];
          },
          {
            foreignKeyName: "report_metrics_parent_platform_snapshot_fkey";
            columns: ["report_platform_id", "client_platform_id"];
            isOneToOne: false;
            referencedRelation: "report_platforms";
            referencedColumns: ["id", "client_platform_id"];
          },
          {
            foreignKeyName: "report_metrics_client_metric_platform_fkey";
            columns: ["client_metric_id", "client_platform_id"];
            isOneToOne: false;
            referencedRelation: "client_metrics";
            referencedColumns: ["id", "client_platform_id"];
          },
        ];
      };
      report_lead_sources: {
        Row: {
          id: string;
          report_id: string;
          client_id: string;
          client_lead_source_id: string | null;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode: ComparisonMode;
          decimal_places: number;
          sort_order: number;
          value: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          report_id: string;
          client_id?: string;
          client_lead_source_id?: string | null;
          name: string;
          slug: string;
          value_type?: MetricValueType;
          performance_direction?: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          value?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          report_id?: string;
          client_id?: string;
          client_lead_source_id?: string | null;
          name?: string;
          slug?: string;
          value_type?: MetricValueType;
          performance_direction?: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          value?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_lead_sources_report_client_fkey";
            columns: ["report_id", "client_id"];
            isOneToOne: false;
            referencedRelation: "reports";
            referencedColumns: ["id", "client_id"];
          },
          {
            foreignKeyName: "report_lead_sources_client_source_owner_fkey";
            columns: ["client_lead_source_id", "client_id"];
            isOneToOne: false;
            referencedRelation: "client_lead_sources";
            referencedColumns: ["id", "client_id"];
          },
        ];
      };
      report_lead_source_metrics: {
        Row: {
          id: string;
          report_lead_source_id: string;
          client_id: string;
          client_lead_source_id: string | null;
          client_lead_source_metric_id: string | null;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode: ComparisonMode;
          decimal_places: number;
          sort_order: number;
          value: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          report_lead_source_id: string;
          client_id?: string;
          client_lead_source_id?: string | null;
          client_lead_source_metric_id?: string | null;
          name: string;
          slug: string;
          value_type: MetricValueType;
          performance_direction: PerformanceDirection;
          comparison_mode: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          value?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          report_lead_source_id?: string;
          client_id?: string;
          client_lead_source_id?: string | null;
          client_lead_source_metric_id?: string | null;
          name?: string;
          slug?: string;
          value_type?: MetricValueType;
          performance_direction?: PerformanceDirection;
          comparison_mode?: ComparisonMode;
          decimal_places?: number;
          sort_order?: number;
          value?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_lead_source_metrics_parent_source_fkey";
            columns: ["report_lead_source_id", "client_id"];
            isOneToOne: false;
            referencedRelation: "report_lead_sources";
            referencedColumns: ["id", "client_id"];
          },
          {
            foreignKeyName: "report_lead_source_metrics_parent_source_snapshot_fkey";
            columns: ["report_lead_source_id", "client_lead_source_id"];
            isOneToOne: false;
            referencedRelation: "report_lead_sources";
            referencedColumns: ["id", "client_lead_source_id"];
          },
          {
            foreignKeyName: "report_lead_source_metrics_client_metric_source_fkey";
            columns: ["client_lead_source_metric_id", "client_lead_source_id"];
            isOneToOne: false;
            referencedRelation: "client_lead_source_metrics";
            referencedColumns: ["id", "client_lead_source_id"];
          },
        ];
      };
      report_public_links: {
        Row: {
          id: string;
          report_id: string;
          token: string;
          is_active: boolean;
          expires_at: string | null;
          created_at: string;
          updated_at: string;
          revoked_at: string | null;
        };
        Insert: {
          id?: string;
          report_id: string;
          token: string;
          is_active?: boolean;
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
          revoked_at?: string | null;
        };
        Update: {
          id?: string;
          report_id?: string;
          token?: string;
          is_active?: boolean;
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
          revoked_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "report_public_links_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: true;
            referencedRelation: "reports";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      check_report_deletion_eligibility: {
        Args: { p_record_type: string; p_record_id: string };
        Returns: string;
      };
      delete_report_if_eligible: {
        Args: { p_record_type: string; p_record_id: string };
        Returns: string;
      };
      check_client_deletion_eligibility: {
        Args: { p_client_id: string };
        Returns: string;
      };
      delete_client_if_eligible: {
        Args: { p_client_id: string };
        Returns: {
          deletion_status: string;
          cleanup_job_id: string | null;
          object_path: string | null;
        }[];
      };
      get_pending_client_logo_cleanup_jobs: {
        Args: Record<PropertyKey, never>;
        Returns: {
          job_id: string;
          object_path: string;
          attempts: number;
        }[];
      };
      finish_client_logo_cleanup_job: {
        Args: { p_job_id: string; p_failure_code?: string | null };
        Returns: boolean;
      };
      save_client_details: {
        Args: {
          p_client_id: string;
          p_create: boolean;
          p_name: string;
          p_slug_base: string;
          p_website: string | null;
          p_primary_color: string | null;
          p_is_active: boolean;
          p_platform_ids: string[];
          p_new_logo_path: string | null;
          p_remove_logo: boolean;
        };
        Returns: string | null;
      };
      create_client_lead_source: {
        Args: { p_client_id: string; p_name: string; p_slug_base: string };
        Returns: string;
      };
      create_monthly_report: {
        Args: { p_client_id: string; p_period_start: string };
        Returns: string;
      };
      save_report_values: {
        Args: {
          p_report_id: string;
          p_metrics: Json;
          p_lead_sources: Json;
          p_mark_complete?: boolean;
        };
        Returns: Json;
      };
      publish_report: {
        Args: { p_report_id: string; p_token: string };
        Returns: Json;
      };
      unpublish_report: {
        Args: { p_report_id: string };
        Returns: Json;
      };
      regenerate_report_public_link: {
        Args: { p_report_id: string; p_token: string };
        Returns: Json;
      };
      get_public_report_payload: {
        Args: { p_token: string };
        Returns: Json;
      };
      get_public_consolidated_report_payload: {
        Args: { p_token: string };
        Returns: Json | null;
      };
      create_consolidated_report_draft: {
        Args: { p_client_id: string; p_title: string; p_report_ids: string[] };
        Returns: string;
      };
      update_consolidated_report_draft: {
        Args: {
          p_consolidated_report_id: string;
          p_title: string;
          p_report_ids: string[];
        };
        Returns: string;
      };
      publish_consolidated_report: {
        Args: { p_consolidated_report_id: string; p_token: string };
        Returns: Json;
      };
      unpublish_consolidated_report: {
        Args: { p_consolidated_report_id: string };
        Returns: Json;
      };
      regenerate_consolidated_report_public_link: {
        Args: { p_consolidated_report_id: string; p_token: string };
        Returns: Json;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
