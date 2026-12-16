export type OrderStatus =
  | 'menunggu_pembayaran'
  | 'menunggu_verifikasi'
  | 'pembayaran_dikonfirmasi'
  | 'pesanan_diterima'
  | 'sedang_diproses'
  | 'siap_diambil'
  | 'selesai'
  | 'dibatalkan';

export type PaymentStatus = 'unpaid' | 'waiting_verification' | 'paid' | 'rejected' | 'refunded';
export type QueueStatus = 'waiting' | 'called' | 'processing' | 'ready' | 'done' | 'cancelled';
export type AdminRole = 'staff' | 'admin' | 'owner';

export interface Brand {
  id: string;
  slug: string;
  name: string;
  short_name: string | null;
  tagline: string | null;
  description: string | null;
  logo_url: string | null;
  banner_url: string | null;
  color: string;
  queue_prefix: string;
  is_active: boolean;
  is_available: boolean;
  queue_paused: boolean;
  base_wait_minutes: number;
  avg_minutes_per_order: number;
  price_cap_enabled?: boolean;
  sort_order: number;
}

export interface Category { id: string; name: string; brand_id?: string; sort_order?: number }

export interface ProductSummary {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  price: number;
  /** Harga asli sebelum promo (tampil dicoret jika > price). */
  reference_price?: number | null;
  category_id: string | null;
  is_popular: boolean;
  is_sample: boolean;
  art_color: string;
}

export interface Product extends ProductSummary {
  brand_id: string;
  reference_price: number | null;
  is_active: boolean;
  excluded_group_ids: string[];
  sort_order: number;
}

export interface VariantOption { id: string; label: string; price_delta: number; is_default: boolean }
export interface VariantGroup {
  id: string;
  name: string;
  selection: 'single' | 'multi';
  is_required: boolean;
  max_select: number | null;
  options: VariantOption[];
}

export interface ProductDetail {
  product: ProductSummary & { brand_id: string };
  brand: Pick<Brand, 'id' | 'slug' | 'name' | 'color' | 'logo_url' | 'is_available' | 'queue_paused'>;
  groups: VariantGroup[];
}

export interface BrandCatalog {
  brand: Brand;
  categories: Category[];
  products: ProductSummary[];
}

export interface QueueInfo {
  brand_id: string;
  slug: string;
  name: string;
  queue_prefix: string;
  is_available: boolean;
  queue_paused: boolean;
  active_count: number;
  waiting_count: number;
  now_serving: string | null;
  estimate_minutes: number;
}

export interface StoreStatus {
  is_open: boolean;
  reason: 'manual' | 'libur' | 'di_luar_jam' | null;
  today: { open?: string; close?: string; closed?: boolean } | null;
  local_time: string;
  message: string | null;
}

export interface FaqItem { q: string; a: string }
export type DayHours = { open: string; close: string; closed: boolean };

export interface StoreSettings {
  id: number;
  store_name: string;
  tagline: string;
  is_open: boolean;
  use_hours: boolean;
  operating_hours: Record<string, DayHours>;
  timezone: string;
  whatsapp: string;
  instagram: string;
  owner_name: string;
  qris_image_url: string | null;
  qris_merchant_name: string | null;
  payment_instructions: string;
  pickup_info: string;
  pickup_methods: string[];
  checkout_message_template: string;
  closed_message: string;
  close_reason?: string | null;
  whatsapp_channel_url?: string | null;
  announcement: string | null;
  terms: string;
  warranty_info: string;
  faq: FaqItem[];
  mascot_image_url: string | null;
  service_fee_per_cup: number;
  max_pending_per_phone: number;
  wa_notify_enabled?: boolean;
  online_payment_enabled?: boolean;
  whatsapp_order_enabled?: boolean;
  payment_expiry_minutes?: number;
}

export interface Promotion {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  discount_type: 'percent' | 'nominal';
  discount_value: number;
  max_discount: number | null;
  min_purchase: number;
  brand_ids: string[] | null;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  used_count: number;
  is_active: boolean;
  show_on_home: boolean;
}

export interface PickupLocation {
  id: string;
  brand_id: string | null;
  name: string;
  address: string;
  maps_url: string | null;
  notes: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface PopularProduct {
  id: string;
  name: string;
  price: number;
  reference_price?: number | null;
  image_url: string | null;
  is_sample: boolean;
  art_color: string;
  brand_slug: string;
  brand_name: string;
  brand_color: string;
  sold: number;
}

export interface QuoteLine {
  idx: number;
  product_id: string | null;
  brand_id: string | null;
  brand_name: string | null;
  product_name: string | null;
  base_price: number;
  unit_price: number;
  quantity: number;
  line_total: number;
  options: { option_id: string; group: string; label: string; price_delta: number }[];
  options_text: string;
  notes: string | null;
  error: string | null;
}

export interface Quote {
  lines: QuoteLine[];
  subtotal: number;
  service_fee: number;
  discount: number;
  total: number;
  promo: { promo_id: string; code: string | null; title: string; discount: number } | null;
  promo_error: string | null;
  has_errors: boolean;
}

export interface OrderItemView {
  brand_id: string;
  brand_name: string;
  brand_color: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  options_text: string;
  notes: string | null;
}

export interface OrderQueueView {
  id: string;
  brand_id: string;
  brand_name: string;
  brand_color: string;
  queue_code: string;
  status: QueueStatus;
  ahead: number;
  estimate_minutes: number;
}

export interface OrderView {
  id: string | null;
  order_code: string;
  customer_name: string;
  customer_whatsapp: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: string;
  customer_marked_paid_at: string | null;
  verified_at: string | null;
  rejected_reason: string | null;
  proof_path: string | null;
  created_at: string;
  paid_at: string | null;
  completed_at: string | null;
  pickup_type: 'now' | 'scheduled';
  pickup_time: string | null;
  pickup_method: string;
  pickup_location: { name: string; address: string; maps_url: string | null } | null;
  notes: string | null;
  subtotal: number;
  service_fee: number;
  discount: number;
  total: number;
  promo_code: string | null;
  cancel_reason: string | null;
  items: OrderItemView[];
  queues: OrderQueueView[];
  timeline: { status: OrderStatus | null; at: string; note: string | null; event: string }[];
}

export interface CartItem {
  key: string;
  product_id: string;
  brand_id: string;
  brand_name: string;
  brand_slug: string;
  brand_color: string;
  name: string;
  image_url: string | null;
  art_color: string;
  option_ids: string[];
  option_labels: string[];
  est_unit_price: number;
  quantity: number;
  notes: string;
}

/* ===================== Platform v2 (outlet, delivery, pembayaran online) ===================== */
export type QueueState = 'waiting' | 'confirmed' | 'processing' | 'ready' | 'completed' | 'cancelled';
export type Fulfillment = 'pickup' | 'delivery';
export type PayChannel = 'whatsapp' | 'online';
export type PaymentStatusV2 = PaymentStatus | 'pending' | 'failed' | 'expired' | 'cancelled';

export interface DeliveryArea { city: string; district: string | null; fee: number; eta_minutes: number | null }
export interface Outlet {
  id: string; brand_id: string; name: string; province: string; city: string; district: string | null; address: string;
  latitude: number | null; longitude: number | null; maps_url: string | null; phone: string | null; info: string | null;
  operating_hours: Record<string, DayHours>; open_now: boolean | null; accepts_pickup: boolean; accepts_delivery: boolean;
  queue_paused: boolean; delivery_areas: DeliveryArea[]; active_count: number; now_serving: string | null; estimate_minutes: number;
}
export interface OutletRow extends Omit<Outlet, 'open_now' | 'delivery_areas' | 'active_count' | 'now_serving' | 'estimate_minutes'> {
  is_active: boolean; base_wait_minutes: number; avg_minutes_per_order: number; sort_order: number;
}
export interface BrandOutlets { brand: Pick<Brand, 'id' | 'slug' | 'name' | 'tagline' | 'description' | 'logo_url' | 'banner_url' | 'color' | 'is_available'>; outlets: Outlet[] }
export interface OutletCatalog {
  brand: Pick<Brand, 'id' | 'slug' | 'name' | 'color' | 'logo_url' | 'banner_url' | 'tagline' | 'is_available'>;
  outlet: Outlet; categories: Category[]; products: (ProductSummary & { available: boolean })[];
}
export interface ProductDetailV2 extends ProductDetail { outlet: { id: string; name: string; city: string; queue_paused: boolean }; price: number; reference_price?: number | null; available: boolean }

export interface CartItemV2 extends CartItem { outlet_id: string; outlet_name: string; outlet_city: string }

export interface QuoteOutlet {
  outlet_id: string; outlet_name: string; city: string; brand_id: string; brand_name: string; lines: QuoteLine[]; cups: number;
  subtotal: number; service_fee: number; extra_fee: number; extra_fee_label: string | null; delivery_fee: number; eta_minutes: number | null;
  min_transaction: number; errors: string[];
}
export interface QuoteV2 {
  fulfillment: Fulfillment; lines: (QuoteLine & { outlet_id: string | null; outlet_name: string | null })[]; outlets: QuoteOutlet[];
  subtotal: number; service_fee: number; extra_fee: number; delivery_fee: number; discount: number; total: number;
  promo: Quote['promo']; promo_error: string | null; needs_address: boolean; has_errors: boolean;
}

export interface SubOrderView {
  id: string; sub_code: string; outlet_id: string;
  outlet: { name: string; address: string; city: string; district: string | null; province: string; maps_url: string | null; phone: string | null };
  brand_id: string; brand_name: string; brand_color: string;
  subtotal: number; service_fee: number; extra_fee: number; delivery_fee: number; discount: number; total: number; eta_minutes: number | null;
  items: { product_name: string; quantity: number; unit_price: number; line_total: number; options_text: string; notes: string | null }[];
  queue: { id: string; queue_number: string; app_queue_number?: string | null; hidden?: boolean; queue_date: string; status: QueueState; ahead: number; estimate_minutes: number } | null;
  /** Hanya ada bila admin mencentang "tampilkan ke pelanggan", pesanan sudah diterima/dibayar, dan masih dalam masa berlaku. */
  wifi?: { ssid: string | null; password: string; valid_until: string };
}
export interface OrderViewV2 {
  id: string | null; is_v2: boolean; order_code: string; customer_name: string; customer_whatsapp: string; customer_location: string | null;
  customer_id: string | null; status: OrderStatus | 'menunggu_konfirmasi' | 'sedang_dikirim'; fulfillment: Fulfillment; payment_channel: PayChannel;
  created_at: string; paid_at: string | null; confirmed_at: string | null; completed_at: string | null; wa_sent_at: string | null;
  pickup_type: 'now' | 'scheduled'; pickup_time: string | null; notes: string | null;
  subtotal: number; service_fee: number; extra_fee: number; delivery_fee: number; discount: number; total: number; promo_code: string | null; cancel_reason: string | null;
  payment: { status: PaymentStatusV2; channel: PayChannel; provider: string; payment_type: string | null; amount: number; expires_at: string | null; paid_at: string | null;
    failure_reason: string | null; redirect_url: string | null; gateway_order_id: string | null; attempts: number; proof_path: string | null } | null;
  delivery: { recipient_name: string; recipient_whatsapp: string; address: string; city: string; district: string | null; notes: string | null } | null;
  suborders: SubOrderView[];
  notifications: { type: string; title: string; body: string | null; at: string }[];
  timeline: { status: string | null; at: string; note: string | null; event: string }[];
}
