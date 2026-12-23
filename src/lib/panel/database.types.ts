// Generado desde Supabase (generate_typescript_types). No lo edites a mano: vuelve a generarlo.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      ai_proposals: {
        Row: {
          capture_id: string | null;
          confidence: number | null;
          content: NonNullable<Json>;
          created_at: string;
          created_by: string | null;
          id: string;
          model: string | null;
          prompt_version: string | null;
          proposal_type: string;
          publication_id: string | null;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          source_id: string | null;
          status: Database["public"]["Enums"]["proposal_status"];
          uncertainty_notes: string | null;
          updated_at: string;
          verified_on: string | null;
        };
        ComputedFields: never;
        Insert: {
          capture_id?: string | null;
          confidence?: number | null;
          content: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          model?: string | null;
          prompt_version?: string | null;
          proposal_type: string;
          publication_id?: string | null;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          source_id?: string | null;
          status?: Database["public"]["Enums"]["proposal_status"];
          uncertainty_notes?: string | null;
          updated_at?: string;
          verified_on?: string | null;
        };
        Update: {
          capture_id?: string | null;
          confidence?: number | null;
          content?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          model?: string | null;
          prompt_version?: string | null;
          proposal_type?: string;
          publication_id?: string | null;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          source_id?: string | null;
          status?: Database["public"]["Enums"]["proposal_status"];
          uncertainty_notes?: string | null;
          updated_at?: string;
          verified_on?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ai_proposals_capture_id_fkey";
            columns: ["capture_id"];
            isOneToOne: false;
            referencedRelation: "source_captures";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_proposals_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_proposals_publication_id_fkey";
            columns: ["publication_id"];
            isOneToOne: false;
            referencedRelation: "publications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_proposals_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_proposals_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          changes: NonNullable<Json>;
          created_at: string;
          entity: string;
          entity_id: string;
          id: number;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          changes?: NonNullable<Json>;
          created_at?: string;
          entity: string;
          entity_id: string;
          id?: never;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          changes?: NonNullable<Json>;
          created_at?: string;
          entity?: string;
          entity_id?: string;
          id?: never;
        };
        Relationships: [];
      };
      business_contacts: {
        Row: {
          name: string;
          phone: string;
          place_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          name: string;
          phone: string;
          place_id: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          phone?: string;
          place_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_contacts_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: true;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
        ];
      };
      business_promotions: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          created_at: string;
          created_by: string | null;
          details: string | null;
          ends_on: string;
          id: string;
          is_demo: boolean;
          label: string;
          offer: string | null;
          on_home: boolean;
          place_id: string;
          position: number | null;
          published_at: string | null;
          slug: string;
          starts_on: string;
          status: Database["public"]["Enums"]["editorial_status"];
          tier: string;
          title: string;
          updated_at: string;
          verification: Database["public"]["Enums"]["verification_level"];
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          details?: string | null;
          ends_on: string;
          id?: string;
          is_demo?: boolean;
          label?: string;
          offer?: string | null;
          on_home?: boolean;
          place_id: string;
          position?: number | null;
          published_at?: string | null;
          slug: string;
          starts_on: string;
          status?: Database["public"]["Enums"]["editorial_status"];
          tier?: string;
          title: string;
          updated_at?: string;
          verification?: Database["public"]["Enums"]["verification_level"];
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          details?: string | null;
          ends_on?: string;
          id?: string;
          is_demo?: boolean;
          label?: string;
          offer?: string | null;
          on_home?: boolean;
          place_id?: string;
          position?: number | null;
          published_at?: string | null;
          slug?: string;
          starts_on?: string;
          status?: Database["public"]["Enums"]["editorial_status"];
          tier?: string;
          title?: string;
          updated_at?: string;
          verification?: Database["public"]["Enums"]["verification_level"];
        };
        Relationships: [
          {
            foreignKeyName: "business_promotions_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_promotions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_promotions_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          accepts_reports: boolean;
          created_at: string;
          description: string;
          group_name: string;
          icon: string;
          id: string;
          is_active: boolean;
          position: number;
          report_priority: number;
          short_title: string;
          slug: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accepts_reports?: boolean;
          created_at?: string;
          description: string;
          group_name: string;
          icon: string;
          id?: string;
          is_active?: boolean;
          position?: number;
          report_priority?: number;
          short_title: string;
          slug: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          accepts_reports?: boolean;
          created_at?: string;
          description?: string;
          group_name?: string;
          icon?: string;
          id?: string;
          is_active?: boolean;
          position?: number;
          report_priority?: number;
          short_title?: string;
          slug?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      citizen_report_contacts: {
        Row: {
          created_at: string;
          email: string | null;
          name: string | null;
          phone: string | null;
          report_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          name?: string | null;
          phone?: string | null;
          report_id: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          name?: string | null;
          phone?: string | null;
          report_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "citizen_report_contacts_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: true;
            referencedRelation: "citizen_reports";
            referencedColumns: ["id"];
          },
        ];
      };
      citizen_report_images: {
        Row: {
          byte_size: number;
          client_file_id: string;
          created_at: string;
          height: number;
          id: string;
          mime_type: string;
          received_bytes: number;
          report_id: string;
          review_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          sha256: string;
          status: Database["public"]["Enums"]["report_image_status"];
          storage_path: string;
          stored_at: string | null;
          updated_at: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          byte_size: number;
          client_file_id: string;
          created_at?: string;
          height: number;
          id?: string;
          mime_type?: string;
          received_bytes: number;
          report_id: string;
          review_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          sha256: string;
          status?: Database["public"]["Enums"]["report_image_status"];
          storage_path: string;
          stored_at?: string | null;
          updated_at?: string;
          width: number;
        };
        Update: {
          byte_size?: number;
          client_file_id?: string;
          created_at?: string;
          height?: number;
          id?: string;
          mime_type?: string;
          received_bytes?: number;
          report_id?: string;
          review_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          sha256?: string;
          status?: Database["public"]["Enums"]["report_image_status"];
          storage_path?: string;
          stored_at?: string | null;
          updated_at?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: "citizen_report_images_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "citizen_reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "citizen_report_images_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      citizen_reports: {
        Row: {
          assigned_to: string | null;
          awaiting_info: boolean;
          category_id: string;
          client_token: string;
          content_url: string | null;
          created_at: string;
          description: string;
          details: Json | null;
          district_id: string;
          duplicate_of: string | null;
          id: string;
          is_test: boolean;
          kind: string;
          latitude: number | null;
          longitude: number | null;
          occurred_at: string | null;
          priority: number;
          privacy_accepted_at: string;
          public_event_at: string | null;
          public_latitude: number | null;
          public_longitude: number | null;
          public_place: string | null;
          public_response: string | null;
          public_slug: string | null;
          public_summary: string | null;
          public_title: string | null;
          public_updated_at: string | null;
          published_at: string | null;
          referred_at: string | null;
          referred_to: string | null;
          resolved_at: string | null;
          road_closure_id: string | null;
          status: Database["public"]["Enums"]["report_status"];
          street_reference: string;
          topic: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          awaiting_info?: boolean;
          category_id: string;
          client_token: string;
          content_url?: string | null;
          created_at?: string;
          description: string;
          details?: Json | null;
          district_id: string;
          duplicate_of?: string | null;
          id?: string;
          is_test?: boolean;
          kind?: string;
          latitude?: number | null;
          longitude?: number | null;
          occurred_at?: string | null;
          priority: number;
          privacy_accepted_at?: string;
          public_event_at?: string | null;
          public_latitude?: number | null;
          public_longitude?: number | null;
          public_place?: string | null;
          public_response?: string | null;
          public_slug?: string | null;
          public_summary?: string | null;
          public_title?: string | null;
          public_updated_at?: string | null;
          published_at?: string | null;
          referred_at?: string | null;
          referred_to?: string | null;
          resolved_at?: string | null;
          road_closure_id?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          street_reference: string;
          topic?: string | null;
          updated_at?: string;
        };
        Update: {
          assigned_to?: string | null;
          awaiting_info?: boolean;
          category_id?: string;
          client_token?: string;
          content_url?: string | null;
          created_at?: string;
          description?: string;
          details?: Json | null;
          district_id?: string;
          duplicate_of?: string | null;
          id?: string;
          is_test?: boolean;
          kind?: string;
          latitude?: number | null;
          longitude?: number | null;
          occurred_at?: string | null;
          priority?: number;
          privacy_accepted_at?: string;
          public_event_at?: string | null;
          public_latitude?: number | null;
          public_longitude?: number | null;
          public_place?: string | null;
          public_response?: string | null;
          public_slug?: string | null;
          public_summary?: string | null;
          public_title?: string | null;
          public_updated_at?: string | null;
          published_at?: string | null;
          referred_at?: string | null;
          referred_to?: string | null;
          resolved_at?: string | null;
          road_closure_id?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          street_reference?: string;
          topic?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "citizen_reports_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "citizen_reports_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "citizen_reports_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "citizen_reports_duplicate_of_fkey";
            columns: ["duplicate_of"];
            isOneToOne: false;
            referencedRelation: "citizen_reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "citizen_reports_road_closure_id_fkey";
            columns: ["road_closure_id"];
            isOneToOne: false;
            referencedRelation: "road_closures";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "citizen_reports_topic_fkey";
            columns: ["topic"];
            isOneToOne: false;
            referencedRelation: "report_topics";
            referencedColumns: ["slug"];
          },
        ];
      };
      contact_messages: {
        Row: {
          client_token: string;
          created_at: string;
          email: string;
          id: string;
          message: string;
          name: string;
          privacy_accepted_at: string;
          status: string;
          topic: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          client_token: string;
          created_at?: string;
          email: string;
          id?: string;
          message: string;
          name: string;
          privacy_accepted_at?: string;
          status?: string;
          topic: string;
          updated_at?: string;
        };
        Update: {
          client_token?: string;
          created_at?: string;
          email?: string;
          id?: string;
          message?: string;
          name?: string;
          privacy_accepted_at?: string;
          status?: string;
          topic?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      cultural_groups: {
        Row: {
          alt_name: string | null;
          approved_at: string | null;
          approved_by: string | null;
          brotherhood: string | null;
          change_note: string | null;
          confirmation: string;
          consulted_on: string | null;
          created_at: string;
          created_by: string | null;
          district_id: string | null;
          featured_position: number | null;
          group_type: string;
          history: string;
          id: string;
          image_alt: string | null;
          image_credit: string | null;
          image_license: string | null;
          image_source_url: string | null;
          image_url: string | null;
          is_christmas: boolean;
          is_demo: boolean;
          is_negritos: boolean;
          name: string;
          neighborhood: string | null;
          organizer: string | null;
          period_label: string | null;
          place_id: string | null;
          public_contact: string | null;
          published_at: string | null;
          reference_urls: string[];
          responsible_authorized: boolean;
          responsible_name: string | null;
          review_note: string | null;
          slug: string;
          social_urls: string[];
          source_id: string | null;
          source_url: string | null;
          status: Database["public"]["Enums"]["editorial_status"];
          summary: string;
          tradition: string | null;
          updated_at: string;
          verification: Database["public"]["Enums"]["verification_level"];
          verified_on: string | null;
          video_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          alt_name?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          brotherhood?: string | null;
          change_note?: string | null;
          confirmation?: string;
          consulted_on?: string | null;
          created_at?: string;
          created_by?: string | null;
          district_id?: string | null;
          featured_position?: number | null;
          group_type?: string;
          history?: string;
          id?: string;
          image_alt?: string | null;
          image_credit?: string | null;
          image_license?: string | null;
          image_source_url?: string | null;
          image_url?: string | null;
          is_christmas?: boolean;
          is_demo?: boolean;
          is_negritos?: boolean;
          name: string;
          neighborhood?: string | null;
          organizer?: string | null;
          period_label?: string | null;
          place_id?: string | null;
          public_contact?: string | null;
          published_at?: string | null;
          reference_urls?: string[];
          responsible_authorized?: boolean;
          responsible_name?: string | null;
          review_note?: string | null;
          slug: string;
          social_urls?: string[];
          source_id?: string | null;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary: string;
          tradition?: string | null;
          updated_at?: string;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
          video_url?: string | null;
        };
        Update: {
          alt_name?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          brotherhood?: string | null;
          change_note?: string | null;
          confirmation?: string;
          consulted_on?: string | null;
          created_at?: string;
          created_by?: string | null;
          district_id?: string | null;
          featured_position?: number | null;
          group_type?: string;
          history?: string;
          id?: string;
          image_alt?: string | null;
          image_credit?: string | null;
          image_license?: string | null;
          image_source_url?: string | null;
          image_url?: string | null;
          is_christmas?: boolean;
          is_demo?: boolean;
          is_negritos?: boolean;
          name?: string;
          neighborhood?: string | null;
          organizer?: string | null;
          period_label?: string | null;
          place_id?: string | null;
          public_contact?: string | null;
          published_at?: string | null;
          reference_urls?: string[];
          responsible_authorized?: boolean;
          responsible_name?: string | null;
          review_note?: string | null;
          slug?: string;
          social_urls?: string[];
          source_id?: string | null;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary?: string;
          tradition?: string | null;
          updated_at?: string;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
          video_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cultural_groups_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cultural_groups_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cultural_groups_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cultural_groups_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cultural_groups_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      cultural_media: {
        Row: {
          alt_text: string | null;
          author: string | null;
          created_at: string;
          created_by: string | null;
          group_id: string | null;
          id: string;
          is_official: boolean;
          kind: string;
          license: string | null;
          license_url: string | null;
          position: number;
          publication_id: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          source_url: string | null;
          status: string;
          title: string;
          updated_at: string;
          url: string;
          youtube_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          alt_text?: string | null;
          author?: string | null;
          created_at?: string;
          created_by?: string | null;
          group_id?: string | null;
          id?: string;
          is_official?: boolean;
          kind: string;
          license?: string | null;
          license_url?: string | null;
          position?: number;
          publication_id?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          source_url?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
          url: string;
          youtube_id?: string | null;
        };
        Update: {
          alt_text?: string | null;
          author?: string | null;
          created_at?: string;
          created_by?: string | null;
          group_id?: string | null;
          id?: string;
          is_official?: boolean;
          kind?: string;
          license?: string | null;
          license_url?: string | null;
          position?: number;
          publication_id?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          source_url?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
          url?: string;
          youtube_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cultural_media_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cultural_media_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "cultural_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cultural_media_publication_id_fkey";
            columns: ["publication_id"];
            isOneToOne: false;
            referencedRelation: "publications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cultural_media_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      districts: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          position: number;
          province_id: string | null;
          slug: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          position?: number;
          province_id?: string | null;
          slug: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          position?: number;
          province_id?: string | null;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "districts_province_id_fkey";
            columns: ["province_id"];
            isOneToOne: false;
            referencedRelation: "provinces";
            referencedColumns: ["id"];
          },
        ];
      };
      events: {
        Row: {
          all_day: boolean;
          approved_at: string | null;
          approved_by: string | null;
          audience: string | null;
          category_id: string | null;
          change_note: string | null;
          confirmation: string;
          created_at: string;
          created_by: string | null;
          description: string;
          district_id: string | null;
          end_latitude: number | null;
          end_longitude: number | null;
          end_point: string | null;
          ends_at: string | null;
          event_type: string;
          group_id: string | null;
          health_theme: string | null;
          id: string;
          image_alt: string | null;
          image_credit: string | null;
          image_url: string | null;
          is_demo: boolean;
          location_source: string | null;
          location_verified_on: string | null;
          organizer: string | null;
          place_id: string | null;
          public_contact: string | null;
          publication_id: string | null;
          published_at: string | null;
          requirements: string | null;
          review_note: string | null;
          route_path: Json | null;
          route_stops: string[];
          schedule_note: string | null;
          slug: string;
          source_id: string | null;
          source_url: string | null;
          start_latitude: number | null;
          start_longitude: number | null;
          start_point: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["editorial_status"];
          summary: string;
          timezone: string;
          title: string;
          updated_at: string;
          venue_name: string | null;
          verification: Database["public"]["Enums"]["verification_level"];
          verified_on: string | null;
          video_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          all_day?: boolean;
          approved_at?: string | null;
          approved_by?: string | null;
          audience?: string | null;
          category_id?: string | null;
          change_note?: string | null;
          confirmation?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          district_id?: string | null;
          end_latitude?: number | null;
          end_longitude?: number | null;
          end_point?: string | null;
          ends_at?: string | null;
          event_type?: string;
          group_id?: string | null;
          health_theme?: string | null;
          id?: string;
          image_alt?: string | null;
          image_credit?: string | null;
          image_url?: string | null;
          is_demo?: boolean;
          location_source?: string | null;
          location_verified_on?: string | null;
          organizer?: string | null;
          place_id?: string | null;
          public_contact?: string | null;
          publication_id?: string | null;
          published_at?: string | null;
          requirements?: string | null;
          review_note?: string | null;
          route_path?: Json | null;
          route_stops?: string[];
          schedule_note?: string | null;
          slug: string;
          source_id?: string | null;
          source_url?: string | null;
          start_latitude?: number | null;
          start_longitude?: number | null;
          start_point?: string | null;
          starts_at: string;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary: string;
          timezone?: string;
          title: string;
          updated_at?: string;
          venue_name?: string | null;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
          video_url?: string | null;
        };
        Update: {
          all_day?: boolean;
          approved_at?: string | null;
          approved_by?: string | null;
          audience?: string | null;
          category_id?: string | null;
          change_note?: string | null;
          confirmation?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          district_id?: string | null;
          end_latitude?: number | null;
          end_longitude?: number | null;
          end_point?: string | null;
          ends_at?: string | null;
          event_type?: string;
          group_id?: string | null;
          health_theme?: string | null;
          id?: string;
          image_alt?: string | null;
          image_credit?: string | null;
          image_url?: string | null;
          is_demo?: boolean;
          location_source?: string | null;
          location_verified_on?: string | null;
          organizer?: string | null;
          place_id?: string | null;
          public_contact?: string | null;
          publication_id?: string | null;
          published_at?: string | null;
          requirements?: string | null;
          review_note?: string | null;
          route_path?: Json | null;
          route_stops?: string[];
          schedule_note?: string | null;
          slug?: string;
          source_id?: string | null;
          source_url?: string | null;
          start_latitude?: number | null;
          start_longitude?: number | null;
          start_point?: string | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary?: string;
          timezone?: string;
          title?: string;
          updated_at?: string;
          venue_name?: string | null;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
          video_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "events_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "cultural_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_publication_id_fkey";
            columns: ["publication_id"];
            isOneToOne: false;
            referencedRelation: "publications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      job_history: {
        Row: {
          action: string;
          actor_id: string | null;
          changed: string[];
          checks: string[];
          created_at: string;
          id: number;
          job_id: string;
          note: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          changed?: string[];
          checks?: string[];
          created_at?: string;
          id?: never;
          job_id: string;
          note?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          changed?: string[];
          checks?: string[];
          created_at?: string;
          id?: never;
          job_id?: string;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "job_history_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_history_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "job_opportunities";
            referencedColumns: ["id"];
          },
        ];
      };
      job_opportunities: {
        Row: {
          application_url: string;
          approved_at: string | null;
          approved_by: string | null;
          capture_id: string | null;
          closes_at: string | null;
          closes_on: string | null;
          closes_time: string | null;
          contract_type: string | null;
          created_at: string;
          created_by: string | null;
          district_id: string | null;
          education: string | null;
          employer: string;
          experience: string | null;
          expired_at: string | null;
          external_id: string | null;
          featured_position: number | null;
          id: string;
          is_demo: boolean;
          kind: string;
          modality: string | null;
          posted_on: string | null;
          published_at: string | null;
          requirements: string[];
          reviewed_at: string | null;
          reviewed_by: string | null;
          salary: string | null;
          sector: string;
          slug: string;
          source_id: string;
          source_url: string;
          status: Database["public"]["Enums"]["editorial_status"];
          summary: string;
          title: string;
          updated_at: string;
          vacancies: number | null;
          verification: Database["public"]["Enums"]["verification_level"];
          verified_on: string | null;
          validity: string | null;
        };
        ComputedFields: "validity";
        Insert: {
          application_url: string;
          approved_at?: string | null;
          approved_by?: string | null;
          capture_id?: string | null;
          closes_at?: string | null;
          closes_on?: string | null;
          closes_time?: string | null;
          contract_type?: string | null;
          created_at?: string;
          created_by?: string | null;
          district_id?: string | null;
          education?: string | null;
          employer: string;
          experience?: string | null;
          expired_at?: string | null;
          external_id?: string | null;
          featured_position?: number | null;
          id?: string;
          is_demo?: boolean;
          kind: string;
          modality?: string | null;
          posted_on?: string | null;
          published_at?: string | null;
          requirements?: string[];
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          salary?: string | null;
          sector: string;
          slug: string;
          source_id: string;
          source_url: string;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary: string;
          title: string;
          updated_at?: string;
          vacancies?: number | null;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
        };
        Update: {
          application_url?: string;
          approved_at?: string | null;
          approved_by?: string | null;
          capture_id?: string | null;
          closes_at?: string | null;
          closes_on?: string | null;
          closes_time?: string | null;
          contract_type?: string | null;
          created_at?: string;
          created_by?: string | null;
          district_id?: string | null;
          education?: string | null;
          employer?: string;
          experience?: string | null;
          expired_at?: string | null;
          external_id?: string | null;
          featured_position?: number | null;
          id?: string;
          is_demo?: boolean;
          kind?: string;
          modality?: string | null;
          posted_on?: string | null;
          published_at?: string | null;
          requirements?: string[];
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          salary?: string | null;
          sector?: string;
          slug?: string;
          source_id?: string;
          source_url?: string;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary?: string;
          title?: string;
          updated_at?: string;
          vacancies?: number | null;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "job_opportunities_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_opportunities_capture_id_fkey";
            columns: ["capture_id"];
            isOneToOne: true;
            referencedRelation: "source_captures";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_opportunities_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_opportunities_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_opportunities_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_opportunities_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      job_reports: {
        Row: {
          client_token: string;
          created_at: string;
          detail: string | null;
          id: string;
          job_id: string;
          reason: string;
          resolved_at: string | null;
          resolved_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          client_token: string;
          created_at?: string;
          detail?: string | null;
          id?: string;
          job_id: string;
          reason: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
        };
        Update: {
          client_token?: string;
          created_at?: string;
          detail?: string | null;
          id?: string;
          job_id?: string;
          reason?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "job_reports_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "job_opportunities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_reports_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      place_internal: {
        Row: {
          import_ref: string | null;
          pending_notes: string | null;
          place_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          import_ref?: string | null;
          pending_notes?: string | null;
          place_id: string;
          updated_at?: string;
        };
        Update: {
          import_ref?: string | null;
          pending_notes?: string | null;
          place_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "place_internal_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: true;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
        ];
      };
      place_media: {
        Row: {
          alt_text: string | null;
          author: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          is_official: boolean;
          kind: string;
          license: string | null;
          license_url: string | null;
          place_id: string;
          position: number;
          reviewed_at: string | null;
          reviewed_by: string | null;
          source_url: string | null;
          status: string;
          title: string;
          updated_at: string;
          url: string;
          youtube_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          alt_text?: string | null;
          author?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_official?: boolean;
          kind: string;
          license?: string | null;
          license_url?: string | null;
          place_id: string;
          position?: number;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          source_url?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
          url: string;
          youtube_id?: string | null;
        };
        Update: {
          alt_text?: string | null;
          author?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_official?: boolean;
          kind?: string;
          license?: string | null;
          license_url?: string | null;
          place_id?: string;
          position?: number;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          source_url?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
          url?: string;
          youtube_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "place_media_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "place_media_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "place_media_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      place_sources: {
        Row: {
          checked_on: string;
          created_at: string;
          created_by: string | null;
          id: string;
          is_official: boolean;
          place_id: string;
          source_id: string | null;
          title: string;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          checked_on?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_official?: boolean;
          place_id: string;
          source_id?: string | null;
          title: string;
          url: string;
        };
        Update: {
          checked_on?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_official?: boolean;
          place_id?: string;
          source_id?: string | null;
          title?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "place_sources_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "place_sources_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "place_sources_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      places: {
        Row: {
          address: string | null;
          approved_at: string | null;
          approved_by: string | null;
          best_season: string | null;
          business_mode: string | null;
          business_type: string | null;
          created_at: string;
          created_by: string | null;
          description: string;
          difficulty: string | null;
          district_id: string;
          education_kind: string | null;
          email: string | null;
          facility_category: string | null;
          facility_code: string | null;
          facility_type: string | null;
          featured_position: number | null;
          fees: string | null;
          how_to_get_there: string | null;
          id: string;
          institution_type: string | null;
          is_demo: boolean;
          latitude: number | null;
          locality: string | null;
          location_source: string | null;
          location_verified_on: string | null;
          longitude: number | null;
          name: string;
          official_url: string | null;
          opening_hours: string | null;
          operator: string | null;
          phone: string | null;
          place_type: string;
          practical_checked_on: string | null;
          practical_source_url: string | null;
          published_at: string | null;
          safety_notes: string | null;
          services: string[];
          slug: string;
          social_url: string | null;
          source_id: string | null;
          source_url: string | null;
          status: Database["public"]["Enums"]["editorial_status"];
          summary: string | null;
          topics: string[];
          transport_kind: string | null;
          updated_at: string;
          verification: Database["public"]["Enums"]["verification_level"];
          verified_on: string | null;
          verified_via: string | null;
          visit_duration: string | null;
          whatsapp: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          best_season?: string | null;
          business_mode?: string | null;
          business_type?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          difficulty?: string | null;
          district_id: string;
          education_kind?: string | null;
          email?: string | null;
          facility_category?: string | null;
          facility_code?: string | null;
          facility_type?: string | null;
          featured_position?: number | null;
          fees?: string | null;
          how_to_get_there?: string | null;
          id?: string;
          institution_type?: string | null;
          is_demo?: boolean;
          latitude?: number | null;
          locality?: string | null;
          location_source?: string | null;
          location_verified_on?: string | null;
          longitude?: number | null;
          name: string;
          official_url?: string | null;
          opening_hours?: string | null;
          operator?: string | null;
          phone?: string | null;
          place_type?: string;
          practical_checked_on?: string | null;
          practical_source_url?: string | null;
          published_at?: string | null;
          safety_notes?: string | null;
          services?: string[];
          slug: string;
          social_url?: string | null;
          source_id?: string | null;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary?: string | null;
          topics?: string[];
          transport_kind?: string | null;
          updated_at?: string;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
          verified_via?: string | null;
          visit_duration?: string | null;
          whatsapp?: string | null;
        };
        Update: {
          address?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          best_season?: string | null;
          business_mode?: string | null;
          business_type?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          difficulty?: string | null;
          district_id?: string;
          education_kind?: string | null;
          email?: string | null;
          facility_category?: string | null;
          facility_code?: string | null;
          facility_type?: string | null;
          featured_position?: number | null;
          fees?: string | null;
          how_to_get_there?: string | null;
          id?: string;
          institution_type?: string | null;
          is_demo?: boolean;
          latitude?: number | null;
          locality?: string | null;
          location_source?: string | null;
          location_verified_on?: string | null;
          longitude?: number | null;
          name?: string;
          official_url?: string | null;
          opening_hours?: string | null;
          operator?: string | null;
          phone?: string | null;
          place_type?: string;
          practical_checked_on?: string | null;
          practical_source_url?: string | null;
          published_at?: string | null;
          safety_notes?: string | null;
          services?: string[];
          slug?: string;
          social_url?: string | null;
          source_id?: string | null;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary?: string | null;
          topics?: string[];
          transport_kind?: string | null;
          updated_at?: string;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
          verified_via?: string | null;
          visit_duration?: string | null;
          whatsapp?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "places_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "places_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "places_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "places_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name: string;
          id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      provinces: {
        Row: {
          created_at: string;
          department: string;
          id: string;
          name: string;
          position: number;
          slug: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          department?: string;
          id?: string;
          name: string;
          position?: number;
          slug: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          department?: string;
          id?: string;
          name?: string;
          position?: number;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      publication_revisions: {
        Row: {
          body: string;
          correction_note: string | null;
          created_at: string;
          edited_by: string | null;
          id: string;
          publication_id: string;
          revision_number: number;
          source_id: string | null;
          source_url: string | null;
          status: Database["public"]["Enums"]["editorial_status"];
          summary: string;
          title: string;
          update_note: string | null;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          correction_note?: string | null;
          created_at?: string;
          edited_by?: string | null;
          id?: string;
          publication_id: string;
          revision_number: number;
          source_id?: string | null;
          source_url?: string | null;
          status: Database["public"]["Enums"]["editorial_status"];
          summary: string;
          title: string;
          update_note?: string | null;
        };
        Update: {
          body?: string;
          correction_note?: string | null;
          created_at?: string;
          edited_by?: string | null;
          id?: string;
          publication_id?: string;
          revision_number?: number;
          source_id?: string | null;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary?: string;
          title?: string;
          update_note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "publication_revisions_edited_by_fkey";
            columns: ["edited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "publication_revisions_publication_id_fkey";
            columns: ["publication_id"];
            isOneToOne: false;
            referencedRelation: "publications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "publication_revisions_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      publications: {
        Row: {
          advice: string | null;
          affected_area: string | null;
          alert_level: string | null;
          alert_state: string | null;
          alert_type: string | null;
          amount: number | null;
          amount_kind: string | null;
          approved_at: string | null;
          approved_by: string | null;
          beneficiaries: string | null;
          body: string;
          byline: string | null;
          category_id: string;
          cause: string | null;
          checked_at: string | null;
          close_condition: string | null;
          closed_at: string | null;
          consulted_on: string | null;
          contractor: string | null;
          corrected_at: string | null;
          correction_note: string | null;
          created_at: string;
          created_by: string | null;
          detour: string | null;
          district_id: string | null;
          documents: string[] | null;
          due_on: string | null;
          edited_at: string | null;
          event_id: string | null;
          executing_unit: string | null;
          expires_at: string | null;
          featured_position: number | null;
          id: string;
          incident_type: string | null;
          institution: string | null;
          investment_code: string | null;
          is_demo: boolean;
          issued_at: string | null;
          kind: Database["public"]["Enums"]["publication_kind"];
          latitude: number | null;
          level_basis: string | null;
          location_source: string | null;
          location_verified_on: string | null;
          longitude: number | null;
          occurred_at: string | null;
          origin: string;
          place_id: string | null;
          power_state: string | null;
          power_type: string | null;
          progress: number | null;
          progress_on: string | null;
          published_at: string | null;
          report_id: string | null;
          restores_at: string | null;
          review_checks: string[];
          review_note: string | null;
          road_name: string | null;
          road_scope: string | null;
          road_state: string | null;
          route_path: Json | null;
          seo_description: string | null;
          seo_title: string | null;
          slug: string;
          source_id: string | null;
          source_text: string | null;
          source_url: string | null;
          status: Database["public"]["Enums"]["editorial_status"];
          summary: string;
          tags: string[];
          title: string;
          update_note: string | null;
          updated_at: string;
          verification: Database["public"]["Enums"]["verification_level"];
          verified_on: string | null;
          work_site: string | null;
          work_state: string | null;
          work_type: string | null;
        };
        ComputedFields: never;
        Insert: {
          advice?: string | null;
          affected_area?: string | null;
          alert_level?: string | null;
          alert_state?: string | null;
          alert_type?: string | null;
          amount?: number | null;
          amount_kind?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          beneficiaries?: string | null;
          body?: string;
          byline?: string | null;
          category_id: string;
          cause?: string | null;
          checked_at?: string | null;
          close_condition?: string | null;
          closed_at?: string | null;
          consulted_on?: string | null;
          contractor?: string | null;
          corrected_at?: string | null;
          correction_note?: string | null;
          created_at?: string;
          created_by?: string | null;
          detour?: string | null;
          district_id?: string | null;
          documents?: string[] | null;
          due_on?: string | null;
          edited_at?: string | null;
          event_id?: string | null;
          executing_unit?: string | null;
          expires_at?: string | null;
          featured_position?: number | null;
          id?: string;
          incident_type?: string | null;
          institution?: string | null;
          investment_code?: string | null;
          is_demo?: boolean;
          issued_at?: string | null;
          kind?: Database["public"]["Enums"]["publication_kind"];
          latitude?: number | null;
          level_basis?: string | null;
          location_source?: string | null;
          location_verified_on?: string | null;
          longitude?: number | null;
          occurred_at?: string | null;
          origin?: string;
          place_id?: string | null;
          power_state?: string | null;
          power_type?: string | null;
          progress?: number | null;
          progress_on?: string | null;
          published_at?: string | null;
          report_id?: string | null;
          restores_at?: string | null;
          review_checks?: string[];
          review_note?: string | null;
          road_name?: string | null;
          road_scope?: string | null;
          road_state?: string | null;
          route_path?: Json | null;
          seo_description?: string | null;
          seo_title?: string | null;
          slug: string;
          source_id?: string | null;
          source_text?: string | null;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary: string;
          tags?: string[];
          title: string;
          update_note?: string | null;
          updated_at?: string;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
          work_site?: string | null;
          work_state?: string | null;
          work_type?: string | null;
        };
        Update: {
          advice?: string | null;
          affected_area?: string | null;
          alert_level?: string | null;
          alert_state?: string | null;
          alert_type?: string | null;
          amount?: number | null;
          amount_kind?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          beneficiaries?: string | null;
          body?: string;
          byline?: string | null;
          category_id?: string;
          cause?: string | null;
          checked_at?: string | null;
          close_condition?: string | null;
          closed_at?: string | null;
          consulted_on?: string | null;
          contractor?: string | null;
          corrected_at?: string | null;
          correction_note?: string | null;
          created_at?: string;
          created_by?: string | null;
          detour?: string | null;
          district_id?: string | null;
          documents?: string[] | null;
          due_on?: string | null;
          edited_at?: string | null;
          event_id?: string | null;
          executing_unit?: string | null;
          expires_at?: string | null;
          featured_position?: number | null;
          id?: string;
          incident_type?: string | null;
          institution?: string | null;
          investment_code?: string | null;
          is_demo?: boolean;
          issued_at?: string | null;
          kind?: Database["public"]["Enums"]["publication_kind"];
          latitude?: number | null;
          level_basis?: string | null;
          location_source?: string | null;
          location_verified_on?: string | null;
          longitude?: number | null;
          occurred_at?: string | null;
          origin?: string;
          place_id?: string | null;
          power_state?: string | null;
          power_type?: string | null;
          progress?: number | null;
          progress_on?: string | null;
          published_at?: string | null;
          report_id?: string | null;
          restores_at?: string | null;
          review_checks?: string[];
          review_note?: string | null;
          road_name?: string | null;
          road_scope?: string | null;
          road_state?: string | null;
          route_path?: Json | null;
          seo_description?: string | null;
          seo_title?: string | null;
          slug?: string;
          source_id?: string | null;
          source_text?: string | null;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["editorial_status"];
          summary?: string;
          tags?: string[];
          title?: string;
          update_note?: string | null;
          updated_at?: string;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
          work_site?: string | null;
          work_state?: string | null;
          work_type?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "publications_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "publications_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "publications_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "publications_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "publications_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "publications_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "publications_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "citizen_reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "publications_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      report_messages: {
        Row: {
          author_id: string | null;
          body: string;
          created_at: string;
          from_team: boolean;
          id: string;
          report_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          created_at?: string;
          from_team: boolean;
          id?: string;
          report_id: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          created_at?: string;
          from_team?: boolean;
          id?: string;
          report_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_messages_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "report_messages_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "citizen_reports";
            referencedColumns: ["id"];
          },
        ];
      };
      report_reviews: {
        Row: {
          action: Database["public"]["Enums"]["review_action"];
          comment: string | null;
          created_at: string;
          details: NonNullable<Json>;
          evidence: string | null;
          id: string;
          new_expires_at: string | null;
          new_status: string | null;
          previous_expires_at: string | null;
          previous_status: string | null;
          reason: string;
          report_id: string | null;
          reviewer_id: string | null;
          road_closure_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: Database["public"]["Enums"]["review_action"];
          comment?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          evidence?: string | null;
          id?: string;
          new_expires_at?: string | null;
          new_status?: string | null;
          previous_expires_at?: string | null;
          previous_status?: string | null;
          reason: string;
          report_id?: string | null;
          reviewer_id?: string | null;
          road_closure_id?: string | null;
        };
        Update: {
          action?: Database["public"]["Enums"]["review_action"];
          comment?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          evidence?: string | null;
          id?: string;
          new_expires_at?: string | null;
          new_status?: string | null;
          previous_expires_at?: string | null;
          previous_status?: string | null;
          reason?: string;
          report_id?: string | null;
          reviewer_id?: string | null;
          road_closure_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "report_reviews_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "citizen_reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "report_reviews_reviewer_id_fkey";
            columns: ["reviewer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "report_reviews_road_closure_id_fkey";
            columns: ["road_closure_id"];
            isOneToOne: false;
            referencedRelation: "road_closures";
            referencedColumns: ["id"];
          },
        ];
      };
      report_topics: {
        Row: {
          category_id: string;
          is_active: boolean;
          kind: string;
          label: string;
          position: number;
          priority: number;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          is_active?: boolean;
          kind: string;
          label: string;
          position?: number;
          priority?: number;
          slug: string;
        };
        Update: {
          category_id?: string;
          is_active?: boolean;
          kind?: string;
          label?: string;
          position?: number;
          priority?: number;
          slug?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_topics_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      road_closures: {
        Row: {
          created_at: string;
          district_id: string;
          expires_at: string;
          id: string;
          latitude: number | null;
          longitude: number | null;
          origin: string;
          reason: string;
          source_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["closure_status"];
          street: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          district_id: string;
          expires_at?: string;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          origin?: string;
          reason: string;
          source_id?: string | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["closure_status"];
          street: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          district_id?: string;
          expires_at?: string;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          origin?: string;
          reason?: string;
          source_id?: string | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["closure_status"];
          street?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "road_closures_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "road_closures_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      roles: {
        Row: {
          code: string;
          description: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          description: string;
          name: string;
        };
        Update: {
          code?: string;
          description?: string;
          name?: string;
        };
        Relationships: [];
      };
      services: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          audience: string | null;
          authorization_ref: string | null;
          category_id: string;
          closes_at: string | null;
          cost: string | null;
          coverage: string | null;
          created_at: string;
          created_by: string | null;
          destination: string | null;
          district_id: string | null;
          duration: string | null;
          education_level: string | null;
          education_type: string | null;
          email: string | null;
          id: string;
          is_demo: boolean;
          modality: string | null;
          name: string;
          opens_at: string | null;
          operator: string | null;
          origin: string | null;
          phone: string | null;
          place_id: string | null;
          procedure_topic: string | null;
          published_at: string | null;
          requirements: string[];
          schedule: string | null;
          slug: string;
          source_id: string | null;
          source_url: string | null;
          status: Database["public"]["Enums"]["editorial_status"];
          steps: string[];
          stops: string[];
          summary: string;
          transport_type: string | null;
          updated_at: string;
          venue: string | null;
          verification: Database["public"]["Enums"]["verification_level"];
          verified_on: string | null;
          website_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          audience?: string | null;
          authorization_ref?: string | null;
          category_id: string;
          closes_at?: string | null;
          cost?: string | null;
          coverage?: string | null;
          created_at?: string;
          created_by?: string | null;
          destination?: string | null;
          district_id?: string | null;
          duration?: string | null;
          education_level?: string | null;
          education_type?: string | null;
          email?: string | null;
          id?: string;
          is_demo?: boolean;
          modality?: string | null;
          name: string;
          opens_at?: string | null;
          operator?: string | null;
          origin?: string | null;
          phone?: string | null;
          place_id?: string | null;
          procedure_topic?: string | null;
          published_at?: string | null;
          requirements?: string[];
          schedule?: string | null;
          slug: string;
          source_id?: string | null;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["editorial_status"];
          steps?: string[];
          stops?: string[];
          summary: string;
          transport_type?: string | null;
          updated_at?: string;
          venue?: string | null;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
          website_url?: string | null;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          audience?: string | null;
          authorization_ref?: string | null;
          category_id?: string;
          closes_at?: string | null;
          cost?: string | null;
          coverage?: string | null;
          created_at?: string;
          created_by?: string | null;
          destination?: string | null;
          district_id?: string | null;
          duration?: string | null;
          education_level?: string | null;
          education_type?: string | null;
          email?: string | null;
          id?: string;
          is_demo?: boolean;
          modality?: string | null;
          name?: string;
          opens_at?: string | null;
          operator?: string | null;
          origin?: string | null;
          phone?: string | null;
          place_id?: string | null;
          procedure_topic?: string | null;
          published_at?: string | null;
          requirements?: string[];
          schedule?: string | null;
          slug?: string;
          source_id?: string | null;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["editorial_status"];
          steps?: string[];
          stops?: string[];
          summary?: string;
          transport_type?: string | null;
          updated_at?: string;
          venue?: string | null;
          verification?: Database["public"]["Enums"]["verification_level"];
          verified_on?: string | null;
          website_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "services_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "services_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "services_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "services_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "services_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "services_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      source_captures: {
        Row: {
          attempt: number;
          content_hash: string | null;
          created_at: string;
          created_by: string | null;
          error_message: string | null;
          evidence: NonNullable<Json>;
          external_id: string | null;
          extracted_excerpt: string | null;
          extracted_title: string | null;
          final_url: string | null;
          finished_at: string | null;
          http_status: number | null;
          id: string;
          idempotency_key: string;
          occurred_at: string | null;
          original_text: string | null;
          previous_capture_id: string | null;
          requested_url: string;
          revision: number;
          source_id: string;
          started_at: string | null;
          status: Database["public"]["Enums"]["capture_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempt?: number;
          content_hash?: string | null;
          created_at?: string;
          created_by?: string | null;
          error_message?: string | null;
          evidence?: NonNullable<Json>;
          external_id?: string | null;
          extracted_excerpt?: string | null;
          extracted_title?: string | null;
          final_url?: string | null;
          finished_at?: string | null;
          http_status?: number | null;
          id?: string;
          idempotency_key: string;
          occurred_at?: string | null;
          original_text?: string | null;
          previous_capture_id?: string | null;
          requested_url: string;
          revision?: number;
          source_id: string;
          started_at?: string | null;
          status?: Database["public"]["Enums"]["capture_status"];
          updated_at?: string;
        };
        Update: {
          attempt?: number;
          content_hash?: string | null;
          created_at?: string;
          created_by?: string | null;
          error_message?: string | null;
          evidence?: NonNullable<Json>;
          external_id?: string | null;
          extracted_excerpt?: string | null;
          extracted_title?: string | null;
          final_url?: string | null;
          finished_at?: string | null;
          http_status?: number | null;
          id?: string;
          idempotency_key?: string;
          occurred_at?: string | null;
          original_text?: string | null;
          previous_capture_id?: string | null;
          requested_url?: string;
          revision?: number;
          source_id?: string;
          started_at?: string | null;
          status?: Database["public"]["Enums"]["capture_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "source_captures_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "source_captures_previous_capture_id_fkey";
            columns: ["previous_capture_id"];
            isOneToOne: false;
            referencedRelation: "source_captures";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "source_captures_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      source_categories: {
        Row: {
          category_id: string;
          source_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          source_id: string;
        };
        Update: {
          category_id?: string;
          source_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "source_categories_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "source_categories_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      source_internal: {
        Row: {
          connection_status: string;
          contact_email: string | null;
          contact_name: string | null;
          last_captured_at: string | null;
          next_attempt_at: string | null;
          responsible_id: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          source_id: string;
          terms_notes: string | null;
          updated_at: string;
          verified_on: string | null;
        };
        ComputedFields: never;
        Insert: {
          connection_status?: string;
          contact_email?: string | null;
          contact_name?: string | null;
          last_captured_at?: string | null;
          next_attempt_at?: string | null;
          responsible_id?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          source_id: string;
          terms_notes?: string | null;
          updated_at?: string;
          verified_on?: string | null;
        };
        Update: {
          connection_status?: string;
          contact_email?: string | null;
          contact_name?: string | null;
          last_captured_at?: string | null;
          next_attempt_at?: string | null;
          responsible_id?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          source_id?: string;
          terms_notes?: string | null;
          updated_at?: string;
          verified_on?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "source_internal_responsible_id_fkey";
            columns: ["responsible_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "source_internal_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "source_internal_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: true;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      sources: {
        Row: {
          allowed_domain: string | null;
          channel: string;
          created_at: string;
          created_by: string | null;
          district_id: string | null;
          external_id: string | null;
          id: string;
          institution: string | null;
          name: string;
          source_type: string;
          status: Database["public"]["Enums"]["source_status"];
          updated_at: string;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          allowed_domain?: string | null;
          channel?: string;
          created_at?: string;
          created_by?: string | null;
          district_id?: string | null;
          external_id?: string | null;
          id?: string;
          institution?: string | null;
          name: string;
          source_type: string;
          status?: Database["public"]["Enums"]["source_status"];
          updated_at?: string;
          url?: string | null;
        };
        Update: {
          allowed_domain?: string | null;
          channel?: string;
          created_at?: string;
          created_by?: string | null;
          district_id?: string | null;
          external_id?: string | null;
          id?: string;
          institution?: string | null;
          name?: string;
          source_type?: string;
          status?: Database["public"]["Enums"]["source_status"];
          updated_at?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "sources_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sources_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          granted_at: string;
          granted_by: string | null;
          role_code: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          granted_at?: string;
          granted_by?: string | null;
          role_code: string;
          user_id: string;
        };
        Update: {
          granted_at?: string;
          granted_by?: string | null;
          role_code?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey";
            columns: ["granted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_roles_role_code_fkey";
            columns: ["role_code"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "user_roles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      answer_participation: {
        Args: { p_body: string; p_token: string };
        Returns: boolean;
      };
      approve_report_as_closure: {
        Args: {
          p_evidence?: string;
          p_hours?: number;
          p_latitude?: number;
          p_longitude?: number;
          p_public_reason: string;
          p_report_id: string;
          p_review_reason: string;
          p_street: string;
        };
        Returns: string;
      };
      change_job_status: {
        Args: {
          p_action: string;
          p_checks: string[];
          p_id: string;
          p_note: string;
          p_updated_at: string;
        };
        Returns: Database["public"]["Enums"]["editorial_status"];
      };
      confirm_report_image: { Args: { p_image_id: string }; Returns: undefined };
      expire_report: {
        Args: { p_evidence?: string; p_reason: string; p_report_id: string };
        Returns: undefined;
      };
      find_similar_reports: {
        Args: { p_id: string };
        Returns: {
          created_at: string;
          distance_m: number;
          id: string;
          is_same_topic: boolean;
          status: Database["public"]["Enums"]["report_status"];
          street_reference: string;
          topic: string;
        }[];
      };
      forget_report_images: { Args: { p_image_ids: string[] }; Returns: number };
      get_community_stats: { Args: Record<PropertyKey, never>; Returns: Json };
      get_dashboard: { Args: { p_days?: number }; Returns: Json };
      get_participation: { Args: { p_token: string }; Returns: Json };
      get_report_assignees: {
        Args: { p_id: string };
        Returns: {
          display_name: string;
          id: string;
        }[];
      };
      get_report_stats: {
        Args: { p_since?: string };
        Returns: {
          category: string;
          day: string;
          district: string;
          status: Database["public"]["Enums"]["report_status"];
          total: number;
        }[];
      };
      get_team_names: {
        Args: Record<PropertyKey, never>;
        Returns: {
          display_name: string;
          id: string;
        }[];
      };
      lift_road_closure: {
        Args: { p_closure_id: string; p_evidence?: string; p_reason: string };
        Returns: undefined;
      };
      list_report_images_to_purge: {
        Args: { p_secret: string };
        Returns: {
          image_id: string;
          path: string;
        }[];
      };
      moderate_report: {
        Args: {
          p_action: Database["public"]["Enums"]["review_action"];
          p_comment?: string;
          p_evidence?: string;
          p_id: string;
          p_reason: string;
          p_updated_at: string;
          p_values?: Json;
        };
        Returns: string;
      };
      open_report_image: {
        Args: { p_download?: boolean; p_image_id: string };
        Returns: string;
      };
      open_report_image_upload: {
        Args: { p_client_token: string };
        Returns: undefined;
      };
      register_job: {
        Args: {
          p_notes: string;
          p_original_text: string;
          p_token: string;
          p_values: Json;
        };
        Returns: Json;
      };
      register_manual_capture: {
        Args: {
          p_category_slug: string;
          p_district_slug: string;
          p_evidence: Json;
          p_occurred_at: string;
          p_original_text: string;
          p_source_id: string;
          p_summary: string;
          p_title: string;
          p_token: string;
          p_url: string;
        };
        Returns: Json;
      };
      register_report_image: {
        Args: {
          p_byte_size: number;
          p_client_file_id: string;
          p_client_token: string;
          p_height: number;
          p_received_bytes: number;
          p_sha256: string;
          p_width: number;
        };
        Returns: {
          image_id: string;
          path: string;
        }[];
      };
      renew_road_closure: {
        Args: {
          p_closure_id: string;
          p_evidence?: string;
          p_hours?: number;
          p_reason: string;
        };
        Returns: string;
      };
      report_job: {
        Args: {
          p_client_token: string;
          p_detail: string;
          p_reason: string;
          p_slug: string;
        };
        Returns: boolean;
      };
      request_report_review: {
        Args: { p_evidence?: string; p_reason: string; p_report_id: string };
        Returns: undefined;
      };
      resolve_job_report: {
        Args: { p_id: string; p_note: string };
        Returns: undefined;
      };
      review_report: {
        Args: {
          p_approve: boolean;
          p_evidence?: string;
          p_reason: string;
          p_report_id: string;
        };
        Returns: undefined;
      };
      review_report_image: {
        Args: {
          p_image_id: string;
          p_reason: string;
          p_status: Database["public"]["Enums"]["report_image_status"];
        };
        Returns: undefined;
      };
      review_source_proposal: {
        Args: {
          p_decision: string;
          p_id: string;
          p_note: string;
          p_updated_at: string;
        };
        Returns: string;
      };
      save_source_proposal: {
        Args: {
          p_content: Json;
          p_id: string;
          p_resubmit: boolean;
          p_updated_at: string;
          p_verified_on: string;
        };
        Returns: undefined;
      };
      submit_business: {
        Args: {
          p_address: string;
          p_business_type: string;
          p_client_token: string;
          p_contact_name: string;
          p_contact_phone: string;
          p_description: string;
          p_district_slug: string;
          p_name: string;
          p_opening_hours: string;
          p_phone: string;
          p_privacy_accepted: boolean;
          p_publish_consent: boolean;
          p_social_url: string;
          p_whatsapp?: string;
        };
        Returns: string;
      };
      submit_citizen_report: {
        Args: {
          p_category_slug: string;
          p_client_token: string;
          p_contact_email?: string;
          p_contact_name?: string;
          p_contact_phone?: string;
          p_description: string;
          p_district_slug: string;
          p_latitude?: number;
          p_longitude?: number;
          p_occurred_at?: string;
          p_privacy_accepted: boolean;
          p_street_reference: string;
        };
        Returns: string;
      };
      submit_contact_message: {
        Args: {
          p_client_token: string;
          p_email: string;
          p_message: string;
          p_name: string;
          p_privacy_accepted: boolean;
          p_topic: string;
          p_trap?: string;
        };
        Returns: string;
      };
      submit_cultural_activity: {
        Args: {
          p_client_token: string;
          p_contact_email?: string;
          p_contact_name?: string;
          p_contact_phone?: string;
          p_description: string;
          p_district_slug: string;
          p_end_point?: string;
          p_group_name: string;
          p_organizer: string;
          p_privacy_accepted: boolean;
          p_publish_consent: boolean;
          p_route?: string;
          p_source_url?: string;
          p_start_point: string;
          p_starts_at: string;
          p_video_url?: string;
        };
        Returns: string;
      };
      submit_participation: {
        Args: {
          p_client_token: string;
          p_contact_email?: string;
          p_contact_name?: string;
          p_contact_phone?: string;
          p_content_url?: string;
          p_description: string;
          p_district_slug: string;
          p_kind: string;
          p_latitude?: number;
          p_longitude?: number;
          p_occurred_at?: string;
          p_privacy_accepted: boolean;
          p_reference: string;
          p_topic: string;
        };
        Returns: string;
      };
      validity: {
        Args: {
          job: Omit<
            Database["public"]["Tables"]["job_opportunities"]["Row"],
            Database["public"]["Tables"]["job_opportunities"]["ComputedFields"]
          >;
        };
        Returns: string;
      };
    };
    Enums: {
      capture_status: "pending" | "running" | "succeeded" | "failed" | "unchanged" | "expired";
      closure_status: "active" | "lifted" | "expired";
      editorial_status:
        | "draft"
        | "in_review"
        | "approved"
        | "published"
        | "needs_update"
        | "archived"
        | "cancelled"
        | "finished";
      proposal_status: "pending" | "accepted" | "rejected" | "needs_changes" | "archived";
      publication_kind: "editorial" | "community" | "agenda" | "guide";
      report_image_status: "pending" | "valid" | "invalid" | "sensitive";
      report_status:
        | "pending"
        | "in_review"
        | "verified"
        | "referred"
        | "published"
        | "in_progress"
        | "resolved"
        | "rejected"
        | "duplicate"
        | "archived";
      review_action:
        | "approve"
        | "reject"
        | "renew"
        | "lift"
        | "expire"
        | "request_review"
        | "publish"
        | "start"
        | "resolve"
        | "duplicate"
        | "request_info"
        | "assign"
        | "set_priority"
        | "edit_public"
        | "refer";
      source_status: "proposed" | "enabled" | "paused" | "retired";
      verification_level: "unverified" | "verified" | "official";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      capture_status: ["pending", "running", "succeeded", "failed", "unchanged", "expired"],
      closure_status: ["active", "lifted", "expired"],
      editorial_status: [
        "draft",
        "in_review",
        "approved",
        "published",
        "needs_update",
        "archived",
        "cancelled",
        "finished",
      ],
      proposal_status: ["pending", "accepted", "rejected", "needs_changes", "archived"],
      publication_kind: ["editorial", "community", "agenda", "guide"],
      report_image_status: ["pending", "valid", "invalid", "sensitive"],
      report_status: [
        "pending",
        "in_review",
        "verified",
        "referred",
        "published",
        "in_progress",
        "resolved",
        "rejected",
        "duplicate",
        "archived",
      ],
      review_action: [
        "approve",
        "reject",
        "renew",
        "lift",
        "expire",
        "request_review",
        "publish",
        "start",
        "resolve",
        "duplicate",
        "request_info",
        "assign",
        "set_priority",
        "edit_public",
        "refer",
      ],
      source_status: ["proposed", "enabled", "paused", "retired"],
      verification_level: ["unverified", "verified", "official"],
    },
  },
} as const;
