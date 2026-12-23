
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "admin_settings": {
                  Row: {
                    "is_public": boolean,"key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "is_public"?: boolean,"key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "is_public"?: boolean,"key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"ai_recommendations": {
                  Row: {
                    "created_at": string,"id": string,"input_tokens": number | null,"locale": string,"model": string | null,"output_tokens": number | null,"query": string,"result": NonNullable<Json>,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"input_tokens"?: number | null,"locale": string,"model"?: string | null,"output_tokens"?: number | null,"query": string,"result": NonNullable<Json>,"status": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"input_tokens"?: number | null,"locale"?: string,"model"?: string | null,"output_tokens"?: number | null,"query"?: string,"result"?: NonNullable<Json>,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"after": Json | null,"before": Json | null,"created_at": string,"entity": string,"entity_id": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"entity": string,"entity_id"?: string | null,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"entity"?: string,"entity_id"?: string | null,"id"?: never
                  }
                  Relationships: [
                    
                  ]
                },"cargo_companies": {
                  Row: {
                    "china_warehouse_address": string | null,"created_at": string,"email": string | null,"id": string,"is_active": boolean,"logo_url": string | null,"mongolia_address": string | null,"name": string,"phone": string | null,"supported_category_ids": (string)[],"updated_at": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "china_warehouse_address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_active"?: boolean,"logo_url"?: string | null,"mongolia_address"?: string | null,"name": string,"phone"?: string | null,"supported_category_ids"?: (string)[],"updated_at"?: string,"website"?: string | null
                  }
                  Update: {
                    "china_warehouse_address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_active"?: boolean,"logo_url"?: string | null,"mongolia_address"?: string | null,"name"?: string,"phone"?: string | null,"supported_category_ids"?: (string)[],"updated_at"?: string,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"cargo_rates": {
                  Row: {
                    "company_id": string,"days_max": number,"days_min": number,"id": string,"is_active": boolean,"method": string,"min_weight_kg": number,"price_per_kg_mnt": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"days_max": number,"days_min": number,"id"?: string,"is_active"?: boolean,"method": string,"min_weight_kg"?: number,"price_per_kg_mnt": number,"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string,"days_max"?: number,"days_min"?: number,"id"?: string,"is_active"?: boolean,"method"?: string,"min_weight_kg"?: number,"price_per_kg_mnt"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cargo_rates_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "cargo_companies"
      referencedColumns: ["id"]
    }
                  ]
                },"cart_items": {
                  Row: {
                    "cart_id": string,"created_at": string,"id": string,"product_id": string,"quantity": number,"variant_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cart_id": string,"created_at"?: string,"id"?: string,"product_id": string,"quantity"?: number,"variant_id"?: string | null
                  }
                  Update: {
                    "cart_id"?: string,"created_at"?: string,"id"?: string,"product_id"?: string,"quantity"?: number,"variant_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cart_items_cart_id_fkey"
      columns: ["cart_id"]
isOneToOne: false
      referencedRelation: "shopping_carts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "marketplace_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"exchange_rates": {
                  Row: {
                    "base": string,"created_by": string | null,"effective_at": string,"id": string,"quote": string,"rate": number,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base"?: string,"created_by"?: string | null,"effective_at"?: string,"id"?: string,"quote"?: string,"rate": number,"source"?: string
                  }
                  Update: {
                    "base"?: string,"created_by"?: string | null,"effective_at"?: string,"id"?: string,"quote"?: string,"rate"?: number,"source"?: string
                  }
                  Relationships: [
                    
                  ]
                },"marketplace_products": {
                  Row: {
                    "category_id": string | null,"created_at": string,"currency": string,"data_status": Database["public"]['Enums']["data_status"],"domestic_shipping_cny": number | null,"external_id": string,"id": string,"images": (string)[],"last_fetched_at": string,"marketplace_id": string,"min_order_quantity": number,"price_cny": number | null,"price_verified_at": string | null,"purchase_count": number | null,"purchase_count_label": string | null,"purchase_status": Database["public"]['Enums']["purchase_status"],"rating": number | null,"review_count": number | null,"reviews_status": Database["public"]['Enums']["reviews_status"],"seller_id": string | null,"source": string,"specs": NonNullable<Json>,"title_en": string | null,"title_mn": string | null,"title_original": string | null,"url": string,"weight_kg": number | null,"effective_status": Database["public"]['Enums']["purchase_status"] | null
                  }
                  ComputedFields: "effective_status"
                  Insert: {
                    "category_id"?: string | null,"created_at"?: string,"currency"?: string,"data_status"?: Database["public"]['Enums']["data_status"],"domestic_shipping_cny"?: number | null,"external_id": string,"id"?: string,"images"?: (string)[],"last_fetched_at"?: string,"marketplace_id": string,"min_order_quantity"?: number,"price_cny"?: number | null,"price_verified_at"?: string | null,"purchase_count"?: number | null,"purchase_count_label"?: string | null,"purchase_status"?: Database["public"]['Enums']["purchase_status"],"rating"?: number | null,"review_count"?: number | null,"reviews_status"?: Database["public"]['Enums']["reviews_status"],"seller_id"?: string | null,"source": string,"specs"?: NonNullable<Json>,"title_en"?: string | null,"title_mn"?: string | null,"title_original"?: string | null,"url": string,"weight_kg"?: number | null
                  }
                  Update: {
                    "category_id"?: string | null,"created_at"?: string,"currency"?: string,"data_status"?: Database["public"]['Enums']["data_status"],"domestic_shipping_cny"?: number | null,"external_id"?: string,"id"?: string,"images"?: (string)[],"last_fetched_at"?: string,"marketplace_id"?: string,"min_order_quantity"?: number,"price_cny"?: number | null,"price_verified_at"?: string | null,"purchase_count"?: number | null,"purchase_count_label"?: string | null,"purchase_status"?: Database["public"]['Enums']["purchase_status"],"rating"?: number | null,"review_count"?: number | null,"reviews_status"?: Database["public"]['Enums']["reviews_status"],"seller_id"?: string | null,"source"?: string,"specs"?: NonNullable<Json>,"title_en"?: string | null,"title_mn"?: string | null,"title_original"?: string | null,"url"?: string,"weight_kg"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "marketplace_products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "product_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "marketplace_products_marketplace_id_fkey"
      columns: ["marketplace_id"]
isOneToOne: false
      referencedRelation: "marketplaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "marketplace_products_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "product_sellers"
      referencedColumns: ["id"]
    }
                  ]
                },"marketplaces": {
                  Row: {
                    "home_url": string,"id": string,"is_enabled": boolean,"name": string,"name_zh": string,"sort": number,"trust_provider_price": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "home_url": string,"id": string,"is_enabled"?: boolean,"name": string,"name_zh": string,"sort"?: number,"trust_provider_price"?: boolean
                  }
                  Update: {
                    "home_url"?: string,"id"?: string,"is_enabled"?: boolean,"name"?: string,"name_zh"?: string,"sort"?: number,"trust_provider_price"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"data": NonNullable<Json>,"id": string,"kind": string,"read_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"kind": string,"read_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"kind"?: string,"read_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"order_delivery_details": {
                  Row: {
                    "city": string,"detail": string,"district": string,"order_id": string,"phone": string,"recipient": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city": string,"detail": string,"district": string,"order_id": string,"phone": string,"recipient": string
                  }
                  Update: {
                    "city"?: string,"detail"?: string,"district"?: string,"order_id"?: string,"phone"?: string,"recipient"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_delivery_details_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "id": string,"image_url": string | null,"marketplace_id": string,"order_id": string,"product_id": string | null,"product_url": string,"purchased_at": string | null,"quantity": number,"title": string,"title_original": string | null,"unit_price_cny": number,"variant_external_id": string | null,"variant_id": string | null,"variant_name": string | null,"weight_kg": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"image_url"?: string | null,"marketplace_id": string,"order_id": string,"product_id"?: string | null,"product_url": string,"purchased_at"?: string | null,"quantity": number,"title": string,"title_original"?: string | null,"unit_price_cny": number,"variant_external_id"?: string | null,"variant_id"?: string | null,"variant_name"?: string | null,"weight_kg"?: number | null
                  }
                  Update: {
                    "id"?: string,"image_url"?: string | null,"marketplace_id"?: string,"order_id"?: string,"product_id"?: string | null,"product_url"?: string,"purchased_at"?: string | null,"quantity"?: number,"title"?: string,"title_original"?: string | null,"unit_price_cny"?: number,"variant_external_id"?: string | null,"variant_id"?: string | null,"variant_name"?: string | null,"weight_kg"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_marketplace_id_fkey"
      columns: ["marketplace_id"]
isOneToOne: false
      referencedRelation: "marketplaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "marketplace_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"order_status_history": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"from_status": Database["public"]['Enums']["order_status"] | null,"id": string,"note": string | null,"order_id": string,"to_status": Database["public"]['Enums']["order_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["order_status"] | null,"id"?: string,"note"?: string | null,"order_id": string,"to_status": Database["public"]['Enums']["order_status"]
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["order_status"] | null,"id"?: string,"note"?: string | null,"order_id"?: string,"to_status"?: Database["public"]['Enums']["order_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_status_history_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_transitions": {
                  Row: {
                    "actor": string,"from_status": Database["public"]['Enums']["order_status"],"to_status": Database["public"]['Enums']["order_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor": string,"from_status": Database["public"]['Enums']["order_status"],"to_status": Database["public"]['Enums']["order_status"]
                  }
                  Update: {
                    "actor"?: string,"from_status"?: Database["public"]['Enums']["order_status"],"to_status"?: Database["public"]['Enums']["order_status"]
                  }
                  Relationships: [
                    
                  ]
                },"orders": {
                  Row: {
                    "assigned_agent_id": string | null,"cargo_company_id": string,"cargo_estimate_mnt": number | null,"cargo_rate_id": string | null,"cargo_snapshot": NonNullable<Json>,"confirmed_at": string,"created_at": string,"customer_note": string | null,"domestic_shipping_mnt": number,"estimated_weight_kg": number | null,"exchange_rate": number,"fees": NonNullable<Json>,"fees_total_mnt": number,"id": string,"idempotency_key": string,"items_total_cny": number,"items_total_mnt": number,"order_number": string,"payable_now_mnt": number,"status": Database["public"]['Enums']["order_status"],"total_estimate_mnt": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_agent_id"?: string | null,"cargo_company_id": string,"cargo_estimate_mnt"?: number | null,"cargo_rate_id"?: string | null,"cargo_snapshot": NonNullable<Json>,"confirmed_at"?: string,"created_at"?: string,"customer_note"?: string | null,"domestic_shipping_mnt"?: number,"estimated_weight_kg"?: number | null,"exchange_rate": number,"fees"?: NonNullable<Json>,"fees_total_mnt"?: number,"id"?: string,"idempotency_key": string,"items_total_cny": number,"items_total_mnt": number,"order_number": string,"payable_now_mnt": number,"status"?: Database["public"]['Enums']["order_status"],"total_estimate_mnt": number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "assigned_agent_id"?: string | null,"cargo_company_id"?: string,"cargo_estimate_mnt"?: number | null,"cargo_rate_id"?: string | null,"cargo_snapshot"?: NonNullable<Json>,"confirmed_at"?: string,"created_at"?: string,"customer_note"?: string | null,"domestic_shipping_mnt"?: number,"estimated_weight_kg"?: number | null,"exchange_rate"?: number,"fees"?: NonNullable<Json>,"fees_total_mnt"?: number,"id"?: string,"idempotency_key"?: string,"items_total_cny"?: number,"items_total_mnt"?: number,"order_number"?: string,"payable_now_mnt"?: number,"status"?: Database["public"]['Enums']["order_status"],"total_estimate_mnt"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_assigned_agent_id_fkey"
      columns: ["assigned_agent_id"]
isOneToOne: false
      referencedRelation: "purchasing_agents"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "orders_cargo_company_id_fkey"
      columns: ["cargo_company_id"]
isOneToOne: false
      referencedRelation: "cargo_companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_cargo_rate_id_fkey"
      columns: ["cargo_rate_id"]
isOneToOne: false
      referencedRelation: "cargo_rates"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_events": {
                  Row: {
                    "created_at": string,"id": string,"kind": string,"payload": NonNullable<Json>,"payment_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": string,"payload"?: NonNullable<Json>,"payment_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: string,"payload"?: NonNullable<Json>,"payment_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_events_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_mnt": number,"checkout": Json | null,"created_at": string,"id": string,"order_id": string,"paid_at": string | null,"provider": string,"provider_invoice_id": string | null,"provider_payment_id": string | null,"reference": string,"status": Database["public"]['Enums']["payment_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_mnt": number,"checkout"?: Json | null,"created_at"?: string,"id"?: string,"order_id": string,"paid_at"?: string | null,"provider": string,"provider_invoice_id"?: string | null,"provider_payment_id"?: string | null,"reference": string,"status"?: Database["public"]['Enums']["payment_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "amount_mnt"?: number,"checkout"?: Json | null,"created_at"?: string,"id"?: string,"order_id"?: string,"paid_at"?: string | null,"provider"?: string,"provider_invoice_id"?: string | null,"provider_payment_id"?: string | null,"reference"?: string,"status"?: Database["public"]['Enums']["payment_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_fees": {
                  Row: {
                    "code": string,"id": string,"is_active": boolean,"kind": string,"min_mnt": number,"name_en": string,"name_mn": string,"name_zh": string,"updated_at": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"id"?: string,"is_active"?: boolean,"kind": string,"min_mnt"?: number,"name_en": string,"name_mn": string,"name_zh": string,"updated_at"?: string,"value": number
                  }
                  Update: {
                    "code"?: string,"id"?: string,"is_active"?: boolean,"kind"?: string,"min_mnt"?: number,"name_en"?: string,"name_mn"?: string,"name_zh"?: string,"updated_at"?: string,"value"?: number
                  }
                  Relationships: [
                    
                  ]
                },"product_categories": {
                  Row: {
                    "id": string,"name_en": string,"name_mn": string,"name_zh": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"name_en": string,"name_mn": string,"name_zh": string,"sort"?: number
                  }
                  Update: {
                    "id"?: string,"name_en"?: string,"name_mn"?: string,"name_zh"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"product_review_analyses": {
                  Row: {
                    "analysis": NonNullable<Json>,"created_at": string,"model": string,"product_id": string,"reviews_analysed": number
                  }
                  ComputedFields: never
                  Insert: {
                    "analysis": NonNullable<Json>,"created_at"?: string,"model": string,"product_id": string,"reviews_analysed": number
                  }
                  Update: {
                    "analysis"?: NonNullable<Json>,"created_at"?: string,"model"?: string,"product_id"?: string,"reviews_analysed"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_review_analyses_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "marketplace_products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_reviews": {
                  Row: {
                    "body": string,"body_mn": string | null,"created_at": string,"external_id": string,"id": string,"photos": (string)[],"product_id": string,"rating": number | null,"reviewed_at": string | null,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"body_mn"?: string | null,"created_at"?: string,"external_id": string,"id"?: string,"photos"?: (string)[],"product_id": string,"rating"?: number | null,"reviewed_at"?: string | null,"source": string
                  }
                  Update: {
                    "body"?: string,"body_mn"?: string | null,"created_at"?: string,"external_id"?: string,"id"?: string,"photos"?: (string)[],"product_id"?: string,"rating"?: number | null,"reviewed_at"?: string | null,"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_reviews_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "marketplace_products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_sellers": {
                  Row: {
                    "external_id": string,"id": string,"marketplace_id": string,"name": string | null,"rating": number | null,"rating_scale": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "external_id": string,"id"?: string,"marketplace_id": string,"name"?: string | null,"rating"?: number | null,"rating_scale"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "external_id"?: string,"id"?: string,"marketplace_id"?: string,"name"?: string | null,"rating"?: number | null,"rating_scale"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_sellers_marketplace_id_fkey"
      columns: ["marketplace_id"]
isOneToOne: false
      referencedRelation: "marketplaces"
      referencedColumns: ["id"]
    }
                  ]
                },"product_variants": {
                  Row: {
                    "external_id": string,"id": string,"image_url": string | null,"is_active": boolean,"name": string,"price_cny": number | null,"product_id": string,"stock": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "external_id": string,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name": string,"price_cny"?: number | null,"product_id": string,"stock"?: number | null
                  }
                  Update: {
                    "external_id"?: string,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name"?: string,"price_cny"?: number | null,"product_id"?: string,"stock"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_variants_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "marketplace_products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_views": {
                  Row: {
                    "product_id": string,"user_id": string,"viewed_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "product_id": string,"user_id": string,"viewed_at"?: string
                  }
                  Update: {
                    "product_id"?: string,"user_id"?: string,"viewed_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_views_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "marketplace_products"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"full_name": string | null,"id": string,"locale": string,"phone": string | null,"preferred_cargo_rate_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name"?: string | null,"id": string,"locale"?: string,"phone"?: string | null,"preferred_cargo_rate_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string | null,"id"?: string,"locale"?: string,"phone"?: string | null,"preferred_cargo_rate_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_preferred_cargo_rate_id_fkey"
      columns: ["preferred_cargo_rate_id"]
isOneToOne: false
      referencedRelation: "cargo_rates"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_attempts": {
                  Row: {
                    "created_at": string,"created_by": string | null,"detail": NonNullable<Json>,"id": string,"order_item_id": string,"provider": string,"provider_reference": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"detail"?: NonNullable<Json>,"id"?: string,"order_item_id": string,"provider": string,"provider_reference"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"detail"?: NonNullable<Json>,"id"?: string,"order_item_id"?: string,"provider"?: string,"provider_reference"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_attempts_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_confirmations": {
                  Row: {
                    "actual_shipping_cny": number,"actual_unit_price_cny": number,"agent_id": string | null,"created_at": string,"id": string,"marketplace_order_number": string,"method": string,"note": string | null,"order_id": string,"order_item_id": string,"proof_path": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_shipping_cny"?: number,"actual_unit_price_cny": number,"agent_id"?: string | null,"created_at"?: string,"id"?: string,"marketplace_order_number": string,"method": string,"note"?: string | null,"order_id": string,"order_item_id": string,"proof_path"?: string | null
                  }
                  Update: {
                    "actual_shipping_cny"?: number,"actual_unit_price_cny"?: number,"agent_id"?: string | null,"created_at"?: string,"id"?: string,"marketplace_order_number"?: string,"method"?: string,"note"?: string | null,"order_id"?: string,"order_item_id"?: string,"proof_path"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_confirmations_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_confirmations_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: true
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    }
                  ]
                },"purchasing_agents": {
                  Row: {
                    "created_at": string,"display_name": string,"is_active": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"is_active"?: boolean,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"is_active"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"refunds": {
                  Row: {
                    "amount_mnt": number,"completed_at": string | null,"completed_by": string | null,"created_at": string,"id": string,"order_id": string,"payment_id": string,"provider_reference": string | null,"reason": string,"requested_by": string | null,"status": Database["public"]['Enums']["refund_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_mnt": number,"completed_at"?: string | null,"completed_by"?: string | null,"created_at"?: string,"id"?: string,"order_id": string,"payment_id": string,"provider_reference"?: string | null,"reason": string,"requested_by"?: string | null,"status"?: Database["public"]['Enums']["refund_status"]
                  }
                  Update: {
                    "amount_mnt"?: number,"completed_at"?: string | null,"completed_by"?: string | null,"created_at"?: string,"id"?: string,"order_id"?: string,"payment_id"?: string,"provider_reference"?: string | null,"reason"?: string,"requested_by"?: string | null,"status"?: Database["public"]['Enums']["refund_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "refunds_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_products": {
                  Row: {
                    "created_at": string,"product_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"product_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"product_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_products_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "marketplace_products"
      referencedColumns: ["id"]
    }
                  ]
                },"shipments": {
                  Row: {
                    "actual_cargo_cost_mnt": number | null,"actual_weight_kg": number | null,"cargo_company_id": string,"cargo_tracking_number": string | null,"china_tracking_number": string | null,"id": string,"order_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_cargo_cost_mnt"?: number | null,"actual_weight_kg"?: number | null,"cargo_company_id": string,"cargo_tracking_number"?: string | null,"china_tracking_number"?: string | null,"id"?: string,"order_id": string,"updated_at"?: string
                  }
                  Update: {
                    "actual_cargo_cost_mnt"?: number | null,"actual_weight_kg"?: number | null,"cargo_company_id"?: string,"cargo_tracking_number"?: string | null,"china_tracking_number"?: string | null,"id"?: string,"order_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shipments_cargo_company_id_fkey"
      columns: ["cargo_company_id"]
isOneToOne: false
      referencedRelation: "cargo_companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shipments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"shopping_carts": {
                  Row: {
                    "created_at": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sourcing_requests": {
                  Row: {
                    "agent_note": string | null,"created_at": string,"external_id": string | null,"handled_at": string | null,"handled_by": string | null,"id": string,"marketplace_id": string,"note": string | null,"product_id": string | null,"status": Database["public"]['Enums']["request_status"],"url": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_note"?: string | null,"created_at"?: string,"external_id"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"marketplace_id": string,"note"?: string | null,"product_id"?: string | null,"status"?: Database["public"]['Enums']["request_status"],"url": string,"user_id": string
                  }
                  Update: {
                    "agent_note"?: string | null,"created_at"?: string,"external_id"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"marketplace_id"?: string,"note"?: string | null,"product_id"?: string | null,"status"?: Database["public"]['Enums']["request_status"],"url"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sourcing_requests_marketplace_id_fkey"
      columns: ["marketplace_id"]
isOneToOne: false
      referencedRelation: "marketplaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sourcing_requests_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "marketplace_products"
      referencedColumns: ["id"]
    }
                  ]
                },"support_messages": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"id": string,"is_staff": boolean,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"is_staff": boolean,"ticket_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"is_staff"?: boolean,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_messages_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "support_tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"support_tickets": {
                  Row: {
                    "created_at": string,"id": string,"order_id": string | null,"status": Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"order_id"?: string | null,"status"?: Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"order_id"?: string | null,"status"?: Database["public"]['Enums']["ticket_status"],"subject"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_tickets_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"user_addresses": {
                  Row: {
                    "city": string,"created_at": string,"detail": string,"district": string,"id": string,"is_default": boolean,"phone": string,"recipient": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city": string,"created_at"?: string,"detail": string,"district": string,"id"?: string,"is_default"?: boolean,"phone": string,"recipient": string,"user_id": string
                  }
                  Update: {
                    "city"?: string,"created_at"?: string,"detail"?: string,"district"?: string,"id"?: string,"is_default"?: boolean,"phone"?: string,"recipient"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_assign_agent":
{ Args: { "p_agent_id": string,"p_order_id": string }; Returns: undefined
                           },
"admin_complete_refund":
{ Args: { "p_reference": string,"p_refund_id": string }; Returns: undefined
                           },
"admin_confirm_bank_transfer":
{ Args: { "p_amount": number,"p_bank_reference": string,"p_payment_id": string }; Returns: string
                           },
"admin_list_users":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_search"?: string }; Returns: {
              "created_at": string,"email": string,"full_name": string,"id": string,"is_admin": boolean,"is_agent": boolean,"is_support": boolean,"orders": number,"phone": string
            }[]
                           },
"admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_release_attempt":
{ Args: { "p_attempt_id": string }; Returns: undefined
                           },
"admin_request_refund":
{ Args: { "p_amount": number,"p_payment_id": string,"p_reason": string }; Returns: string
                           },
"agent_decline_request":
{ Args: { "p_note": string,"p_request_id": string }; Returns: undefined
                           },
"agent_save_product":
{ Args: { "p": Json,"p_request_id"?: string }; Returns: string
                           },
"begin_purchase_attempt":
{ Args: { "p_actor": string,"p_order_item_id": string,"p_provider": string }; Returns: string
                           },
"cancel_order":
{ Args: { "p_order_id": string,"p_reason"?: string }; Returns: undefined
                           },
"claim_order":
{ Args: { "p_order_id": string }; Returns: undefined
                           },
"confirm_provider_payment":
{ Args: { "p_amount": number,"p_payload": Json,"p_payment_id": string,"p_provider_payment_id": string }; Returns: string
                           },
"consume_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"create_payment":
{ Args: { "p_order_id": string,"p_provider": string }; Returns: {
              "amount_mnt": number,
"checkout": Json | null,
"created_at": string,
"id": string,
"order_id": string,
"paid_at": string | null,
"provider": string,
"provider_invoice_id": string | null,
"provider_payment_id": string | null,
"reference": string,
"status": Database["public"]['Enums']["payment_status"],
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "payments"
        isOneToOne: true
        isSetofReturn: false
      } },
"effective_status":
{ Args: { "p": Omit<Database["public"]['Tables']["marketplace_products"]['Row'], Database["public"]['Tables']["marketplace_products"]['ComputedFields']> }; Returns: Database["public"]['Enums']["purchase_status"]
                           },
"finish_purchase_attempt":
{ Args: { "p_attempt_id": string,"p_detail": Json,"p_reference": string,"p_shipping": number,"p_status": string,"p_unit_price": number }; Returns: undefined
                           },
"ingest_product":
{ Args: { "p": Json }; Returns: string
                           },
"my_roles":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"open_ticket":
{ Args: { "p_body": string,"p_order_id"?: string,"p_subject": string }; Returns: string
                           },
"place_order":
{ Args: { "p_address_id": string,"p_cargo_rate_id": string,"p_expected_payable": number,"p_idempotency_key": string,"p_item_ids": (string)[],"p_note"?: string }; Returns: string
                           },
"quote_cart":
{ Args: { "p_cargo_rate_id"?: string,"p_item_ids": (string)[] }; Returns: Json
                           },
"recommended_products":
{ Args: { "p_limit"?: number }; Returns: {
              "category_id": string | null,
"created_at": string,
"currency": string,
"data_status": Database["public"]['Enums']["data_status"],
"domestic_shipping_cny": number | null,
"external_id": string,
"id": string,
"images": (string)[],
"last_fetched_at": string,
"marketplace_id": string,
"min_order_quantity": number,
"price_cny": number | null,
"price_verified_at": string | null,
"purchase_count": number | null,
"purchase_count_label": string | null,
"purchase_status": Database["public"]['Enums']["purchase_status"],
"rating": number | null,
"review_count": number | null,
"reviews_status": Database["public"]['Enums']["reviews_status"],
"seller_id": string | null,
"source": string,
"specs": NonNullable<Json>,
"title_en": string | null,
"title_mn": string | null,
"title_original": string | null,
"url": string,
"weight_kg": number | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "marketplace_products"
        isOneToOne: false
        isSetofReturn: true
      } },
"record_purchase":
{ Args: { "p_actual_shipping_cny": number,"p_actual_unit_price_cny": number,"p_marketplace_order_number": string,"p_note"?: string,"p_order_item_id": string,"p_proof_path": string }; Returns: string
                           },
"reply_ticket":
{ Args: { "p_body": string,"p_close"?: boolean,"p_ticket_id": string }; Returns: undefined
                           },
"search_catalogue":
{ Args: { "p_category"?: string,"p_limit"?: number,"p_marketplaces"?: (string)[],"p_terms": (string)[] }; Returns: {
              "category_id": string | null,
"created_at": string,
"currency": string,
"data_status": Database["public"]['Enums']["data_status"],
"domestic_shipping_cny": number | null,
"external_id": string,
"id": string,
"images": (string)[],
"last_fetched_at": string,
"marketplace_id": string,
"min_order_quantity": number,
"price_cny": number | null,
"price_verified_at": string | null,
"purchase_count": number | null,
"purchase_count_label": string | null,
"purchase_status": Database["public"]['Enums']["purchase_status"],
"rating": number | null,
"review_count": number | null,
"reviews_status": Database["public"]['Enums']["reviews_status"],
"seller_id": string | null,
"source": string,
"specs": NonNullable<Json>,
"title_en": string | null,
"title_mn": string | null,
"title_original": string | null,
"url": string,
"weight_kg": number | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "marketplace_products"
        isOneToOne: false
        isSetofReturn: true
      } },
"transition_order":
{ Args: { "p_note"?: string,"p_order_id": string,"p_to": Database["public"]['Enums']["order_status"] }; Returns: undefined
                           },
"trending_products":
{ Args: { "p_limit"?: number }; Returns: {
              "category_id": string | null,
"created_at": string,
"currency": string,
"data_status": Database["public"]['Enums']["data_status"],
"domestic_shipping_cny": number | null,
"external_id": string,
"id": string,
"images": (string)[],
"last_fetched_at": string,
"marketplace_id": string,
"min_order_quantity": number,
"price_cny": number | null,
"price_verified_at": string | null,
"purchase_count": number | null,
"purchase_count_label": string | null,
"purchase_status": Database["public"]['Enums']["purchase_status"],
"rating": number | null,
"review_count": number | null,
"reviews_status": Database["public"]['Enums']["reviews_status"],
"seller_id": string | null,
"source": string,
"specs": NonNullable<Json>,
"title_en": string | null,
"title_mn": string | null,
"title_original": string | null,
"url": string,
"weight_kg": number | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "marketplace_products"
        isOneToOne: false
        isSetofReturn: true
      } },
"update_shipment":
{ Args: { "p_cargo_tracking": string,"p_china_tracking": string,"p_cost": number,"p_order_id": string,"p_weight": number }; Returns: undefined
                           }
          }
          Enums: {
            "data_status": "retrieved"|"unavailable","order_status": "draft"|"awaiting_payment"|"payment_received"|"awaiting_purchasing"|"purchasing"|"purchased"|"seller_preparing"|"shipped_to_china_warehouse"|"arrived_china_warehouse"|"in_international_transit"|"arrived_mongolia"|"ready_for_pickup"|"delivered"|"cancelled"|"refunded","payment_status": "pending"|"paid"|"failed"|"cancelled"|"refunded","purchase_status": "ready"|"needs_price_verification"|"unavailable","refund_status": "pending"|"completed"|"rejected","request_status": "open"|"quoted"|"declined","reviews_status": "retrieved"|"none"|"unavailable","ticket_status": "open"|"answered"|"closed"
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
            "data_status": ["retrieved", "unavailable"],"order_status": ["draft", "awaiting_payment", "payment_received", "awaiting_purchasing", "purchasing", "purchased", "seller_preparing", "shipped_to_china_warehouse", "arrived_china_warehouse", "in_international_transit", "arrived_mongolia", "ready_for_pickup", "delivered", "cancelled", "refunded"],"payment_status": ["pending", "paid", "failed", "cancelled", "refunded"],"purchase_status": ["ready", "needs_price_verification", "unavailable"],"refund_status": ["pending", "completed", "rejected"],"request_status": ["open", "quoted", "declined"],"reviews_status": ["retrieved", "none", "unavailable"],"ticket_status": ["open", "answered", "closed"]
          }
        }
} as const
