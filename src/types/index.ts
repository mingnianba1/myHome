export interface DishSpecOption {
  label: string;
  priceDeltaCents: number;
}

export interface DishSpecGroup {
  name: string;
  required: boolean;
  options: DishSpecOption[];
}

export interface SelectedSpec {
  name: string;
  option: string;
  priceDeltaCents: number;
}

export interface DiningTable {
  id: number;
  name: string;
  capacity: number;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: number;
  name: string;
  sort_order: number;
  is_active: boolean;
}

export interface Dish {
  id: number;
  category_id: number;
  category_name?: string;
  name: string;
  price_cents: number;
  unit: string;
  description: string;
  image_url: string | null;
  specs: DishSpecGroup[];
  is_signature: boolean;
  is_seasonal: boolean;
  seasonal_tag: string | null;
  is_sold_out: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface RecommendationMenuItem {
  id: number;
  menu_id: number;
  dish_id: number;
  group_name: string;
  quantity: number;
  sort_order: number;
  dish?: Dish;
}

export interface RecommendationMenu {
  id: number;
  name: string;
  scene_tag: string;
  guest_count_label: string;
  description: string;
  cover_image_url: string | null;
  is_active: boolean;
  sort_order: number;
  total_reference_cents: number;
  items: RecommendationMenuItem[];
}

export interface OrderItem {
  id: number;
  order_id: number;
  dish_id: number | null;
  dish_name_snapshot: string;
  unit_price_cents: number;
  selected_specs: SelectedSpec[];
  quantity: number;
  canceled_quantity: number;
  subtotal_cents: number;
  created_at: string;
}

export interface Order {
  id: number;
  order_no: string;
  table_id: number;
  table_name_snapshot: string;
  is_addon: boolean;
  status: "OPEN" | "COMPLETED" | "CANCELLED";
  note: string;
  total_cents: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  items: OrderItem[];
}

export interface CartItem {
  cartKey: string;
  dishId: number;
  name: string;
  unit: string;
  imageUrl: string | null;
  basePriceCents: number;
  unitPriceCents: number;
  selectedSpecs: SelectedSpec[];
  quantity: number;
}

export const SCENE_TAGS = [
  "4-6人聚餐",
  "8-10人标准酒席",
  "10-12人高档宴席",
  "以往热销搭配",
] as const;

export const RECOMMENDATION_GROUPS = [
  "冷菜",
  "热菜",
  "汤品",
  "主食",
  "酒水",
] as const;

export const QUICK_ORDER_NOTES = [
  "不要香菜",
  "少辣",
  "不放辣",
  "免葱",
  "免蒜",
  "少盐少油",
  "老人小孩吃，做软烂些",
  "一起上菜",
] as const;
