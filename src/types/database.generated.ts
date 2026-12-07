
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "public": {
          Tables: {
            "activity_logs": {
                  Row: {
                    "action": string,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"metadata": NonNullable<Json>,"project_id": string | null,"summary": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: string,"metadata"?: NonNullable<Json>,"project_id"?: string | null,"summary": string,"user_id"?: string
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"metadata"?: NonNullable<Json>,"project_id"?: string | null,"summary"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_project_owner_fk"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "bucket": string,"created_at": string,"deleted_at": string | null,"display_name": string,"id": string,"mime_type": string,"original_name": string,"project_id": string | null,"reservation_expires_at": string | null,"sha256": string | null,"size_bytes": number,"storage_path": string,"updated_at": string,"upload_status": string,"user_id": string,"virtual_folder": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket"?: string,"created_at"?: string,"deleted_at"?: string | null,"display_name": string,"id"?: string,"mime_type": string,"original_name": string,"project_id"?: string | null,"reservation_expires_at"?: string | null,"sha256"?: string | null,"size_bytes": number,"storage_path": string,"updated_at"?: string,"upload_status"?: string,"user_id"?: string,"virtual_folder"?: string | null
                  }
                  Update: {
                    "bucket"?: string,"created_at"?: string,"deleted_at"?: string | null,"display_name"?: string,"id"?: string,"mime_type"?: string,"original_name"?: string,"project_id"?: string | null,"reservation_expires_at"?: string | null,"sha256"?: string | null,"size_bytes"?: number,"storage_path"?: string,"updated_at"?: string,"upload_status"?: string,"user_id"?: string,"virtual_folder"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_project_owner_fk"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"checklist_items": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"is_completed": boolean,"position": number,"task_id": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_completed"?: boolean,"position"?: number,"task_id": string,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_completed"?: boolean,"position"?: number,"task_id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "checklist_task_owner_fk"
      columns: ["task_id","user_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "archived_at": string | null,"contact_name": string | null,"created_at": string,"deleted_at": string | null,"email": string | null,"id": string,"name": string,"notes": string | null,"phone": string | null,"status": string,"updated_at": string,"user_id": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"contact_name"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"phone"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"website"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"contact_name"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"phone"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"website"?: string | null
                  }
                  Relationships: [

                  ]
                },"document_attachments": {
                  Row: {
                    "attachment_id": string,"created_at": string,"document_id": string,"embedded": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_id": string,"created_at"?: string,"document_id": string,"embedded"?: boolean,"user_id"?: string
                  }
                  Update: {
                    "attachment_id"?: string,"created_at"?: string,"document_id"?: string,"embedded"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_attachments_document_owner_fk"
      columns: ["document_id","user_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "document_attachments_file_owner_fk"
      columns: ["attachment_id","user_id"]
isOneToOne: false
      referencedRelation: "attachments"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"document_tags": {
                  Row: {
                    "document_id": string,"tag_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "document_id": string,"tag_id": string,"user_id"?: string
                  }
                  Update: {
                    "document_id"?: string,"tag_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_tags_document_owner_fk"
      columns: ["document_id","user_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "document_tags_tag_owner_fk"
      columns: ["tag_id","user_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "content": NonNullable<Json>,"created_at": string,"deleted_at": string | null,"document_type": string,"icon": string | null,"id": string,"is_pinned": boolean,"parent_id": string | null,"plain_text": string,"position": number,"project_id": string | null,"revision": number,"schema_version": number,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"deleted_at"?: string | null,"document_type"?: string,"icon"?: string | null,"id"?: string,"is_pinned"?: boolean,"parent_id"?: string | null,"plain_text"?: string,"position"?: number,"project_id"?: string | null,"revision"?: number,"schema_version"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"deleted_at"?: string | null,"document_type"?: string,"icon"?: string | null,"id"?: string,"is_pinned"?: boolean,"parent_id"?: string | null,"plain_text"?: string,"position"?: number,"project_id"?: string | null,"revision"?: number,"schema_version"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_parent_owner_fk"
      columns: ["parent_id","user_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "documents_project_owner_fk"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"events": {
                  Row: {
                    "all_day_date": string | null,"all_day_end_date": string | null,"created_at": string,"deleted_at": string | null,"description": string | null,"ends_at": string | null,"event_type": string,"id": string,"project_id": string | null,"starts_at": string | null,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "all_day_date"?: string | null,"all_day_end_date"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"ends_at"?: string | null,"event_type": string,"id"?: string,"project_id"?: string | null,"starts_at"?: string | null,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "all_day_date"?: string | null,"all_day_end_date"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"ends_at"?: string | null,"event_type"?: string,"id"?: string,"project_id"?: string | null,"starts_at"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_project_owner_fk"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"journal_entries": {
                  Row: {
                    "attachment_id": string | null,"converted_task_id": string | null,"document_id": string | null,"task_id": string | null,"content": NonNullable<Json>,"created_at": string,"deleted_at": string | null,"entry_type": string,"id": string,"is_system": boolean,"occurred_at": string,"plain_text": string,"project_id": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_id"?: string | null,"converted_task_id"?: string | null,"document_id"?: string | null,"task_id"?: string | null,"content"?: NonNullable<Json>,"created_at"?: string,"deleted_at"?: string | null,"entry_type": string,"id"?: string,"is_system"?: boolean,"occurred_at"?: string,"plain_text"?: string,"project_id": string,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "attachment_id"?: string | null,"converted_task_id"?: string | null,"document_id"?: string | null,"task_id"?: string | null,"content"?: NonNullable<Json>,"created_at"?: string,"deleted_at"?: string | null,"entry_type"?: string,"id"?: string,"is_system"?: boolean,"occurred_at"?: string,"plain_text"?: string,"project_id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "journal_project_owner_fk"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"display_name": string | null,"id": string,"locale": string,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name"?: string | null,"id": string,"locale"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"locale"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"project_attachments": {
                  Row: {
                    "attachment_id": string,"project_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_id": string,"project_id": string,"user_id": string
                  }
                  Update: {
                    "attachment_id"?: string,"project_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_attachments_attachment_id_user_id_fkey"
      columns: ["attachment_id","user_id"]
isOneToOne: false
      referencedRelation: "attachments"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "project_attachments_project_id_user_id_fkey"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"project_tags": {
                  Row: {
                    "project_id": string,"tag_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "project_id": string,"tag_id": string,"user_id"?: string
                  }
                  Update: {
                    "project_id"?: string,"tag_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_tags_project_id_user_id_fkey"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "project_tags_tag_id_user_id_fkey"
      columns: ["tag_id","user_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "archived_at": string | null,"client_id": string | null,"color": string | null,"completed_at": string | null,"created_at": string,"deleted_at": string | null,"deliverables": string | null,"description": string | null,"estimated_end_date": string | null,"icon": string | null,"id": string,"is_favorite": boolean,"name": string,"objectives": string | null,"position": number,"priority": string,"scope": string | null,"start_date": string | null,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"client_id"?: string | null,"color"?: string | null,"completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"deliverables"?: string | null,"description"?: string | null,"estimated_end_date"?: string | null,"icon"?: string | null,"id"?: string,"is_favorite"?: boolean,"name": string,"objectives"?: string | null,"position"?: number,"priority"?: string,"scope"?: string | null,"start_date"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"client_id"?: string | null,"color"?: string | null,"completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"deliverables"?: string | null,"description"?: string | null,"estimated_end_date"?: string | null,"icon"?: string | null,"id"?: string,"is_favorite"?: boolean,"name"?: string,"objectives"?: string | null,"position"?: number,"priority"?: string,"scope"?: string | null,"start_date"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_client_owner_fk"
      columns: ["client_id","user_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"time_entries": {
                  Row: {
                    "billable": boolean,"created_at": string,"deleted_at": string | null,"description": string,"ended_at": string | null,"id": string,"project_id": string,"started_at": string,"task_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billable"?: boolean,"created_at"?: string,"deleted_at"?: string | null,"description"?: string,"ended_at"?: string | null,"id"?: string,"project_id": string,"started_at": string,"task_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "billable"?: boolean,"created_at"?: string,"deleted_at"?: string | null,"description"?: string,"ended_at"?: string | null,"id"?: string,"project_id"?: string,"started_at"?: string,"task_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "time_project_owner_fk"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"document_versions": {
                  Row: {
                    "content": Json,"created_at": string,"document_id": string,"id": string,"plain_text": string,"revision": number,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": Json,"created_at"?: string,"document_id": string,"id"?: string,"plain_text"?: string,"revision": number,"title": string,"user_id"?: string
                  }
                  Update: {
                    "content"?: Json,"created_at"?: string,"document_id"?: string,"id"?: string,"plain_text"?: string,"revision"?: number,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_versions_document_owner_fk"
      columns: ["document_id","user_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"finance_entries": {
                  Row: {
                    "amount_minor": number,"created_at": string,"currency": string,"deleted_at": string | null,"description": string,"id": string,"kind": string,"occurred_on": string,"project_id": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"created_at"?: string,"currency": string,"deleted_at"?: string | null,"description"?: string,"id"?: string,"kind": string,"occurred_on": string,"project_id": string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount_minor"?: number,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"description"?: string,"id"?: string,"kind"?: string,"occurred_on"?: string,"project_id"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_project_owner_fk"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"project_rates": {
                  Row: {
                    "currency": string,"hourly_rate_minor": number,"project_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "currency": string,"hourly_rate_minor": number,"project_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "currency"?: string,"hourly_rate_minor"?: number,"project_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_rates_project_owner_fk"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"resources": {
                  Row: {
                    "category": string,"created_at": string,"deleted_at": string | null,"description": string | null,"id": string,"name": string,"project_id": string,"updated_at": string,"url": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"name": string,"project_id": string,"updated_at"?: string,"url": string,"user_id"?: string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"name"?: string,"project_id"?: string,"updated_at"?: string,"url"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resources_project_owner_fk"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"tags": {
                  Row: {
                    "color": string | null,"created_at": string,"id": string,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string | null,"created_at"?: string,"id"?: string,"name": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "color"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [

                  ]
                },"task_attachments": {
                  Row: {
                    "attachment_id": string,"created_at": string,"task_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_id": string,"created_at"?: string,"task_id": string,"user_id"?: string
                  }
                  Update: {
                    "attachment_id"?: string,"created_at"?: string,"task_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_attachments_file_owner_fk"
      columns: ["attachment_id","user_id"]
isOneToOne: false
      referencedRelation: "attachments"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "task_attachments_task_owner_fk"
      columns: ["task_id","user_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"task_documents": {
                  Row: {
                    "created_at": string,"document_id": string,"task_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document_id": string,"task_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"document_id"?: string,"task_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_documents_document_owner_fk"
      columns: ["document_id","user_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "task_documents_task_owner_fk"
      columns: ["task_id","user_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"task_tags": {
                  Row: {
                    "tag_id": string,"task_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "tag_id": string,"task_id": string,"user_id"?: string
                  }
                  Update: {
                    "tag_id"?: string,"task_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_tags_tag_owner_fk"
      columns: ["tag_id","user_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "task_tags_task_owner_fk"
      columns: ["task_id","user_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"deleted_at": string | null,"description": NonNullable<Json>,"due_date": string | null,"id": string,"parent_id": string | null,"plain_text": string,"position": number,"priority": string,"project_id": string,"recurrence_every": number | null,"recurrence_unit": string | null,"start_date": string | null,"status": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: NonNullable<Json>,"due_date"?: string | null,"id"?: string,"parent_id"?: string | null,"plain_text"?: string,"position"?: number,"priority"?: string,"project_id": string,"recurrence_every"?: number | null,"recurrence_unit"?: string | null,"start_date"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: NonNullable<Json>,"due_date"?: string | null,"id"?: string,"parent_id"?: string | null,"plain_text"?: string,"position"?: number,"priority"?: string,"project_id"?: string,"recurrence_every"?: number | null,"recurrence_unit"?: string | null,"start_date"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_parent_scope_fk"
      columns: ["parent_id","project_id","user_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id","project_id","user_id"]
    },{
      foreignKeyName: "tasks_project_owner_fk"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"user_preferences": {
                  Row: {
                    "accent_color": string,"created_at": string,"sidebar_collapsed": boolean,"theme": string,"timezone": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accent_color"?: string,"created_at"?: string,"sidebar_collapsed"?: boolean,"theme"?: string,"timezone"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "accent_color"?: string,"created_at"?: string,"sidebar_collapsed"?: boolean,"theme"?: string,"timezone"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [

                  ]
                }
          }
          Views: {
            "project_file_collection": {
                  Row: {
                    "attachment_id": string | null,"project_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [

                  ]
                }
          }
          Functions: {
            commitment_to_task: { Args: { entry_key: string }; Returns: string }
            restore_trashed: { Args: { kind: string; item_key: string }; Returns: undefined }
            purge_trashed: { Args: { kind: string; item_key: string }; Returns: undefined }
            restore_document_version: { Args: { version_key: string }; Returns: Database['public']['Tables']['documents']['Row'] }
            start_timer: { Args: { project_key: string; task_key?: string; note?: string }; Returns: Database['public']['Tables']['time_entries']['Row'] }
            stop_timer: { Args: Record<PropertyKey, never>; Returns: Database['public']['Tables']['time_entries']['Row'] }
            begin_file_purge: { Args: { file_key: string }; Returns: string }
            finish_file_purge: { Args: { file_key: string }; Returns: undefined }
            restore_workspace: { Args: { payload: Json }; Returns: Json }
            convert_note: { Args: { note_key: string; project_key: string; make_task: boolean }; Returns: string }
            search_workspace: {
              Args: { phrase: string; kind_filter?: string; include_archived?: boolean }
              Returns: { kind: string; id: string; title: string; project_id: string | null }[]
            }
            "attachment_usage":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"duplicate_document":
{ Args: { "document_key": string }; Returns: string
                           },
"duplicate_task":
{ Args: { "task_key": string }; Returns: string
                           },
"extract_document_plain_text":
{ Args: { "source": Json }; Returns: string
                           },
"finish_attachment":
{ Args: { "file_key": string }; Returns: {
              "bucket": string,
"created_at": string,
"deleted_at": string | null,
"display_name": string,
"id": string,
"mime_type": string,
"original_name": string,
"project_id": string | null,
"reservation_expires_at": string | null,
"sha256": string | null,
"size_bytes": number,
"storage_path": string,
"updated_at": string,
"upload_status": string,
"user_id": string,
"virtual_folder": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "attachments"
        isOneToOne: true
        isSetofReturn: false
      } },
"is_authorized_owner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"move_document":
{ Args: { "document_key": string,"parent_key"?: string,"project_key"?: string }; Returns: undefined
                           },
"place_task":
{ Args: { "anchor_key"?: string,"details"?: Json,"next_status": string,"project_key"?: string,"task_key": string }; Returns: undefined
                           },
"reconcile_attachment":
{ Args: { "discard"?: boolean,"file_key": string }; Returns: undefined
                           },
"reserve_attachment":
{ Args: { "file_hash"?: string,"file_name": string,"file_size": number,"file_type": string,"folder_name"?: string,"project_key"?: string }; Returns: {
              "bucket": string,
"created_at": string,
"deleted_at": string | null,
"display_name": string,
"id": string,
"mime_type": string,
"original_name": string,
"project_id": string | null,
"reservation_expires_at": string | null,
"sha256": string | null,
"size_bytes": number,
"storage_path": string,
"updated_at": string,
"upload_status": string,
"user_id": string,
"virtual_folder": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "attachments"
        isOneToOne: true
        isSetofReturn: false
      } },
"save_document_revision":
{ Args: { "document_id": string,"expected_revision": number,"next_content": Json,"next_schema_version"?: number }; Returns: {
              "content": NonNullable<Json>,
"created_at": string,
"deleted_at": string | null,
"document_type": string,
"icon": string | null,
"id": string,
"is_pinned": boolean,
"parent_id": string | null,
"plain_text": string,
"position": number,
"project_id": string | null,
"revision": number,
"schema_version": number,
"title": string,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "documents"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_document_trash":
{ Args: { "document_key": string,"trashed": boolean }; Returns: undefined
                           },
"trash_task":
{ Args: { "task_key": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {

          }
        }
} as const
