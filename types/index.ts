export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string; // lucide icon name
  color: string; // pastel bg color token or hex
  sort_order: number;
  is_active: boolean;
  item_count?: number;
  subcategories?: string[];
  image_url?: string; // Optional custom PNG logo/icon
}

export interface ProductImage {
  id: string;
  url: string;
  sort_order: number;
  is_primary: boolean;
}

export interface Product {
  id: string;
  category_id: string;
  category_name?: string;
  subcategory?: string;
  name: string;
  slug: string;
  description: string;
  detail: string; // e.g. "500 ml", "x5 unidades", "varios colores"
  brand?: string;
  sku?: string;
  price: number;
  compare_price?: number;
  cost?: number;
  stock: number;
  low_stock_threshold: number;
  is_active: boolean;
  is_featured: boolean;
  rating_avg: number;
  rating_count: number;
  images: ProductImage[];
  created_at?: string;
}

export interface ProductReview {
  id: string;
  product_id: string;
  product_name?: string;
  product_slug?: string;
  order_id?: string;
  order_code?: string;
  user_id?: string;
  customer_name: string;
  customer_email?: string;
  rating: number;
  comment: string;
  photo_urls: string[];
  is_verified_purchase: boolean;
  is_approved: boolean;
  admin_reply?: string;
  replied_at?: string;
  created_at: string;
}

export interface BetaTesterRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  device_note?: string;
  status: "pendiente" | "invitado" | "activo";
  notes?: string;
  created_at: string;
  invited_at?: string;
}

export interface SupplierRecord {
  id: string;
  name: string;
  contact_name?: string;
  phone?: string;
  email?: string;
  city?: string;
  notes?: string;
  created_at: string;
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  entity_type: "pedido" | "inventario" | "producto" | "resena" | "beta_tester" | "sistema";
  entity_id?: string;
  details: string;
  created_at: string;
}

export interface AdminShellData {
  badges: {
    pendingOrders: number;
    lowStockCount: number;
    pendingCarts: number;
    unansweredReviews: number;
    pendingBetaTesters: number;
  };
  quickOrders: {
    id: string;
    code: string;
    customer_name: string;
    customer_phone: string;
    total: number;
    status: OrderStatus;
  }[];
  quickProducts: {
    id: string;
    name: string;
    sku?: string;
    stock: number;
    price: number;
  }[];
  quickCustomers: {
    id: string;
    name: string;
    id_number: string;
    phone: string;
    email: string;
  }[];
}

export type CouponDiscountType =
  | "percent"
  | "fixed"
  | "free_shipping"
  | "wallet_credit";

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discount_type: CouponDiscountType;
  discount_value: number;
  min_order_amount: number;
  max_discount_amount?: number;
  max_uses?: number;
  used_count: number;
  expires_at?: string;
  is_active: boolean;
  is_single_use?: boolean;
  intended_email?: string;
  redeemed_by_email?: string;
  redeemed_at?: string;
  redeemed_order_code?: string;
  created_at: string;
}

export interface WalletTransactionRecord {
  id: string;
  user_id: string;
  email: string;
  type: "credit_coupon" | "debit_order" | "refund";
  amount: number;
  coupon_code?: string;
  order_code?: string;
  description: string;
  created_at: string;
}

export interface UserWalletState {
  balance: number;
  transactions: WalletTransactionRecord[];
}

export interface FlashDealsConfig {
  enabled: boolean;
  title: string;
  subtitle: string;
  ends_at?: string;
  rolling_hours?: number;
  product_ids: string[];
}

export interface AbandonedCartItemSnapshot {
  product_id: string;
  name: string;
  slug: string;
  price: number;
  quantity: number;
  image_url?: string;
}

export interface AbandonedCartRecord {
  id: string;
  session_key: string;
  user_id?: string;
  customer_email: string;
  customer_name?: string;
  items: AbandonedCartItemSnapshot[];
  subtotal: number;
  reminder_count: number;
  last_reminded_at?: string;
  recovered: boolean;
  updated_at: string;
  created_at: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id?: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
  image_url?: string;
  transferred_to_code?: string; // Código del pedido al que fue transferido (ej: ALY-0005)
  transferred_from_code?: string; // Código del pedido de origen (ej: ALY-0004)
}

export type OrderStatus =
  | "pendiente"
  | "confirmado"
  | "enviado"
  | "entregado"
  | "cancelado"
  | "ajuste_anterior";

export interface Order {
  id: string;
  code: string; // ALY-0001
  public_token: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  customer_id_number?: string;
  city: string;
  neighborhood: string;
  address: string;
  notes?: string;
  delivery_method: "envio" | "recoger";
  subtotal: number;
  shipping_cost: number;
  total: number;
  status: OrderStatus;
  internal_notes?: string;
  created_at: string;
  order_items?: OrderItem[];
  parent_order_code?: string; // Código del pedido original si proviene de un despacho parcial
  coupon_code?: string;
  discount_amount?: number;
  wallet_amount_used?: number;
  free_shipping_coupon?: boolean;
}

export interface UpdateOrderInput {
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  customer_id_number?: string;
  city?: string;
  neighborhood?: string;
  address?: string;
  notes?: string;
  delivery_method?: "envio" | "recoger";
  shipping_cost?: number;
  status?: OrderStatus;
  internal_notes?: string;
  parent_order_code?: string;
  order_items?: {
    id?: string;
    product_id?: string;
    product_name: string;
    unit_price: number;
    quantity: number;
    subtotal?: number;
    image_url?: string;
    transferred_to_code?: string;
    transferred_from_code?: string;
  }[];
}

export interface CheckoutFormData {
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  customer_id_number: string;
  city: string;
  neighborhood: string;
  address: string;
  indications?: string;
  delivery_method: "envio" | "recoger";
  notes?: string;
}

export interface Customer {
  id: string;
  id_number: string; // Cédula o documento de identidad único
  name: string;
  email: string;
  phone: string;
  city: string;
  neighborhood?: string;
  address?: string;
  orders_count: number;
  total_spent: number;
  first_order_date: string;
  last_order_date?: string;
  notes?: string;
  created_at: string;
  updated_at?: string;
}

export interface CreateCustomerInput {
  id_number: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  neighborhood?: string;
  address?: string;
  notes?: string;
}

export interface UpdateCustomerInput {
  id_number?: string;
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  neighborhood?: string;
  address?: string;
  notes?: string;
}

export interface InventoryMovement {
  id: string;
  product_id: string;
  product_name?: string;
  type: "entrada" | "salida" | "ajuste" | "devolucion";
  quantity: number;
  reason: string;
  order_id?: string;
  created_by?: string;
  created_at: string;
}

export interface StoreSettings {
  name: string;
  slogan: string;
  city: string;
  whatsapp_number: string;
  instagram_url?: string;
  facebook_url?: string;
  tiktok_url?: string;
  default_shipping_cost: number;
  low_stock_threshold: number;
  footer_invoice_text: string;
  logo_url?: string;
  color_palette?: string;
  primary_color?: string;
  secondary_color?: string;
  header_bg_color?: string;
  text_color?: string;
}

export interface BannerSlide {
  id: string;
  title: string;
  subtitle: string;
  highlight_text?: string;
  badge_text?: string;
  cta_text: string;
  link: string;
  image_url: string;
  bg_gradient: string;
  sort_order: number;
  duration_ms?: number;
  is_active: boolean;
}

export interface TrustItem {
  id: string;
  title: string;
  description: string;
  icon: string;
}

