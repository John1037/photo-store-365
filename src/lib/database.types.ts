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
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      albums: {
        Row: {
          cover_set_id: string | null
          created_at: string
          description: string | null
          id: string
          metadata: NonNullable<Json>
          name: string
          project_id: string
          settings: NonNullable<Json>
          settings_custom: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cover_set_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          metadata?: NonNullable<Json>
          name: string
          project_id: string
          settings?: NonNullable<Json>
          settings_custom?: boolean
          updated_at?: string
          user_id?: string
        }
        Update: {
          cover_set_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          metadata?: NonNullable<Json>
          name?: string
          project_id?: string
          settings?: NonNullable<Json>
          settings_custom?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "albums_cover_set_fk"
            columns: ["cover_set_id"]
            isOneToOne: false
            referencedRelation: "sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "albums_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      photos: {
        Row: {
          caption: string | null
          created_at: string
          file_modified_at: string | null
          file_size: number | null
          height: number | null
          id: string
          metadata: NonNullable<Json>
          mime_type: string | null
          missing: boolean
          rating: number | null
          relative_path: string
          set_id: string
          sort_order: number
          taken_at: string | null
          updated_at: string
          user_id: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          file_modified_at?: string | null
          file_size?: number | null
          height?: number | null
          id?: string
          metadata?: NonNullable<Json>
          mime_type?: string | null
          missing?: boolean
          rating?: number | null
          relative_path: string
          set_id: string
          sort_order?: number
          taken_at?: string | null
          updated_at?: string
          user_id?: string
          width?: number | null
        }
        Update: {
          caption?: string | null
          created_at?: string
          file_modified_at?: string | null
          file_size?: number | null
          height?: number | null
          id?: string
          metadata?: NonNullable<Json>
          mime_type?: string | null
          missing?: boolean
          rating?: number | null
          relative_path?: string
          set_id?: string
          sort_order?: number
          taken_at?: string | null
          updated_at?: string
          user_id?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "photos_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "sets"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          cover_album_id: string | null
          cover_set_id: string | null
          created_at: string
          description: string | null
          id: string
          metadata: NonNullable<Json>
          name: string
          settings: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cover_album_id?: string | null
          cover_set_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          metadata?: NonNullable<Json>
          name: string
          settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Update: {
          cover_album_id?: string | null
          cover_set_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          metadata?: NonNullable<Json>
          name?: string
          settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_cover_album_id_fkey"
            columns: ["cover_album_id"]
            isOneToOne: false
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_cover_set_fk"
            columns: ["cover_set_id"]
            isOneToOne: false
            referencedRelation: "sets"
            referencedColumns: ["id"]
          },
        ]
      }
      sets: {
        Row: {
          album_id: string
          cover_crops: NonNullable<Json>
          cover_photo_id: string | null
          created_at: string
          description: string | null
          id: string
          include_subfolders: boolean
          last_scanned_at: string | null
          metadata: NonNullable<Json>
          name: string
          photo_count: number
          settings: NonNullable<Json>
          settings_custom: boolean
          source_config: NonNullable<Json>
          source_label: string
          source_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          album_id: string
          cover_crops?: NonNullable<Json>
          cover_photo_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          include_subfolders?: boolean
          last_scanned_at?: string | null
          metadata?: NonNullable<Json>
          name: string
          photo_count?: number
          settings?: NonNullable<Json>
          settings_custom?: boolean
          source_config?: NonNullable<Json>
          source_label: string
          source_type?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          album_id?: string
          cover_crops?: NonNullable<Json>
          cover_photo_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          include_subfolders?: boolean
          last_scanned_at?: string | null
          metadata?: NonNullable<Json>
          name?: string
          photo_count?: number
          settings?: NonNullable<Json>
          settings_custom?: boolean
          source_config?: NonNullable<Json>
          source_label?: string
          source_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sets_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sets_cover_photo_fk"
            columns: ["cover_photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          album_cascade: string
          created_at: string
          project_cascade: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          album_cascade?: string
          created_at?: string
          project_cascade?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          album_cascade?: string
          created_at?: string
          project_cascade?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
