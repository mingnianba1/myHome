-- ============================================================
-- 小型实体饭店“扫码点菜”系统 (MVP v1) - PostgreSQL Schema
-- ============================================================

-- 通用 updated_at 自动更新触发器函数
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------
-- 1. 桌台表 (dining_tables)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS dining_tables (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(50) NOT NULL UNIQUE,           -- 如：1号桌、2号桌、包间A
  capacity    SMALLINT NOT NULL DEFAULT 4 CHECK (capacity > 0),
  sort_order  INT NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dining_tables_active_sort
  ON dining_tables (is_active, sort_order, id);

DROP TRIGGER IF EXISTS trg_dining_tables_updated_at ON dining_tables;
CREATE TRIGGER trg_dining_tables_updated_at
  BEFORE UPDATE ON dining_tables
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- 2. 菜品分类表 (categories)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(50) NOT NULL UNIQUE,           -- 如：凉菜、招牌热菜、家常小炒、汤品、主食、酒水饮料
  sort_order  INT NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_active_sort
  ON categories (is_active, sort_order, id);

DROP TRIGGER IF EXISTS trg_categories_updated_at ON categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- 3. 菜品表 (dishes)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS dishes (
  id            SERIAL PRIMARY KEY,
  category_id   INT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name          VARCHAR(100) NOT NULL,
  price_cents   INT NOT NULL CHECK (price_cents >= 0), -- 单价（分）
  unit          VARCHAR(20) NOT NULL DEFAULT '份',     -- 计量单位：份/例/锅/斤
  description   TEXT NOT NULL DEFAULT '',              -- 完整菜品简介（食材、口味、时令亮点、推荐理由）
  image_url     TEXT,                                  -- 菜品图片路径（如 /uploads/xxx.jpg）
  specs         JSONB NOT NULL DEFAULT '[]'::jsonb,    -- 规格选项 JSON
  is_signature  BOOLEAN NOT NULL DEFAULT FALSE,        -- 招牌特色标记
  is_seasonal   BOOLEAN NOT NULL DEFAULT FALSE,        -- 季节限定标记
  seasonal_tag  VARCHAR(30),                           -- 可选时令标签，如“冬季限定”“春季尝鲜”
  is_sold_out   BOOLEAN NOT NULL DEFAULT FALSE,        -- 估清（售罄）开关
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,         -- 上下架/软删除开关
  sort_order    INT NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_dishes_specs_array CHECK (jsonb_typeof(specs) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_dishes_category_sort
  ON dishes (category_id, sort_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_dishes_featured
  ON dishes (is_signature, is_seasonal, sort_order)
  WHERE is_active = TRUE AND (is_signature = TRUE OR is_seasonal = TRUE);

CREATE INDEX IF NOT EXISTS idx_dishes_sold_out
  ON dishes (is_sold_out)
  WHERE is_active = TRUE;

DROP TRIGGER IF EXISTS trg_dishes_updated_at ON dishes;
CREATE TRIGGER trg_dishes_updated_at
  BEFORE UPDATE ON dishes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- 4. 推荐菜单 / 酒席套餐表 (recommendation_menus)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recommendation_menus (
  id                SERIAL PRIMARY KEY,
  name              VARCHAR(100) NOT NULL,             -- 方案名称，如“10人标准欢聚酒席”
  scene_tag         VARCHAR(50) NOT NULL,              -- 筛选场景：4-6人聚餐 / 8-10人标准酒席 / 10-12人高档宴席 / 以往热销搭配
  guest_count_label VARCHAR(30) NOT NULL,              -- 展示人数标签，如“8-10人”
  description       TEXT NOT NULL DEFAULT '',          -- 推荐理由/方案简介
  cover_image_url   TEXT,                              -- 封面图路径
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,     -- 上架/下架状态
  sort_order        INT NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recommendation_menus_active_scene
  ON recommendation_menus (is_active, scene_tag, sort_order, id);

DROP TRIGGER IF EXISTS trg_recommendation_menus_updated_at ON recommendation_menus;
CREATE TRIGGER trg_recommendation_menus_updated_at
  BEFORE UPDATE ON recommendation_menus
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- 5. 推荐菜单明细表 (recommendation_menu_items)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recommendation_menu_items (
  id          SERIAL PRIMARY KEY,
  menu_id     INT NOT NULL REFERENCES recommendation_menus(id) ON DELETE CASCADE,
  dish_id     INT NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
  group_name  VARCHAR(30) NOT NULL DEFAULT '热菜',      -- 展示分组：冷菜 / 热菜 / 汤品 / 主食 / 酒水
  quantity    SMALLINT NOT NULL DEFAULT 1 CHECK (quantity > 0),
  sort_order  INT NOT NULL DEFAULT 0,

  CONSTRAINT uq_recommendation_menu_dish UNIQUE (menu_id, dish_id)
);

CREATE INDEX IF NOT EXISTS idx_rec_menu_items_menu_sort
  ON recommendation_menu_items (menu_id, sort_order, id);

CREATE INDEX IF NOT EXISTS idx_rec_menu_items_dish
  ON recommendation_menu_items (dish_id);

-- ------------------------------------------------------------
-- 6. 订单表 (orders)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id                  BIGSERIAL PRIMARY KEY,
  order_no            VARCHAR(32) NOT NULL UNIQUE,     -- 可读订单号，如 20261220-001
  table_id            INT NOT NULL REFERENCES dining_tables(id) ON DELETE RESTRICT,
  table_name_snapshot VARCHAR(50) NOT NULL,            -- 下单时桌号快照
  is_addon            BOOLEAN NOT NULL DEFAULT FALSE,  -- FALSE=首单, TRUE=餐中加菜
  status              VARCHAR(20) NOT NULL DEFAULT 'OPEN'
                        CHECK (status IN ('OPEN', 'COMPLETED', 'CANCELLED')),
  note                TEXT NOT NULL DEFAULT '',        -- 整单备注（如：不要香菜、少辣）
  total_cents         INT NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at        TIMESTAMPTZ                      -- 结账清台时间
);

-- 顾客本桌订单页查询未结账订单
CREATE INDEX IF NOT EXISTS idx_orders_table_status_created
  ON orders (table_id, status, created_at ASC);

-- 商家订单看板每 10s 轮询进行中订单
CREATE INDEX IF NOT EXISTS idx_orders_status_created
  ON orders (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- 7. 订单明细表 (order_items)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
  id                  BIGSERIAL PRIMARY KEY,
  order_id            BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  dish_id             INT REFERENCES dishes(id) ON DELETE SET NULL,
  dish_name_snapshot  VARCHAR(100) NOT NULL,           -- 菜品名快照
  unit_price_cents    INT NOT NULL CHECK (unit_price_cents >= 0), -- 含规格加价后的单价快照（分）
  selected_specs      JSONB NOT NULL DEFAULT '[]'::jsonb,         -- 已选规格快照
  quantity            INT NOT NULL CHECK (quantity > 0),          -- 原始点单数量
  canceled_quantity   INT NOT NULL DEFAULT 0
                        CHECK (canceled_quantity >= 0 AND canceled_quantity <= quantity),
  subtotal_cents      INT GENERATED ALWAYS AS ((quantity - canceled_quantity) * unit_price_cents) STORED,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_order_items_specs_array CHECK (jsonb_typeof(selected_specs) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_order_items_order
  ON order_items (order_id, id);

CREATE INDEX IF NOT EXISTS idx_order_items_dish
  ON order_items (dish_id);
