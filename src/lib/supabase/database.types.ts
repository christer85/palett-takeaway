export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      absences: {
        Row: {
          created_at: string
          days: number | null
          employee_id: string
          ends_on: string
          id: string
          kind: Database["public"]["Enums"]["absence_kind"]
          location_id: string
          note: string | null
          starts_on: string
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          days?: number | null
          employee_id: string
          ends_on: string
          id?: string
          kind: Database["public"]["Enums"]["absence_kind"]
          location_id: string
          note?: string | null
          starts_on: string
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          days?: number | null
          employee_id?: string
          ends_on?: string
          id?: string
          kind?: Database["public"]["Enums"]["absence_kind"]
          location_id?: string
          note?: string | null
          starts_on?: string
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "absences_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absences_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      availability: {
        Row: {
          created_at: string
          employee_id: string
          ends_at: string
          id: string
          location_id: string
          reason: string | null
          starts_at: string
        }
        Insert: {
          created_at?: string
          employee_id: string
          ends_at: string
          id?: string
          location_id: string
          reason?: string | null
          starts_at: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          ends_at?: string
          id?: string
          location_id?: string
          reason?: string | null
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "availability_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_visible: boolean
          location_id: string
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_visible?: boolean
          location_id: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_visible?: boolean
          location_id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      channels: {
        Row: {
          created_at: string
          external_id: string | null
          guest_message: string | null
          id: string
          kind: Database["public"]["Enums"]["channel_kind"]
          location_id: string
          published_at: string | null
          settings: Json
          status: Database["public"]["Enums"]["channel_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          external_id?: string | null
          guest_message?: string | null
          id?: string
          kind: Database["public"]["Enums"]["channel_kind"]
          location_id: string
          published_at?: string | null
          settings?: Json
          status?: Database["public"]["Enums"]["channel_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          external_id?: string | null
          guest_message?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["channel_kind"]
          location_id?: string
          published_at?: string | null
          settings?: Json
          status?: Database["public"]["Enums"]["channel_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channels_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_templates: {
        Row: {
          created_at: string
          employment_type: Database["public"]["Enums"]["employment_type"]
          hourly_wage_ore: number
          id: string
          location_id: string
          name: string
          position_pct: number
          staff_role_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          employment_type?: Database["public"]["Enums"]["employment_type"]
          hourly_wage_ore: number
          id?: string
          location_id: string
          name: string
          position_pct?: number
          staff_role_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          employment_type?: Database["public"]["Enums"]["employment_type"]
          hourly_wage_ore?: number
          id?: string
          location_id?: string
          name?: string
          position_pct?: number
          staff_role_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_templates_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_templates_staff_role_id_fkey"
            columns: ["staff_role_id"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          created_at: string
          employee_id: string
          employment_type: Database["public"]["Enums"]["employment_type"]
          hourly_wage_ore: number
          id: string
          location_id: string
          position_pct: number
          staff_role_id: string | null
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        Insert: {
          created_at?: string
          employee_id: string
          employment_type?: Database["public"]["Enums"]["employment_type"]
          hourly_wage_ore: number
          id?: string
          location_id: string
          position_pct?: number
          staff_role_id?: string | null
          updated_at?: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          employee_id?: string
          employment_type?: Database["public"]["Enums"]["employment_type"]
          hourly_wage_ore?: number
          id?: string
          location_id?: string
          position_pct?: number
          staff_role_id?: string | null
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contracts_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_staff_role_id_fkey"
            columns: ["staff_role_id"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          email: string | null
          id: string
          location_id: string
          marketing_consent: boolean
          name: string | null
          note: string | null
          phone: string | null
          platform: Database["public"]["Enums"]["customer_platform"]
          reward_balance_ore: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          location_id: string
          marketing_consent?: boolean
          name?: string | null
          note?: string | null
          phone?: string | null
          platform?: Database["public"]["Enums"]["customer_platform"]
          reward_balance_ore?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          location_id?: string
          marketing_consent?: boolean
          name?: string | null
          note?: string | null
          phone?: string | null
          platform?: Database["public"]["Enums"]["customer_platform"]
          reward_balance_ore?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      department_leaders: {
        Row: {
          department_id: string
          location_id: string
          user_id: string
        }
        Insert: {
          department_id: string
          location_id: string
          user_id: string
        }
        Update: {
          department_id?: string
          location_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "department_leaders_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_leaders_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_leaders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          color: string
          created_at: string
          id: string
          location_id: string
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          location_id: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          location_id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      deviations: {
        Row: {
          created_at: string
          employee_id: string
          id: string
          is_resolved: boolean
          kind: Database["public"]["Enums"]["deviation_kind"]
          location_id: string
          minutes: number
          punch_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          shift_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          employee_id: string
          id?: string
          is_resolved?: boolean
          kind: Database["public"]["Enums"]["deviation_kind"]
          location_id: string
          minutes?: number
          punch_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          shift_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          id?: string
          is_resolved?: boolean
          kind?: Database["public"]["Enums"]["deviation_kind"]
          location_id?: string
          minutes?: number
          punch_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          shift_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deviations_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_punch_id_fkey"
            columns: ["punch_id"]
            isOneToOne: false
            referencedRelation: "punches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      discounts: {
        Row: {
          channels: Database["public"]["Enums"]["sales_channel"][]
          code: string | null
          created_at: string
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["discount_kind"]
          location_id: string
          min_order_ore: number
          name: string
          updated_at: string
          usage_count: number
          usage_limit: number | null
          valid_from: string | null
          valid_to: string | null
          value: number
        }
        Insert: {
          channels?: Database["public"]["Enums"]["sales_channel"][]
          code?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          kind: Database["public"]["Enums"]["discount_kind"]
          location_id: string
          min_order_ore?: number
          name: string
          updated_at?: string
          usage_count?: number
          usage_limit?: number | null
          valid_from?: string | null
          valid_to?: string | null
          value: number
        }
        Update: {
          channels?: Database["public"]["Enums"]["sales_channel"][]
          code?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["discount_kind"]
          location_id?: string
          min_order_ore?: number
          name?: string
          updated_at?: string
          usage_count?: number
          usage_limit?: number | null
          valid_from?: string | null
          valid_to?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "discounts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_departments: {
        Row: {
          department_id: string
          employee_id: string
          is_primary: boolean
          location_id: string
        }
        Insert: {
          department_id: string
          employee_id: string
          is_primary?: boolean
          location_id: string
        }
        Update: {
          department_id?: string
          employee_id?: string
          is_primary?: boolean
          location_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_departments_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_departments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_departments_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_group_members: {
        Row: {
          employee_id: string
          group_id: string
          location_id: string
        }
        Insert: {
          employee_id: string
          group_id: string
          location_id: string
        }
        Update: {
          employee_id?: string
          group_id?: string
          location_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_group_members_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "employee_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_group_members_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_groups: {
        Row: {
          created_at: string
          id: string
          location_id: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          location_id: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          location_id?: string
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "employee_groups_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_roles: {
        Row: {
          employee_id: string
          location_id: string
          staff_role_id: string
        }
        Insert: {
          employee_id: string
          location_id: string
          staff_role_id: string
        }
        Update: {
          employee_id?: string
          location_id?: string
          staff_role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_roles_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_roles_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_roles_staff_role_id_fkey"
            columns: ["staff_role_id"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          created_at: string
          email: string | null
          ended_on: string | null
          first_name: string
          id: string
          is_active: boolean
          last_name: string
          location_id: string
          phone: string | null
          started_on: string | null
          tripletex_no: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          ended_on?: string | null
          first_name: string
          id?: string
          is_active?: boolean
          last_name: string
          location_id: string
          phone?: string | null
          started_on?: string | null
          tripletex_no?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          ended_on?: string | null
          first_name?: string
          id?: string
          is_active?: boolean
          last_name?: string
          location_id?: string
          phone?: string | null
          started_on?: string | null
          tripletex_no?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          created_at: string
          id: string
          location_id: string | null
          message: string
          page: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          location_id?: string | null
          message: string
          page?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          location_id?: string | null
          message?: string
          page?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      goods_groups: {
        Row: {
          created_at: string
          id: string
          location_id: string
          name: string
          sort_order: number
          updated_at: string
          vat_delivery_bp: number
          vat_eat_in_bp: number
          vat_takeaway_bp: number
        }
        Insert: {
          created_at?: string
          id?: string
          location_id: string
          name: string
          sort_order?: number
          updated_at?: string
          vat_delivery_bp?: number
          vat_eat_in_bp?: number
          vat_takeaway_bp?: number
        }
        Update: {
          created_at?: string
          id?: string
          location_id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          vat_delivery_bp?: number
          vat_eat_in_bp?: number
          vat_takeaway_bp?: number
        }
        Relationships: [
          {
            foreignKeyName: "goods_groups_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          city: string | null
          created_at: string
          email: string | null
          id: string
          logo_url: string | null
          name: string
          organization_id: string
          phone: string | null
          postal_code: string | null
          reservations_enabled: boolean
          short_name: string
          slug: string
          street: string | null
          timezone: string
          updated_at: string
          web_url: string | null
        }
        Insert: {
          city?: string | null
          created_at?: string
          email?: string | null
          id?: string
          logo_url?: string | null
          name: string
          organization_id: string
          phone?: string | null
          postal_code?: string | null
          reservations_enabled?: boolean
          short_name?: string
          slug: string
          street?: string | null
          timezone?: string
          updated_at?: string
          web_url?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          email?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          organization_id?: string
          phone?: string | null
          postal_code?: string | null
          reservations_enabled?: boolean
          short_name?: string
          slug?: string
          street?: string | null
          timezone?: string
          updated_at?: string
          web_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "locations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      news_posts: {
        Row: {
          author_id: string | null
          body: string
          department_id: string | null
          id: string
          is_pinned: boolean
          location_id: string
          published_at: string
          title: string
        }
        Insert: {
          author_id?: string | null
          body: string
          department_id?: string | null
          id?: string
          is_pinned?: boolean
          location_id: string
          published_at?: string
          title: string
        }
        Update: {
          author_id?: string | null
          body?: string
          department_id?: string | null
          id?: string
          is_pinned?: boolean
          location_id?: string
          published_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_posts_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_posts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      opening_hours: {
        Row: {
          closes_at: string | null
          id: string
          is_closed: boolean
          location_id: string
          opens_at: string | null
          updated_at: string
          weekday: number
        }
        Insert: {
          closes_at?: string | null
          id?: string
          is_closed?: boolean
          location_id: string
          opens_at?: string | null
          updated_at?: string
          weekday: number
        }
        Update: {
          closes_at?: string | null
          id?: string
          is_closed?: boolean
          location_id?: string
          opens_at?: string | null
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "opening_hours_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      option_groups: {
        Row: {
          created_at: string
          id: string
          location_id: string
          max_select: number
          min_select: number
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          location_id: string
          max_select?: number
          min_select?: number
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          location_id?: string
          max_select?: number
          min_select?: number
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "option_groups_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      order_events: {
        Row: {
          created_at: string
          created_by: string | null
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: string
          location_id: string
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"] | null
          type: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          location_id: string
          order_id: string
          to_status?: Database["public"]["Enums"]["order_status"] | null
          type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          location_id?: string
          order_id?: string
          to_status?: Database["public"]["Enums"]["order_status"] | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_events_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          location_id: string
          name: string
          options: Json
          order_id: string
          product_id: string | null
          quantity: number
          total_ore: number
          unit_price_ore: number
          vat_rate_bp: number
        }
        Insert: {
          created_at?: string
          id?: string
          location_id: string
          name: string
          options?: Json
          order_id: string
          product_id?: string | null
          quantity?: number
          total_ore: number
          unit_price_ore: number
          vat_rate_bp?: number
        }
        Update: {
          created_at?: string
          id?: string
          location_id?: string
          name?: string
          options?: Json
          order_id?: string
          product_id?: string | null
          quantity?: number
          total_ore?: number
          unit_price_ore?: number
          vat_rate_bp?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_at: string | null
          cancelled_at: string | null
          channel: Database["public"]["Enums"]["sales_channel"]
          completed_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          delivery_address: string | null
          delivery_fee_ore: number
          delivery_type: Database["public"]["Enums"]["delivery_type"]
          discount_ore: number
          driver_name: string | null
          driver_pickup_at: string | null
          id: string
          location_id: string
          needs_follow_up: boolean
          note: string | null
          order_number: number
          payment_method: string | null
          payment_status: Database["public"]["Enums"]["payment_status"]
          ready_at: string | null
          requested_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal_ore: number
          tip_ore: number
          total_ore: number
          tracking_url: string | null
          updated_at: string
          vat_ore: number
        }
        Insert: {
          accepted_at?: string | null
          cancelled_at?: string | null
          channel: Database["public"]["Enums"]["sales_channel"]
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          delivery_address?: string | null
          delivery_fee_ore?: number
          delivery_type?: Database["public"]["Enums"]["delivery_type"]
          discount_ore?: number
          driver_name?: string | null
          driver_pickup_at?: string | null
          id?: string
          location_id: string
          needs_follow_up?: boolean
          note?: string | null
          order_number?: never
          payment_method?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          ready_at?: string | null
          requested_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_ore?: number
          tip_ore?: number
          total_ore?: number
          tracking_url?: string | null
          updated_at?: string
          vat_ore?: number
        }
        Update: {
          accepted_at?: string | null
          cancelled_at?: string | null
          channel?: Database["public"]["Enums"]["sales_channel"]
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          delivery_address?: string | null
          delivery_fee_ore?: number
          delivery_type?: Database["public"]["Enums"]["delivery_type"]
          discount_ore?: number
          driver_name?: string | null
          driver_pickup_at?: string | null
          id?: string
          location_id?: string
          needs_follow_up?: boolean
          note?: string | null
          order_number?: never
          payment_method?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          ready_at?: string | null
          requested_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_ore?: number
          tip_ore?: number
          total_ore?: number
          tracking_url?: string | null
          updated_at?: string
          vat_ore?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          name: string
          org_number: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          org_number?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          org_number?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      pay_periods: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          location_id: string
          locked_at: string | null
          locked_by: string | null
          starts_on: string
          status: Database["public"]["Enums"]["pay_period_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          location_id: string
          locked_at?: string | null
          locked_by?: string | null
          starts_on: string
          status?: Database["public"]["Enums"]["pay_period_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          location_id?: string
          locked_at?: string | null
          locked_by?: string | null
          starts_on?: string
          status?: Database["public"]["Enums"]["pay_period_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pay_periods_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_periods_locked_by_fkey"
            columns: ["locked_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_exports: {
        Row: {
          created_at: string
          created_by: string | null
          error: string | null
          id: string
          kind: string
          line_count: number
          location_id: string
          period_from: string
          period_to: string
          response: Json | null
          status: string
          total_minutes: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          kind: string
          line_count?: number
          location_id: string
          period_from: string
          period_to: string
          response?: Json | null
          status?: string
          total_minutes?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          kind?: string
          line_count?: number
          location_id?: string
          period_from?: string
          period_to?: string
          response?: Json | null
          status?: string
          total_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "payroll_exports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_exports_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      product_option_groups: {
        Row: {
          location_id: string
          option_group_id: string
          product_id: string
          sort_order: number
        }
        Insert: {
          location_id: string
          option_group_id: string
          product_id: string
          sort_order?: number
        }
        Update: {
          location_id?: string
          option_group_id?: string
          product_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_option_groups_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_option_groups_option_group_id_fkey"
            columns: ["option_group_id"]
            isOneToOne: false
            referencedRelation: "option_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_option_groups_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_options: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          is_sold_out: boolean
          location_id: string
          name: string
          option_group_id: string
          price_delta_ore: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          is_sold_out?: boolean
          location_id: string
          name: string
          option_group_id: string
          price_delta_ore?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          is_sold_out?: boolean
          location_id?: string
          name?: string
          option_group_id?: string
          price_delta_ore?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_options_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_options_option_group_id_fkey"
            columns: ["option_group_id"]
            isOneToOne: false
            referencedRelation: "option_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          allow_delivery: boolean
          allow_pickup: boolean
          available_from: string | null
          available_to: string | null
          category_id: string
          created_at: string
          description: string | null
          goods_group_id: string | null
          id: string
          image_url: string | null
          is_active: boolean
          is_sold_out: boolean
          kind: Database["public"]["Enums"]["product_kind"]
          location_id: string
          name: string
          price_ore: number
          sell_online: boolean
          sell_pos: boolean
          sort_order: number
          updated_at: string
        }
        Insert: {
          allow_delivery?: boolean
          allow_pickup?: boolean
          available_from?: string | null
          available_to?: string | null
          category_id: string
          created_at?: string
          description?: string | null
          goods_group_id?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_sold_out?: boolean
          kind?: Database["public"]["Enums"]["product_kind"]
          location_id: string
          name: string
          price_ore?: number
          sell_online?: boolean
          sell_pos?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          allow_delivery?: boolean
          allow_pickup?: boolean
          available_from?: string | null
          available_to?: string | null
          category_id?: string
          created_at?: string
          description?: string | null
          goods_group_id?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_sold_out?: boolean
          kind?: Database["public"]["Enums"]["product_kind"]
          location_id?: string
          name?: string
          price_ore?: number
          sell_online?: boolean
          sell_pos?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_goods_group_id_fkey"
            columns: ["goods_group_id"]
            isOneToOne: false
            referencedRelation: "goods_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      punches: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          break_minutes: number
          created_at: string
          employee_id: string
          id: string
          location_id: string
          punched_in_at: string
          punched_out_at: string | null
          shift_id: string | null
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          break_minutes?: number
          created_at?: string
          employee_id: string
          id?: string
          location_id: string
          punched_in_at: string
          punched_out_at?: string | null
          shift_id?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          break_minutes?: number
          created_at?: string
          employee_id?: string
          id?: string
          location_id?: string
          punched_in_at?: string
          punched_out_at?: string | null
          shift_id?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "punches_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punches_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punches_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punches_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          employee_id: string
          ends_on: string | null
          id: string
          kind: Database["public"]["Enums"]["request_kind"]
          location_id: string
          message: string | null
          payload: Json
          punch_id: string | null
          shift_id: string | null
          starts_on: string | null
          status: Database["public"]["Enums"]["approval_status"]
          target_employee_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          employee_id: string
          ends_on?: string | null
          id?: string
          kind: Database["public"]["Enums"]["request_kind"]
          location_id: string
          message?: string | null
          payload?: Json
          punch_id?: string | null
          shift_id?: string | null
          starts_on?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          target_employee_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          employee_id?: string
          ends_on?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["request_kind"]
          location_id?: string
          message?: string | null
          payload?: Json
          punch_id?: string | null
          shift_id?: string | null
          starts_on?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          target_employee_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_punch_id_fkey"
            columns: ["punch_id"]
            isOneToOne: false
            referencedRelation: "punches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_target_employee_id_fkey"
            columns: ["target_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards_programs: {
        Row: {
          applies_to_channels: Database["public"]["Enums"]["sales_channel"][]
          created_at: string
          earn_rate_bp: number
          expires_after_days: number | null
          id: string
          is_active: boolean
          location_id: string
          max_redeem_pct_bp: number
          min_redeem_ore: number
          updated_at: string
        }
        Insert: {
          applies_to_channels?: Database["public"]["Enums"]["sales_channel"][]
          created_at?: string
          earn_rate_bp?: number
          expires_after_days?: number | null
          id?: string
          is_active?: boolean
          location_id: string
          max_redeem_pct_bp?: number
          min_redeem_ore?: number
          updated_at?: string
        }
        Update: {
          applies_to_channels?: Database["public"]["Enums"]["sales_channel"][]
          created_at?: string
          earn_rate_bp?: number
          expires_after_days?: number | null
          id?: string
          is_active?: boolean
          location_id?: string
          max_redeem_pct_bp?: number
          min_redeem_ore?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rewards_programs_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: true
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_templates: {
        Row: {
          created_at: string
          created_by: string | null
          department_id: string | null
          id: string
          location_id: string
          name: string
          shifts: Json
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          id?: string
          location_id: string
          name: string
          shifts?: Json
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          id?: string
          location_id?: string
          name?: string
          shifts?: Json
        }
        Relationships: [
          {
            foreignKeyName: "schedule_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_templates_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_templates_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          ai_enabled: boolean
          ai_instructions: string | null
          auto_break_minutes: number
          break_threshold_minutes: number
          company_name: string | null
          invoice_reminder_days: number
          invoice_reminder_enabled: boolean
          labor_pct_target_bp: number
          location_id: string
          max_daily_minutes: number
          max_weekly_minutes: number
          min_daily_rest_minutes: number
          min_weekly_rest_minutes: number
          online_payment_status: string
          org_number: string | null
          pay_in_store: boolean
          pay_invoice: boolean
          pay_online: boolean
          punch_rounding_minutes: number
          tip_distribution: Database["public"]["Enums"]["tip_distribution"]
          tripletex_status: string
          updated_at: string
          weekly_labor_budget_ore: number
        }
        Insert: {
          ai_enabled?: boolean
          ai_instructions?: string | null
          auto_break_minutes?: number
          break_threshold_minutes?: number
          company_name?: string | null
          invoice_reminder_days?: number
          invoice_reminder_enabled?: boolean
          labor_pct_target_bp?: number
          location_id: string
          max_daily_minutes?: number
          max_weekly_minutes?: number
          min_daily_rest_minutes?: number
          min_weekly_rest_minutes?: number
          online_payment_status?: string
          org_number?: string | null
          pay_in_store?: boolean
          pay_invoice?: boolean
          pay_online?: boolean
          punch_rounding_minutes?: number
          tip_distribution?: Database["public"]["Enums"]["tip_distribution"]
          tripletex_status?: string
          updated_at?: string
          weekly_labor_budget_ore?: number
        }
        Update: {
          ai_enabled?: boolean
          ai_instructions?: string | null
          auto_break_minutes?: number
          break_threshold_minutes?: number
          company_name?: string | null
          invoice_reminder_days?: number
          invoice_reminder_enabled?: boolean
          labor_pct_target_bp?: number
          location_id?: string
          max_daily_minutes?: number
          max_weekly_minutes?: number
          min_daily_rest_minutes?: number
          min_weekly_rest_minutes?: number
          online_payment_status?: string
          org_number?: string | null
          pay_in_store?: boolean
          pay_invoice?: boolean
          pay_online?: boolean
          punch_rounding_minutes?: number
          tip_distribution?: Database["public"]["Enums"]["tip_distribution"]
          tripletex_status?: string
          updated_at?: string
          weekly_labor_budget_ore?: number
        }
        Relationships: [
          {
            foreignKeyName: "settings_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: true
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_templates: {
        Row: {
          break_minutes: number
          created_at: string
          ends_time: string
          id: string
          location_id: string
          name: string
          staff_role_id: string | null
          starts_time: string
          updated_at: string
        }
        Insert: {
          break_minutes?: number
          created_at?: string
          ends_time: string
          id?: string
          location_id: string
          name: string
          staff_role_id?: string | null
          starts_time: string
          updated_at?: string
        }
        Update: {
          break_minutes?: number
          created_at?: string
          ends_time?: string
          id?: string
          location_id?: string
          name?: string
          staff_role_id?: string | null
          starts_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_templates_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_templates_staff_role_id_fkey"
            columns: ["staff_role_id"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          break_minutes: number
          created_at: string
          department_id: string | null
          employee_id: string | null
          ends_at: string
          id: string
          is_published: boolean
          location_id: string
          note: string | null
          staff_role_id: string | null
          starts_at: string
          updated_at: string
        }
        Insert: {
          break_minutes?: number
          created_at?: string
          department_id?: string | null
          employee_id?: string | null
          ends_at: string
          id?: string
          is_published?: boolean
          location_id: string
          note?: string | null
          staff_role_id?: string | null
          starts_at: string
          updated_at?: string
        }
        Update: {
          break_minutes?: number
          created_at?: string
          department_id?: string | null
          employee_id?: string | null
          ends_at?: string
          id?: string
          is_published?: boolean
          location_id?: string
          note?: string | null
          staff_role_id?: string | null
          starts_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shifts_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_staff_role_id_fkey"
            columns: ["staff_role_id"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_roles: {
        Row: {
          color: string
          created_at: string
          id: string
          location_id: string
          name: string
          sort_order: number
          tripletex_wage_code: string | null
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          location_id: string
          name: string
          sort_order?: number
          tripletex_wage_code?: string | null
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          location_id?: string
          name?: string
          sort_order?: number
          tripletex_wage_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_roles_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      till_days: {
        Row: {
          business_date: string
          card_ore: number
          cash_ore: number
          closed_at: string | null
          created_at: string
          id: string
          location_id: string
          opened_at: string | null
          till_id: string
          total_ore: number
          updated_at: string
          vipps_ore: number
          z_number: number | null
        }
        Insert: {
          business_date: string
          card_ore?: number
          cash_ore?: number
          closed_at?: string | null
          created_at?: string
          id?: string
          location_id: string
          opened_at?: string | null
          till_id: string
          total_ore?: number
          updated_at?: string
          vipps_ore?: number
          z_number?: number | null
        }
        Update: {
          business_date?: string
          card_ore?: number
          cash_ore?: number
          closed_at?: string | null
          created_at?: string
          id?: string
          location_id?: string
          opened_at?: string | null
          till_id?: string
          total_ore?: number
          updated_at?: string
          vipps_ore?: number
          z_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "till_days_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "till_days_till_id_fkey"
            columns: ["till_id"]
            isOneToOne: false
            referencedRelation: "tills"
            referencedColumns: ["id"]
          },
        ]
      }
      tills: {
        Row: {
          created_at: string
          external_id: string | null
          id: string
          location_id: string
          name: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          external_id?: string | null
          id?: string
          location_id: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          external_id?: string | null
          id?: string
          location_id?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tills_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_entries: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          department_id: string | null
          employee_id: string
          export_id: string | null
          id: string
          location_id: string
          note: string | null
          paid_minutes: number
          planned_end: string | null
          planned_start: string | null
          punch_id: string | null
          punched_in: string | null
          punched_out: string | null
          shift_id: string | null
          staff_role_id: string | null
          status: Database["public"]["Enums"]["timesheet_status"]
          unpaid_break_minutes: number
          updated_at: string
          work_date: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          department_id?: string | null
          employee_id: string
          export_id?: string | null
          id?: string
          location_id: string
          note?: string | null
          paid_minutes?: number
          planned_end?: string | null
          planned_start?: string | null
          punch_id?: string | null
          punched_in?: string | null
          punched_out?: string | null
          shift_id?: string | null
          staff_role_id?: string | null
          status?: Database["public"]["Enums"]["timesheet_status"]
          unpaid_break_minutes?: number
          updated_at?: string
          work_date: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          department_id?: string | null
          employee_id?: string
          export_id?: string | null
          id?: string
          location_id?: string
          note?: string | null
          paid_minutes?: number
          planned_end?: string | null
          planned_start?: string | null
          punch_id?: string | null
          punched_in?: string | null
          punched_out?: string | null
          shift_id?: string | null
          staff_role_id?: string | null
          status?: Database["public"]["Enums"]["timesheet_status"]
          unpaid_break_minutes?: number
          updated_at?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_entries_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_export_id_fkey"
            columns: ["export_id"]
            isOneToOne: false
            referencedRelation: "payroll_exports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_punch_id_fkey"
            columns: ["punch_id"]
            isOneToOne: false
            referencedRelation: "punches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_staff_role_id_fkey"
            columns: ["staff_role_id"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_access: {
        Row: {
          created_at: string
          email: string | null
          id: string
          location_id: string
          phone: string | null
          role: Database["public"]["Enums"]["access_role"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          location_id: string
          phone?: string | null
          role?: Database["public"]["Enums"]["access_role"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          location_id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["access_role"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_access_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          name?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      vacation_balances: {
        Row: {
          carried_over_days: number
          employee_id: string
          entitled_days: number
          location_id: string
          year: number
        }
        Insert: {
          carried_over_days?: number
          employee_id: string
          entitled_days?: number
          location_id: string
          year: number
        }
        Update: {
          carried_over_days?: number
          employee_id?: string
          entitled_days?: number
          location_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "vacation_balances_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vacation_balances_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      wage_types: {
        Row: {
          created_at: string
          from_time: string | null
          id: string
          kind: Database["public"]["Enums"]["wage_kind"]
          location_id: string
          name: string
          rate_ore: number | null
          sort_order: number
          staff_role_id: string | null
          to_time: string | null
          tripletex_activity_id: string | null
          tripletex_code: string
          updated_at: string
          weekdays: number[]
        }
        Insert: {
          created_at?: string
          from_time?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["wage_kind"]
          location_id: string
          name: string
          rate_ore?: number | null
          sort_order?: number
          staff_role_id?: string | null
          to_time?: string | null
          tripletex_activity_id?: string | null
          tripletex_code: string
          updated_at?: string
          weekdays?: number[]
        }
        Update: {
          created_at?: string
          from_time?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["wage_kind"]
          location_id?: string
          name?: string
          rate_ore?: number | null
          sort_order?: number
          staff_role_id?: string | null
          to_time?: string | null
          tripletex_activity_id?: string | null
          tripletex_code?: string
          updated_at?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "wage_types_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wage_types_staff_role_id_fkey"
            columns: ["staff_role_id"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      customer_list: {
        Args: { loc: string }
        Returns: {
          created_at: string
          email: string
          first_order_at: string
          id: string
          last_order_at: string
          marketing_consent: boolean
          name: string
          note: string
          orders_count: number
          phone: string
          platform: Database["public"]["Enums"]["customer_platform"]
          reward_balance_ore: number
          top_channel: Database["public"]["Enums"]["sales_channel"]
          total_ore: number
        }[]
      }
      forget_customer: { Args: { p_customer: string }; Returns: undefined }
      generate_timesheets: {
        Args: { loc: string; p_from: string; p_to: string }
        Returns: number
      }
      push_targets: {
        Args: { employee_ids: string[] }
        Returns: {
          auth: string
          endpoint: string
          p256dh: string
        }[]
      }
      reorder_categories: { Args: { ids: string[] }; Returns: undefined }
      reorder_products: { Args: { ids: string[] }; Returns: undefined }
      sales_stats: {
        Args: {
          loc: string
          p_channels?: Database["public"]["Enums"]["sales_channel"][]
          p_from: string
          p_to: string
        }
        Returns: Json
      }
    }
    Enums: {
      absence_kind: "vacation" | "sick" | "child_sick" | "leave" | "other"
      access_role: "full" | "leader" | "employee"
      approval_status: "pending" | "approved" | "rejected"
      channel_kind: "web" | "wolt" | "foodora"
      channel_status:
        | "not_connected"
        | "connected"
        | "unpublished"
        | "published"
        | "paused"
      customer_platform: "ios" | "android" | "web" | "pos"
      delivery_type: "pickup" | "delivery" | "eat_in"
      deviation_kind:
        | "late_in"
        | "early_out"
        | "missing_out"
        | "overtime"
        | "no_shift"
        | "long_break"
      discount_kind: "amount" | "percent"
      employment_type: "fixed" | "hourly"
      order_status: "new" | "in_progress" | "ready" | "completed" | "cancelled"
      pay_period_status: "in_progress" | "needs_lock" | "locked"
      payment_status: "unpaid" | "paid" | "refunded"
      product_kind: "product" | "heading"
      request_kind: "time_off" | "shift_swap" | "timesheet_fix" | "contract"
      sales_channel: "pos" | "kiosk" | "web" | "wolt" | "foodora" | "invoice"
      timesheet_status: "pending" | "approved" | "transferred"
      tip_distribution: "hours" | "equal"
      wage_kind: "base" | "supplement"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      absence_kind: ["vacation", "sick", "child_sick", "leave", "other"],
      access_role: ["full", "leader", "employee"],
      approval_status: ["pending", "approved", "rejected"],
      channel_kind: ["web", "wolt", "foodora"],
      channel_status: [
        "not_connected",
        "connected",
        "unpublished",
        "published",
        "paused",
      ],
      customer_platform: ["ios", "android", "web", "pos"],
      delivery_type: ["pickup", "delivery", "eat_in"],
      deviation_kind: [
        "late_in",
        "early_out",
        "missing_out",
        "overtime",
        "no_shift",
        "long_break",
      ],
      discount_kind: ["amount", "percent"],
      employment_type: ["fixed", "hourly"],
      order_status: ["new", "in_progress", "ready", "completed", "cancelled"],
      pay_period_status: ["in_progress", "needs_lock", "locked"],
      payment_status: ["unpaid", "paid", "refunded"],
      product_kind: ["product", "heading"],
      request_kind: ["time_off", "shift_swap", "timesheet_fix", "contract"],
      sales_channel: ["pos", "kiosk", "web", "wolt", "foodora", "invoice"],
      timesheet_status: ["pending", "approved", "transferred"],
      tip_distribution: ["hours", "equal"],
      wage_kind: ["base", "supplement"],
    },
  },
} as const
