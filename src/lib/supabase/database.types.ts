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
          sick_note: string | null
          starts_on: string
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days?: number | null
          employee_id: string
          ends_on: string
          id?: string
          kind: Database["public"]["Enums"]["absence_kind"]
          location_id: string
          note?: string | null
          sick_note?: string | null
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
          sick_note?: string | null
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
        ComputedFields: never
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
        ComputedFields: never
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
          settings: NonNullable<Json>
          status: Database["public"]["Enums"]["channel_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_id?: string | null
          guest_message?: string | null
          id?: string
          kind: Database["public"]["Enums"]["channel_kind"]
          location_id: string
          published_at?: string | null
          settings?: NonNullable<Json>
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
          settings?: NonNullable<Json>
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      ik_activities: {
        Row: {
          category: Database["public"]["Enums"]["ik_category"]
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          end_date: string | null
          frequency: Database["public"]["Enums"]["ik_frequency"]
          id: string
          interval_count: number
          is_active: boolean
          location_id: string
          remind_days_before: number
          responsible_id: string | null
          start_date: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["ik_category"]
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          end_date?: string | null
          frequency: Database["public"]["Enums"]["ik_frequency"]
          id?: string
          interval_count?: number
          is_active?: boolean
          location_id: string
          remind_days_before?: number
          responsible_id?: string | null
          start_date: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["ik_category"]
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          end_date?: string | null
          frequency?: Database["public"]["Enums"]["ik_frequency"]
          id?: string
          interval_count?: number
          is_active?: boolean
          location_id?: string
          remind_days_before?: number
          responsible_id?: string | null
          start_date?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_activities_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_activities_responsible_id_fkey"
            columns: ["responsible_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_activity_occurrences: {
        Row: {
          activity_id: string
          comment: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          done_at: string | null
          done_by: string | null
          due_date: string
          id: string
          location_id: string
          status: Database["public"]["Enums"]["ik_occurrence_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          comment?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          done_at?: string | null
          done_by?: string | null
          due_date: string
          id?: string
          location_id: string
          status?: Database["public"]["Enums"]["ik_occurrence_status"]
          updated_at?: string
        }
        Update: {
          activity_id?: string
          comment?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          done_at?: string | null
          done_by?: string | null
          due_date?: string
          id?: string
          location_id?: string
          status?: Database["public"]["Enums"]["ik_occurrence_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_activity_occurrences_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "ik_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_activity_occurrences_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_activity_occurrences_done_by_fkey"
            columns: ["done_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_activity_occurrences_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_attachments: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          entity: Database["public"]["Enums"]["ik_entity"]
          entity_id: string
          file_name: string
          id: string
          location_id: string
          mime_type: string
          path: string
          size_bytes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          entity: Database["public"]["Enums"]["ik_entity"]
          entity_id: string
          file_name: string
          id?: string
          location_id: string
          mime_type: string
          path: string
          size_bytes: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          entity?: Database["public"]["Enums"]["ik_entity"]
          entity_id?: string
          file_name?: string
          id?: string
          location_id?: string
          mime_type?: string
          path?: string
          size_bytes?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_attachments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_attachments_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_audit_log: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          id: number
          location_id: string
          new_data: Json | null
          old_data: Json | null
          row_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          id?: never
          location_id: string
          new_data?: Json | null
          old_data?: Json | null
          row_id: string
          table_name: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          id?: never
          location_id?: string
          new_data?: Json | null
          old_data?: Json | null
          row_id?: string
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_audit_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_audit_log_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_certifications: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          employee_id: string
          expires_on: string | null
          id: string
          issuer: string | null
          location_id: string
          note: string | null
          taken_on: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          employee_id: string
          expires_on?: string | null
          id?: string
          issuer?: string | null
          location_id: string
          note?: string | null
          taken_on?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          employee_id?: string
          expires_on?: string | null
          id?: string
          issuer?: string | null
          location_id?: string
          note?: string | null
          taken_on?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_certifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_certifications_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_certifications_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_cleaning_checklists: {
        Row: {
          area: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          frequency: Database["public"]["Enums"]["ik_frequency"]
          id: string
          is_active: boolean
          items: NonNullable<Json>
          location_id: string
          name: string
          sort_order: number
          timing: string | null
          updated_at: string
          weekday: number | null
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          frequency?: Database["public"]["Enums"]["ik_frequency"]
          id?: string
          is_active?: boolean
          items?: NonNullable<Json>
          location_id: string
          name: string
          sort_order?: number
          timing?: string | null
          updated_at?: string
          weekday?: number | null
        }
        Update: {
          area?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          frequency?: Database["public"]["Enums"]["ik_frequency"]
          id?: string
          is_active?: boolean
          items?: NonNullable<Json>
          location_id?: string
          name?: string
          sort_order?: number
          timing?: string | null
          updated_at?: string
          weekday?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ik_cleaning_checklists_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_cleaning_checklists_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_cleaning_logs: {
        Row: {
          checklist_id: string
          comment: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          done_at: string
          id: string
          items_done: NonNullable<Json>
          location_id: string
          performed_by: string | null
          period_start: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checklist_id: string
          comment?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          done_at?: string
          id?: string
          items_done?: NonNullable<Json>
          location_id: string
          performed_by?: string | null
          period_start?: string | null
          updated_at?: string
        }
        Update: {
          checklist_id?: string
          comment?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          done_at?: string
          id?: string
          items_done?: NonNullable<Json>
          location_id?: string
          performed_by?: string | null
          period_start?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_cleaning_logs_checklist_id_fkey"
            columns: ["checklist_id"]
            isOneToOne: false
            referencedRelation: "ik_cleaning_checklists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_cleaning_logs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_cleaning_logs_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_cleaning_logs_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_cold_units: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["ik_unit_kind"]
          location_id: string
          max_c: number
          min_c: number
          name: string
          placement: string | null
          qr_token: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          kind: Database["public"]["Enums"]["ik_unit_kind"]
          location_id: string
          max_c: number
          min_c: number
          name: string
          placement?: string | null
          qr_token?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["ik_unit_kind"]
          location_id?: string
          max_c?: number
          min_c?: number
          name?: string
          placement?: string | null
          qr_token?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_cold_units_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_cold_units_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_deviation_actions: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string
          deviation_id: string
          done_at: string | null
          done_by: string | null
          due_date: string | null
          id: string
          location_id: string
          responsible_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description: string
          deviation_id: string
          done_at?: string | null
          done_by?: string | null
          due_date?: string | null
          id?: string
          location_id: string
          responsible_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string
          deviation_id?: string
          done_at?: string | null
          done_by?: string | null
          due_date?: string | null
          id?: string
          location_id?: string
          responsible_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_deviation_actions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviation_actions_deviation_id_fkey"
            columns: ["deviation_id"]
            isOneToOne: false
            referencedRelation: "ik_deviations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviation_actions_done_by_fkey"
            columns: ["done_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviation_actions_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviation_actions_responsible_id_fkey"
            columns: ["responsible_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_deviation_events: {
        Row: {
          body: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deviation_id: string
          from_status: Database["public"]["Enums"]["ik_deviation_status"] | null
          id: string
          kind: Database["public"]["Enums"]["ik_event_kind"]
          location_id: string
          to_status: Database["public"]["Enums"]["ik_deviation_status"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deviation_id: string
          from_status?:
            | Database["public"]["Enums"]["ik_deviation_status"]
            | null
          id?: string
          kind?: Database["public"]["Enums"]["ik_event_kind"]
          location_id: string
          to_status?: Database["public"]["Enums"]["ik_deviation_status"] | null
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deviation_id?: string
          from_status?:
            | Database["public"]["Enums"]["ik_deviation_status"]
            | null
          id?: string
          kind?: Database["public"]["Enums"]["ik_event_kind"]
          location_id?: string
          to_status?: Database["public"]["Enums"]["ik_deviation_status"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_deviation_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviation_events_deviation_id_fkey"
            columns: ["deviation_id"]
            isOneToOne: false
            referencedRelation: "ik_deviations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviation_events_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_deviations: {
        Row: {
          category: Database["public"]["Enums"]["ik_category"]
          cause: string | null
          closed_at: string | null
          closed_by: string | null
          closing_comment: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          due_date: string | null
          id: string
          immediate_action: string | null
          location_id: string
          number: number
          occurred_at: string
          performed_by: string | null
          person_involved: string | null
          place: string | null
          responsible_id: string | null
          severity: Database["public"]["Enums"]["ik_severity"]
          source: Database["public"]["Enums"]["ik_deviation_source"]
          status: Database["public"]["Enums"]["ik_deviation_status"]
          title: string
          unit_id: string | null
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["ik_category"]
          cause?: string | null
          closed_at?: string | null
          closed_by?: string | null
          closing_comment?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          immediate_action?: string | null
          location_id: string
          number?: number
          occurred_at?: string
          performed_by?: string | null
          person_involved?: string | null
          place?: string | null
          responsible_id?: string | null
          severity?: Database["public"]["Enums"]["ik_severity"]
          source?: Database["public"]["Enums"]["ik_deviation_source"]
          status?: Database["public"]["Enums"]["ik_deviation_status"]
          title: string
          unit_id?: string | null
          updated_at?: string
          year?: number
        }
        Update: {
          category?: Database["public"]["Enums"]["ik_category"]
          cause?: string | null
          closed_at?: string | null
          closed_by?: string | null
          closing_comment?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          immediate_action?: string | null
          location_id?: string
          number?: number
          occurred_at?: string
          performed_by?: string | null
          person_involved?: string | null
          place?: string | null
          responsible_id?: string | null
          severity?: Database["public"]["Enums"]["ik_severity"]
          source?: Database["public"]["Enums"]["ik_deviation_source"]
          status?: Database["public"]["Enums"]["ik_deviation_status"]
          title?: string
          unit_id?: string | null
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "ik_deviations_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviations_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviations_responsible_id_fkey"
            columns: ["responsible_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_deviations_unit_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "ik_cold_units"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_goods_receipts: {
        Row: {
          accepted: boolean
          comment: string | null
          created_at: string
          created_by: string | null
          dates_ok: boolean
          deleted_at: string | null
          deviation_id: string | null
          id: string
          items: string | null
          labelling_ok: boolean
          location_id: string
          packaging_ok: boolean
          performed_by: string | null
          purchase_order_id: string | null
          received_at: string
          supplier: string
          supplier_id: string | null
          temperature_c: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted?: boolean
          comment?: string | null
          created_at?: string
          created_by?: string | null
          dates_ok?: boolean
          deleted_at?: string | null
          deviation_id?: string | null
          id?: string
          items?: string | null
          labelling_ok?: boolean
          location_id: string
          packaging_ok?: boolean
          performed_by?: string | null
          purchase_order_id?: string | null
          received_at?: string
          supplier: string
          supplier_id?: string | null
          temperature_c?: number | null
          updated_at?: string
        }
        Update: {
          accepted?: boolean
          comment?: string | null
          created_at?: string
          created_by?: string | null
          dates_ok?: boolean
          deleted_at?: string | null
          deviation_id?: string | null
          id?: string
          items?: string | null
          labelling_ok?: boolean
          location_id?: string
          packaging_ok?: boolean
          performed_by?: string | null
          purchase_order_id?: string | null
          received_at?: string
          supplier?: string
          supplier_id?: string | null
          temperature_c?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_goods_receipts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_goods_receipts_deviation_id_fkey"
            columns: ["deviation_id"]
            isOneToOne: false
            referencedRelation: "ik_deviations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_goods_receipts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_goods_receipts_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_goods_receipts_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_goods_receipts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_handbook_acks: {
        Row: {
          acknowledged_at: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          location_id: string
          updated_at: string
          user_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          location_id: string
          updated_at?: string
          user_id?: string
          version_id: string
        }
        Update: {
          acknowledged_at?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          location_id?: string
          updated_at?: string
          user_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_handbook_acks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_handbook_acks_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_handbook_acks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_handbook_acks_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "ik_handbook_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_handbook_versions: {
        Row: {
          change_note: string | null
          content: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          handbook_id: string
          id: string
          location_id: string
          published_at: string | null
          published_by: string | null
          requires_ack: boolean
          updated_at: string
          version_no: number
        }
        ComputedFields: never
        Insert: {
          change_note?: string | null
          content?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          handbook_id: string
          id?: string
          location_id: string
          published_at?: string | null
          published_by?: string | null
          requires_ack?: boolean
          updated_at?: string
          version_no: number
        }
        Update: {
          change_note?: string | null
          content?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          handbook_id?: string
          id?: string
          location_id?: string
          published_at?: string | null
          published_by?: string | null
          requires_ack?: boolean
          updated_at?: string
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "ik_handbook_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_handbook_versions_handbook_id_fkey"
            columns: ["handbook_id"]
            isOneToOne: false
            referencedRelation: "ik_handbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_handbook_versions_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_handbook_versions_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_handbooks: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          current_version_id: string | null
          deleted_at: string | null
          id: string
          location_id: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          current_version_id?: string | null
          deleted_at?: string | null
          id?: string
          location_id: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          current_version_id?: string | null
          deleted_at?: string | null
          id?: string
          location_id?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_handbooks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_handbooks_current_version_fkey"
            columns: ["current_version_id"]
            isOneToOne: false
            referencedRelation: "ik_handbook_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_handbooks_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_risk_actions: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string
          done_at: string | null
          due_date: string | null
          id: string
          item_id: string
          location_id: string
          responsible_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description: string
          done_at?: string | null
          due_date?: string | null
          id?: string
          item_id: string
          location_id: string
          responsible_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string
          done_at?: string | null
          due_date?: string | null
          id?: string
          item_id?: string
          location_id?: string
          responsible_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_risk_actions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_risk_actions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "ik_risk_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_risk_actions_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_risk_actions_responsible_id_fkey"
            columns: ["responsible_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_risk_assessments: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          area: string | null
          category: Database["public"]["Enums"]["ik_category"]
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          location_id: string
          next_review_on: string | null
          reviewed_on: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          area?: string | null
          category?: Database["public"]["Enums"]["ik_category"]
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          location_id: string
          next_review_on?: string | null
          reviewed_on?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          area?: string | null
          category?: Database["public"]["Enums"]["ik_category"]
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          location_id?: string
          next_review_on?: string | null
          reviewed_on?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_risk_assessments_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_risk_assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_risk_assessments_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_risk_items: {
        Row: {
          assessment_id: string
          consequence: number
          consequence_text: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          existing_measures: string | null
          hazard: string
          id: string
          level: Database["public"]["Enums"]["ik_risk_level"] | null
          location_id: string
          probability: number
          score: number | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          consequence: number
          consequence_text?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          existing_measures?: string | null
          hazard: string
          id?: string
          level?: never
          location_id: string
          probability: number
          score?: never
          sort_order?: number
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          consequence?: number
          consequence_text?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          existing_measures?: string | null
          hazard?: string
          id?: string
          level?: never
          location_id?: string
          probability?: number
          score?: never
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_risk_items_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "ik_risk_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_risk_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_risk_items_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_settings: {
        Row: {
          created_at: string
          created_by: string | null
          daily_check_hour: number
          deleted_at: string | null
          food_safety_responsible_id: string | null
          general_manager_id: string | null
          hms_responsible_id: string | null
          id: string
          location_id: string
          safety_rep_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          daily_check_hour?: number
          deleted_at?: string | null
          food_safety_responsible_id?: string | null
          general_manager_id?: string | null
          hms_responsible_id?: string | null
          id?: string
          location_id: string
          safety_rep_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          daily_check_hour?: number
          deleted_at?: string | null
          food_safety_responsible_id?: string | null
          general_manager_id?: string | null
          hms_responsible_id?: string | null
          id?: string
          location_id?: string
          safety_rep_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ik_settings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_settings_food_safety_responsible_id_fkey"
            columns: ["food_safety_responsible_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_settings_general_manager_id_fkey"
            columns: ["general_manager_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_settings_hms_responsible_id_fkey"
            columns: ["hms_responsible_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_settings_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: true
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_settings_safety_rep_id_fkey"
            columns: ["safety_rep_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      ik_temperature_logs: {
        Row: {
          comment: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deviation_id: string | null
          id: string
          location_id: string
          measured_at: string
          performed_by: string | null
          unit_id: string
          updated_at: string
          value_c: number
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deviation_id?: string | null
          id?: string
          location_id: string
          measured_at?: string
          performed_by?: string | null
          unit_id: string
          updated_at?: string
          value_c: number
        }
        Update: {
          comment?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deviation_id?: string | null
          id?: string
          location_id?: string
          measured_at?: string
          performed_by?: string | null
          unit_id?: string
          updated_at?: string
          value_c?: number
        }
        Relationships: [
          {
            foreignKeyName: "ik_temperature_logs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_temperature_logs_deviation_id_fkey"
            columns: ["deviation_id"]
            isOneToOne: false
            referencedRelation: "ik_deviations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_temperature_logs_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_temperature_logs_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ik_temperature_logs_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "ik_cold_units"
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
        ComputedFields: never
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
        ComputedFields: never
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
      news_reads: {
        Row: {
          location_id: string
          news_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          location_id: string
          news_id: string
          read_at?: string
          user_id?: string
        }
        Update: {
          location_id?: string
          news_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_reads_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_reads_news_id_fkey"
            columns: ["news_id"]
            isOneToOne: false
            referencedRelation: "news_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_prefs: {
        Row: {
          off: string[]
          push_off: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          off?: string[]
          push_off?: string[]
          updated_at?: string
          user_id?: string
        }
        Update: {
          off?: string[]
          push_off?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          dedupe_key: string | null
          id: string
          kind: string
          location_id: string | null
          read_at: string | null
          title: string
          url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          dedupe_key?: string | null
          id?: string
          kind: string
          location_id?: string | null
          read_at?: string | null
          title: string
          url?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          dedupe_key?: string | null
          id?: string
          kind?: string
          location_id?: string | null
          read_at?: string | null
          title?: string
          url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
          options: NonNullable<Json>
          order_id: string
          product_id: string | null
          quantity: number
          total_ore: number
          unit_price_ore: number
          vat_rate_bp: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          location_id: string
          name: string
          options?: NonNullable<Json>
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
          options?: NonNullable<Json>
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
        ComputedFields: never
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
        ComputedFields: never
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
      pay_extras: {
        Row: {
          absence_id: string | null
          amount_ore: number
          basis: string | null
          created_at: string
          days: number | null
          decided_at: string | null
          decided_by: string | null
          employee_id: string
          export_id: string | null
          id: string
          kind: string
          location_id: string
          minutes: number | null
          pay_date: string
          rate_ore: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          absence_id?: string | null
          amount_ore?: number
          basis?: string | null
          created_at?: string
          days?: number | null
          decided_at?: string | null
          decided_by?: string | null
          employee_id: string
          export_id?: string | null
          id?: string
          kind: string
          location_id: string
          minutes?: number | null
          pay_date: string
          rate_ore?: number
          status?: string
          updated_at?: string
        }
        Update: {
          absence_id?: string | null
          amount_ore?: number
          basis?: string | null
          created_at?: string
          days?: number | null
          decided_at?: string | null
          decided_by?: string | null
          employee_id?: string
          export_id?: string | null
          id?: string
          kind?: string
          location_id?: string
          minutes?: number | null
          pay_date?: string
          rate_ore?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pay_extras_absence_id_fkey"
            columns: ["absence_id"]
            isOneToOne: false
            referencedRelation: "absences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_extras_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_extras_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_extras_export_id_fkey"
            columns: ["export_id"]
            isOneToOne: false
            referencedRelation: "payroll_exports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_extras_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
          allergens: string[]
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
        ComputedFields: never
        Insert: {
          allergens?: string[]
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
          allergens?: string[]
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
          allergens: string[] | null
          allergens_checked_at: string | null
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
          may_contain: string[]
          name: string
          nutrition: Json | null
          portion_g: number | null
          price_ore: number
          sell_online: boolean
          sell_pos: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allergens?: string[] | null
          allergens_checked_at?: string | null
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
          may_contain?: string[]
          name: string
          nutrition?: Json | null
          portion_g?: number | null
          price_ore?: number
          sell_online?: boolean
          sell_pos?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          allergens?: string[] | null
          allergens_checked_at?: string | null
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
          may_contain?: string[]
          name?: string
          nutrition?: Json | null
          portion_g?: number | null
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
          in_accuracy_m: number | null
          in_distance_m: number | null
          in_geo: string | null
          location_id: string
          missing_out: boolean
          out_accuracy_m: number | null
          out_distance_m: number | null
          out_geo: string | null
          punched_in_at: string
          punched_out_at: string | null
          shift_id: string | null
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          break_minutes?: number
          created_at?: string
          employee_id: string
          id?: string
          in_accuracy_m?: number | null
          in_distance_m?: number | null
          in_geo?: string | null
          location_id: string
          missing_out?: boolean
          out_accuracy_m?: number | null
          out_distance_m?: number | null
          out_geo?: string | null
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
          in_accuracy_m?: number | null
          in_distance_m?: number | null
          in_geo?: string | null
          location_id?: string
          missing_out?: boolean
          out_accuracy_m?: number | null
          out_distance_m?: number | null
          out_geo?: string | null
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
      purchase_order_lines: {
        Row: {
          created_at: string
          id: string
          item_id: string
          location_id: string
          order_unit_factor: number
          order_unit_name: string
          purchase_order_id: string
          qty: number
          sort_order: number
          supplier_article_no: string | null
          unit_price_ore: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          location_id: string
          order_unit_factor: number
          order_unit_name: string
          purchase_order_id: string
          qty: number
          sort_order?: number
          supplier_article_no?: string | null
          unit_price_ore?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          location_id?: string
          order_unit_factor?: number
          order_unit_name?: string
          purchase_order_id?: string
          qty?: number
          sort_order?: number
          supplier_article_no?: string | null
          unit_price_ore?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_lines_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_lines_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          closed_at: string | null
          created_at: string
          created_by: string | null
          expected_date: string | null
          id: string
          location_id: string
          note: string | null
          number: number
          sent_at: string | null
          sent_by: string | null
          status: Database["public"]["Enums"]["purchase_order_status"]
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          expected_date?: string | null
          id?: string
          location_id: string
          note?: string | null
          number?: number
          sent_at?: string | null
          sent_by?: string | null
          status?: Database["public"]["Enums"]["purchase_order_status"]
          supplier_id: string
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          expected_date?: string | null
          id?: string
          location_id?: string
          note?: string | null
          number?: number
          sent_at?: string | null
          sent_by?: string | null
          status?: Database["public"]["Enums"]["purchase_order_status"]
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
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
        ComputedFields: never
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
          payload: NonNullable<Json>
          punch_id: string | null
          shift_id: string | null
          starts_on: string | null
          status: Database["public"]["Enums"]["approval_status"]
          target_employee_id: string | null
          updated_at: string
        }
        ComputedFields: never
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
          payload?: NonNullable<Json>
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
          payload?: NonNullable<Json>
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
        ComputedFields: never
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
          shifts: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          id?: string
          location_id: string
          name: string
          shifts?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          id?: string
          location_id?: string
          name?: string
          shifts?: NonNullable<Json>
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
          child_sick_employer_days: number
          child_sick_wage_code: string | null
          company_name: string | null
          egenmelding_max_days: number
          egenmelding_max_times: number
          grunnbelop_ore: number
          holiday_off_wage_code: string
          holiday_pct_bp: number
          holiday_wage_code: string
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
          punch_geofence_enabled: boolean
          punch_lat: number | null
          punch_lng: number | null
          punch_radius_m: number
          punch_rounding_minutes: number
          sick_employer_days: number
          sick_wage_code: string | null
          tip_distribution: Database["public"]["Enums"]["tip_distribution"]
          tripletex_status: string
          updated_at: string
          weekly_labor_budget_ore: number
        }
        ComputedFields: never
        Insert: {
          ai_enabled?: boolean
          ai_instructions?: string | null
          auto_break_minutes?: number
          break_threshold_minutes?: number
          child_sick_employer_days?: number
          child_sick_wage_code?: string | null
          company_name?: string | null
          egenmelding_max_days?: number
          egenmelding_max_times?: number
          grunnbelop_ore?: number
          holiday_off_wage_code?: string
          holiday_pct_bp?: number
          holiday_wage_code?: string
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
          punch_geofence_enabled?: boolean
          punch_lat?: number | null
          punch_lng?: number | null
          punch_radius_m?: number
          punch_rounding_minutes?: number
          sick_employer_days?: number
          sick_wage_code?: string | null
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
          child_sick_employer_days?: number
          child_sick_wage_code?: string | null
          company_name?: string | null
          egenmelding_max_days?: number
          egenmelding_max_times?: number
          grunnbelop_ore?: number
          holiday_off_wage_code?: string
          holiday_pct_bp?: number
          holiday_wage_code?: string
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
          punch_geofence_enabled?: boolean
          punch_lat?: number | null
          punch_lng?: number | null
          punch_radius_m?: number
          punch_rounding_minutes?: number
          sick_employer_days?: number
          sick_wage_code?: string | null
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
      shift_drafts: {
        Row: {
          break_minutes: number
          changed_by: string | null
          department_id: string
          employee_id: string | null
          ends_at: string
          is_deleted: boolean
          location_id: string
          note: string | null
          shift_id: string
          staff_role_id: string | null
          starts_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          break_minutes?: number
          changed_by?: string | null
          department_id: string
          employee_id?: string | null
          ends_at: string
          is_deleted?: boolean
          location_id: string
          note?: string | null
          shift_id: string
          staff_role_id?: string | null
          starts_at: string
          updated_at?: string
        }
        Update: {
          break_minutes?: number
          changed_by?: string | null
          department_id?: string
          employee_id?: string | null
          ends_at?: string
          is_deleted?: boolean
          location_id?: string
          note?: string | null
          shift_id?: string
          staff_role_id?: string | null
          starts_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_drafts_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_drafts_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_drafts_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_drafts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_drafts_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: true
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_drafts_staff_role_id_fkey"
            columns: ["staff_role_id"]
            isOneToOne: false
            referencedRelation: "staff_roles"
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      stock_audit_log: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          id: number
          location_id: string | null
          new_data: Json | null
          old_data: Json | null
          organization_id: string
          row_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          id?: never
          location_id?: string | null
          new_data?: Json | null
          old_data?: Json | null
          organization_id: string
          row_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          id?: never
          location_id?: string | null
          new_data?: Json | null
          old_data?: Json | null
          organization_id?: string
          row_id?: string | null
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_audit_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_audit_log_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_audit_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          organization_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          organization_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_categories_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_count_lines: {
        Row: {
          counted_at: string | null
          counted_by: string | null
          counted_qty: number | null
          created_at: string
          expected_qty: number | null
          id: string
          item_id: string
          location_id: string
          stock_count_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          counted_at?: string | null
          counted_by?: string | null
          counted_qty?: number | null
          created_at?: string
          expected_qty?: number | null
          id?: string
          item_id: string
          location_id: string
          stock_count_id: string
          updated_at?: string
        }
        Update: {
          counted_at?: string | null
          counted_by?: string | null
          counted_qty?: number | null
          created_at?: string
          expected_qty?: number | null
          id?: string
          item_id?: string
          location_id?: string
          stock_count_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_count_lines_counted_by_fkey"
            columns: ["counted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_lines_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_lines_stock_count_id_fkey"
            columns: ["stock_count_id"]
            isOneToOne: false
            referencedRelation: "stock_counts"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_counts: {
        Row: {
          category_id: string | null
          created_at: string
          created_by: string | null
          finished_at: string | null
          finished_by: string | null
          id: string
          location_id: string
          note: string | null
          status: Database["public"]["Enums"]["stock_count_status"]
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          finished_at?: string | null
          finished_by?: string | null
          id?: string
          location_id: string
          note?: string | null
          status?: Database["public"]["Enums"]["stock_count_status"]
          title?: string | null
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          finished_at?: string | null
          finished_by?: string | null
          id?: string
          location_id?: string
          note?: string | null
          status?: Database["public"]["Enums"]["stock_count_status"]
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_counts_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "stock_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_finished_by_fkey"
            columns: ["finished_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_item_settings: {
        Row: {
          created_at: string
          item_id: string
          location_id: string
          max_qty: number | null
          min_qty: number | null
          shelf: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          item_id: string
          location_id: string
          max_qty?: number | null
          min_qty?: number | null
          shelf?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          item_id?: string
          location_id?: string
          max_qty?: number | null
          min_qty?: number | null
          shelf?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_item_settings_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_item_settings_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_items: {
        Row: {
          article_no: string | null
          base_unit: Database["public"]["Enums"]["stock_unit"]
          category_id: string | null
          created_at: string
          created_by: string | null
          default_max_qty: number | null
          default_min_qty: number | null
          epd_nr: string | null
          gtin: string | null
          id: string
          is_active: boolean
          lead_time_days: number
          name: string
          note: string | null
          order_unit_factor: number
          order_unit_name: string
          organization_id: string
          price_ore: number | null
          producer_id: string | null
          supplier_article_no: string | null
          supplier_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_no?: string | null
          base_unit?: Database["public"]["Enums"]["stock_unit"]
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          default_max_qty?: number | null
          default_min_qty?: number | null
          epd_nr?: string | null
          gtin?: string | null
          id?: string
          is_active?: boolean
          lead_time_days?: number
          name: string
          note?: string | null
          order_unit_factor?: number
          order_unit_name?: string
          organization_id: string
          price_ore?: number | null
          producer_id?: string | null
          supplier_article_no?: string | null
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          article_no?: string | null
          base_unit?: Database["public"]["Enums"]["stock_unit"]
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          default_max_qty?: number | null
          default_min_qty?: number | null
          epd_nr?: string | null
          gtin?: string | null
          id?: string
          is_active?: boolean
          lead_time_days?: number
          name?: string
          note?: string | null
          order_unit_factor?: number
          order_unit_name?: string
          organization_id?: string
          price_ore?: number | null
          producer_id?: string | null
          supplier_article_no?: string | null
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "stock_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_items_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          comment: string | null
          corrects_id: string | null
          created_at: string
          created_by: string | null
          id: string
          item_id: string
          location_id: string
          occurred_at: string
          order_item_id: string | null
          purchase_order_line_id: string | null
          qty: number
          stock_count_id: string | null
          type: Database["public"]["Enums"]["stock_movement_type"]
          unit_cost_ore: number | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          corrects_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          item_id: string
          location_id: string
          occurred_at?: string
          order_item_id?: string | null
          purchase_order_line_id?: string | null
          qty: number
          stock_count_id?: string | null
          type: Database["public"]["Enums"]["stock_movement_type"]
          unit_cost_ore?: number | null
        }
        Update: {
          comment?: string | null
          corrects_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string
          location_id?: string
          occurred_at?: string
          order_item_id?: string | null
          purchase_order_line_id?: string | null
          qty?: number
          stock_count_id?: string | null
          type?: Database["public"]["Enums"]["stock_movement_type"]
          unit_cost_ore?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_corrects_id_fkey"
            columns: ["corrects_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_purchase_order_line_id_fkey"
            columns: ["purchase_order_line_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_stock_count_id_fkey"
            columns: ["stock_count_id"]
            isOneToOne: false
            referencedRelation: "stock_counts"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_recipe_lines: {
        Row: {
          created_at: string
          id: string
          item_id: string
          location_id: string
          product_id: string
          qty: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          location_id: string
          product_id: string
          qty: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          location_id?: string
          product_id?: string
          qty?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_recipe_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_recipe_lines_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_recipe_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_delivery_slots: {
        Row: {
          created_at: string
          delivery_weekday: number
          id: string
          order_cutoff: string
          order_weekday: number
          organization_id: string
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_weekday: number
          id?: string
          order_cutoff?: string
          order_weekday: number
          organization_id: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_weekday?: number
          id?: string
          order_cutoff?: string
          order_weekday?: number
          organization_id?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_delivery_slots_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_delivery_slots_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          contact_name: string | null
          created_at: string
          created_by: string | null
          customer_number: string | null
          email: string | null
          id: string
          is_active: boolean
          is_producer: boolean
          is_supplier: boolean
          min_order_ore: number | null
          name: string
          note: string | null
          order_email: string | null
          order_method: Database["public"]["Enums"]["supplier_order_method"]
          organization_id: string
          phone: string | null
          portal_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          customer_number?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          is_producer?: boolean
          is_supplier?: boolean
          min_order_ore?: number | null
          name: string
          note?: string | null
          order_email?: string | null
          order_method?: Database["public"]["Enums"]["supplier_order_method"]
          organization_id: string
          phone?: string | null
          portal_url?: string | null
          updated_at?: string
        }
        Update: {
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          customer_number?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          is_producer?: boolean
          is_supplier?: boolean
          min_order_ore?: number | null
          name?: string
          note?: string | null
          order_email?: string | null
          order_method?: Database["public"]["Enums"]["supplier_order_method"]
          organization_id?: string
          phone?: string | null
          portal_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppliers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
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
        ComputedFields: never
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
        ComputedFields: never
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
          actual_in: string | null
          actual_out: string | null
          approved_at: string | null
          approved_by: string | null
          created_at: string
          department_id: string | null
          employee_id: string
          export_id: string | null
          flags: string[]
          id: string
          location_id: string
          note: string | null
          paid_minutes: number
          planned_end: string | null
          planned_start: string | null
          punch_id: string | null
          punched_in: string | null
          punched_out: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          shift_id: string | null
          staff_role_id: string | null
          status: Database["public"]["Enums"]["timesheet_status"]
          unpaid_break_minutes: number
          updated_at: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          actual_in?: string | null
          actual_out?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          department_id?: string | null
          employee_id: string
          export_id?: string | null
          flags?: string[]
          id?: string
          location_id: string
          note?: string | null
          paid_minutes?: number
          planned_end?: string | null
          planned_start?: string | null
          punch_id?: string | null
          punched_in?: string | null
          punched_out?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shift_id?: string | null
          staff_role_id?: string | null
          status?: Database["public"]["Enums"]["timesheet_status"]
          unpaid_break_minutes?: number
          updated_at?: string
          work_date: string
        }
        Update: {
          actual_in?: string | null
          actual_out?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          department_id?: string | null
          employee_id?: string
          export_id?: string | null
          flags?: string[]
          id?: string
          location_id?: string
          note?: string | null
          paid_minutes?: number
          planned_end?: string | null
          planned_start?: string | null
          punch_id?: string | null
          punched_in?: string | null
          punched_out?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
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
            foreignKeyName: "timesheet_entries_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      stock_on_hand: {
        Row: {
          item_id: string | null
          last_movement_at: string | null
          location_id: string | null
          qty: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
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
      finish_stock_count: { Args: { p_count: string }; Returns: number }
      forget_customer: { Args: { p_customer: string }; Returns: undefined }
      generate_timesheets: {
        Args: { loc: string; p_from: string; p_to: string }
        Returns: number
      }
      has_password: { Args: Record<PropertyKey, never>; Returns: boolean }
      ik_cleaning_complete: {
        Args: {
          p_checklist: string
          p_comment: string
          p_performed_by?: string
          p_period: string
        }
        Returns: string
      }
      ik_cleaning_tick: {
        Args: {
          p_checklist: string
          p_done: boolean
          p_item: string
          p_performed_by?: string
          p_period: string
        }
        Returns: string
      }
      ik_dashboard: { Args: { loc: string }; Returns: Json }
      ik_generate_occurrences: {
        Args: { loc: string; p_from: string; p_to: string }
        Returns: number
      }
      ik_staff_today: {
        Args: { p_location: string }
        Returns: {
          id: string
          name: string
          on_shift: boolean
        }[]
      }
      notify_employees: {
        Args: {
          employee_ids: string[]
          p_body: string
          p_title: string
          p_url?: string
        }
        Returns: number
      }
      publish_shifts: {
        Args: {
          p_department?: string
          p_from: string
          p_location: string
          p_to: string
        }
        Returns: {
          employee_id: string
          kind: string
          new_end: string
          new_start: string
          old_end: string
          old_start: string
        }[]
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
      resolve_timesheet_entry: {
        Args: { p_action: string; p_id: string }
        Returns: undefined
      }
      sales_stats: {
        Args: {
          loc: string
          p_channels?: Database["public"]["Enums"]["sales_channel"][]
          p_from: string
          p_to: string
        }
        Returns: Json
      }
      stock_suggestions: {
        Args: {
          p_cover_days?: number
          p_days?: number
          p_location: string
          p_method?: string
        }
        Returns: {
          avg_daily_use: number
          item_id: string
          max_qty: number
          min_qty: number
          need_qty: number
          on_hand: number
          on_order: number
          order_unit_factor: number
          reorder_point: number
          suggested_units: number
          supplier_id: string
          target_qty: number
        }[]
      }
    }
    Enums: {
      absence_kind: "vacation" | "sick" | "child_sick" | "leave" | "other"
      access_role: "full" | "leader" | "employee" | "kitchen"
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
      ik_category: "hms" | "mattrygghet" | "miljo" | "kunde"
      ik_deviation_source: "manuell" | "temperatur" | "varemottak"
      ik_deviation_status: "apen" | "under_behandling" | "lukket"
      ik_entity: "avvik" | "varemottak" | "handbok" | "sertifikat" | "risiko"
      ik_event_kind: "kommentar" | "status" | "tiltak"
      ik_frequency:
        | "daglig"
        | "ukentlig"
        | "manedlig"
        | "kvartalsvis"
        | "halvarlig"
        | "arlig"
      ik_occurrence_status: "planlagt" | "utfort" | "hoppet_over"
      ik_risk_level: "lav" | "middels" | "hoy"
      ik_severity: "lav" | "middels" | "hoy" | "kritisk"
      ik_unit_kind: "kjol" | "frys" | "varmholding"
      order_status: "new" | "in_progress" | "ready" | "completed" | "cancelled"
      pay_period_status: "in_progress" | "needs_lock" | "locked"
      payment_status: "unpaid" | "paid" | "refunded"
      product_kind: "product" | "heading"
      purchase_order_status:
        | "utkast"
        | "sendt"
        | "delvis_mottatt"
        | "mottatt"
        | "kansellert"
      request_kind: "time_off" | "shift_swap" | "timesheet_fix" | "contract"
      sales_channel: "pos" | "kiosk" | "web" | "wolt" | "foodora" | "invoice"
      stock_count_status: "pagar" | "fullfort" | "forkastet"
      stock_movement_type: "mottak" | "telling" | "svinn" | "intern" | "salg"
      stock_unit: "stk" | "kg" | "liter" | "g" | "pakke"
      supplier_order_method: "epost" | "portal" | "telefon" | "edi"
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
      access_role: ["full", "leader", "employee", "kitchen"],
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
      ik_category: ["hms", "mattrygghet", "miljo", "kunde"],
      ik_deviation_source: ["manuell", "temperatur", "varemottak"],
      ik_deviation_status: ["apen", "under_behandling", "lukket"],
      ik_entity: ["avvik", "varemottak", "handbok", "sertifikat", "risiko"],
      ik_event_kind: ["kommentar", "status", "tiltak"],
      ik_frequency: [
        "daglig",
        "ukentlig",
        "manedlig",
        "kvartalsvis",
        "halvarlig",
        "arlig",
      ],
      ik_occurrence_status: ["planlagt", "utfort", "hoppet_over"],
      ik_risk_level: ["lav", "middels", "hoy"],
      ik_severity: ["lav", "middels", "hoy", "kritisk"],
      ik_unit_kind: ["kjol", "frys", "varmholding"],
      order_status: ["new", "in_progress", "ready", "completed", "cancelled"],
      pay_period_status: ["in_progress", "needs_lock", "locked"],
      payment_status: ["unpaid", "paid", "refunded"],
      product_kind: ["product", "heading"],
      purchase_order_status: [
        "utkast",
        "sendt",
        "delvis_mottatt",
        "mottatt",
        "kansellert",
      ],
      request_kind: ["time_off", "shift_swap", "timesheet_fix", "contract"],
      sales_channel: ["pos", "kiosk", "web", "wolt", "foodora", "invoice"],
      stock_count_status: ["pagar", "fullfort", "forkastet"],
      stock_movement_type: ["mottak", "telling", "svinn", "intern", "salg"],
      stock_unit: ["stk", "kg", "liter", "g", "pakke"],
      supplier_order_method: ["epost", "portal", "telefon", "edi"],
      timesheet_status: ["pending", "approved", "transferred"],
      tip_distribution: ["hours", "equal"],
      wage_kind: ["base", "supplement"],
    },
  },
} as const
