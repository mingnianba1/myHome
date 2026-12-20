# 吾家小馆 · 扫码点菜系统（MVP v1）

适用于小型实体饭店的移动端扫码点菜与商家手机端接单管理系统。

## 功能亮点
- **顾客端（手机 H5）**
  - `/m/[tableId]`：顶部桌号与已点订单入口、**招牌特色 & 季节限定**横向推荐栏、左分类右极简列表双栏联动、点击菜品弹出**高清大图与完整简介弹窗**（支持规格选择）、**酒席/聚餐推荐菜单**按人数筛选与**一键整套加购**（自动跳过已估清菜品）、底部购物车与快捷口味备注下单。
  - `/o/[tableId]`：展示本桌所有未结账订单（自动区分首单与餐中加菜）、已退菜标记、整桌总价与线下结账提示。
- **商家管理端（适配手机与平板）**
  - `/admin/login`：核对 `.env.local` 中 `ADMIN_PASSWORD`，下发 HMAC 签名 `HttpOnly Cookie`。
  - `/admin/orders`：实时接单看板（每 10 秒自动轮询 + 新单提示音提醒）、按桌汇总、支持单品退菜与一键结账清台。
  - `/admin/menu`：菜品搜索、新增/编辑（完整简介、规格选项、招牌特色/季节限定与时令角标、手机拍照/相册本地上传）、右侧醒目一键“在售/估清”切换开关。
  - `/admin/recommendations`：自由组合菜品库创建酒席/聚餐推荐菜单，支持按冷菜/热菜/汤品/主食/酒水分组、设置数量与上下架。
  - `/admin/tables`：增删桌号、自动生成带桌号的 `/m/[tableId]` 桌牌二维码并一键下载 PNG。

## 快速启动

1. 复制环境变量文件并填入 PostgreSQL 连接串：
   ```bash
   cp .env.local.example .env.local
   ```
   编辑 `.env.local`，填写 `DATABASE_URL`、`ADMIN_PASSWORD`、`AUTH_SECRET`。

2. 初始化数据库表结构并写入演示数据：
   ```bash
   npm run db:seed
   ```
   （若只需建表不写入演示数据，可运行 `npm run db:init` 或手动执行 `db/schema.sql`。）

3. 启动开发服务器：
   ```bash
   npm run dev
   ```
   - 顾客扫码体验：`http://localhost:3000/m/1`
   - 商家管理后台：`http://localhost:3000/admin/login`（默认密码 `888888`）
