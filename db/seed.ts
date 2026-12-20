import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { Pool } from "pg";

// 优先读取 .env.local，其次 .env
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("错误：未找到 DATABASE_URL，请先配置 .env.local");
  process.exit(1);
}

const pool = new Pool({ connectionString });

async function runSchema() {
  const schemaPath = path.resolve(process.cwd(), "db", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");
  await pool.query(sql);
  console.log("✓ 数据库表结构 (db/schema.sql) 初始化完成");
}

async function seedData() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1. 桌台
    const tables = [
      { name: "1号桌", capacity: 4, sortOrder: 1 },
      { name: "2号桌", capacity: 4, sortOrder: 2 },
      { name: "3号桌", capacity: 6, sortOrder: 3 },
      { name: "4号桌", capacity: 6, sortOrder: 4 },
      { name: "包间A（牡丹厅）", capacity: 10, sortOrder: 5 },
      { name: "包间B（兰花厅）", capacity: 12, sortOrder: 6 },
    ];
    for (const t of tables) {
      await client.query(
        `INSERT INTO dining_tables (name, capacity, sort_order)
         VALUES ($1, $2, $3)
         ON CONFLICT (name) DO UPDATE SET capacity = EXCLUDED.capacity, sort_order = EXCLUDED.sort_order`,
        [t.name, t.capacity, t.sortOrder]
      );
    }

    // 2. 菜品分类
    const categoryNames = [
      { name: "凉菜开胃", sortOrder: 1 },
      { name: "招牌硬菜", sortOrder: 2 },
      { name: "家常热炒", sortOrder: 3 },
      { name: "老火汤煲", sortOrder: 4 },
      { name: "主食点心", sortOrder: 5 },
      { name: "酒水茶饮", sortOrder: 6 },
    ];

    const categoryMap = new Map<string, number>();
    for (const c of categoryNames) {
      const res = await client.query<{ id: number }>(
        `INSERT INTO categories (name, sort_order)
         VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET sort_order = EXCLUDED.sort_order
         RETURNING id`,
        [c.name, c.sortOrder]
      );
      categoryMap.set(c.name, res.rows[0].id);
    }

    // 3. 菜品库（含招牌特色、季节限定、详细简介、规格 JSON、演示估清菜品）
    const dishes = [
      // 凉菜开胃
      {
        category: "凉菜开胃",
        name: "秘制手撕口水鸡",
        priceCents: 3800,
        unit: "份",
        description:
          "精选农家散养三黄鸡，冰镇过凉后肉质紧实滑嫩。淋上自制十二味香料红油、现磨花椒粉与酥脆花生碎，麻辣鲜香、红亮诱人，是每桌必点的开胃头牌。",
        imageUrl: "/demo/cold-dish.svg",
        specs: [
          {
            name: "辣度",
            required: true,
            options: [
              { label: "微辣", priceDeltaCents: 0 },
              { label: "中辣", priceDeltaCents: 0 },
              { label: "特辣", priceDeltaCents: 0 },
            ],
          },
        ],
        isSignature: true,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 1,
      },
      {
        category: "凉菜开胃",
        name: "老醋蜇头拌黄瓜",
        priceCents: 3200,
        unit: "份",
        description:
          "选用东海大颗海蜇头，经多次冰水漂洗脱盐，口感爽脆弹牙。配以拍脆水果黄瓜、山西陈醋与蒜蓉调汁，酸爽解腻，佐酒下饭两相宜。",
        imageUrl: "/demo/cold-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 2,
      },
      {
        category: "凉菜开胃",
        name: "五香卤牛肉",
        priceCents: 5600,
        unit: "份",
        description:
          "采用牛腱子心部位，以二十年老卤汤慢火浸卤三小时，切薄片筋纹如花、越嚼越香。配干碟辣椒面或蒜泥醋汁，酒席凉菜压轴之选。",
        imageUrl: "/demo/cold-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 3,
      },
      {
        category: "凉菜开胃",
        name: "糟卤毛豆拼花生",
        priceCents: 1800,
        unit: "份",
        description:
          "古法香糟卤汁浸泡整晚，毛豆翠绿饱满、花生软糯入味，带有淡雅酒香，等菜期间最佳下酒小碟。",
        imageUrl: "/demo/cold-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 4,
      },

      // 招牌硬菜
      {
        category: "招牌硬菜",
        name: "外婆红烧肉配笋干",
        priceCents: 6800,
        unit: "份",
        description:
          "小店二十年镇店招牌！精选带皮土猪五花肉，冰糖炒糖色，不加一滴水全用花雕黄酒小火慢焖两小时。肥肉入口即化、瘦肉酥而不柴，天目山嫩笋干吸饱浓郁肉汁，拌米饭一绝。",
        imageUrl: "/demo/signature-dish.svg",
        specs: [
          {
            name: "份量",
            required: true,
            options: [
              { label: "中份（4-5人）", priceDeltaCents: 0 },
              { label: "大份（8-10人）", priceDeltaCents: 2800 },
            ],
          },
        ],
        isSignature: true,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 1,
      },
      {
        category: "招牌硬菜",
        name: "古法清蒸野生大鲈鱼",
        priceCents: 7800,
        unit: "条",
        description:
          "每日清晨鲜活到店，现点现杀。铺姜丝葱白旺火清蒸八分钟，出锅泼热花生油激发豉油鲜香，鱼肉洁白如蒜瓣、鲜嫩无土腥，老人孩子都爱吃。",
        imageUrl: "/demo/signature-dish.svg",
        specs: [],
        isSignature: true,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 2,
      },
      {
        category: "招牌硬菜",
        name: "古法炭火羊蝎子锅",
        priceCents: 11800,
        unit: "锅",
        description:
          "冬季限定滋补硬菜！精选内蒙古草饲羊脊骨，十余种温补草药慢炖四小时，肉烂骨酥、满口胶香。锅底配白萝卜与冻豆腐，越煮越鲜，寒冬聚餐暖胃首选。",
        imageUrl: "/demo/seasonal-dish.svg",
        specs: [
          {
            name: "锅型",
            required: true,
            options: [
              { label: "标准锅（3-5人）", priceDeltaCents: 0 },
              { label: "大团圆锅（8-10人）", priceDeltaCents: 5000 },
            ],
          },
          {
            name: "口味",
            required: true,
            options: [
              { label: "浓香微辣", priceDeltaCents: 0 },
              { label: "原味不辣", priceDeltaCents: 0 },
              { label: "香辣过瘾", priceDeltaCents: 0 },
            ],
          },
        ],
        isSignature: true,
        isSeasonal: true,
        seasonalTag: "冬季限定",
        isSoldOut: false,
        sortOrder: 3,
      },
      {
        category: "招牌硬菜",
        name: "蒜蓉粉丝蒸大明虾",
        priceCents: 8800,
        unit: "份",
        description:
          "活海明虾开背去虾线，金银蒜蓉（一半炸金黄一半生蒜）铺满虾身，底垫龙口细粉丝。虾肉脆弹清甜，粉丝吸足蒜香与虾汁，酒席宴客颜值担当。",
        imageUrl: "/demo/signature-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 4,
      },
      {
        category: "招牌硬菜",
        name: "干锅茶树菇焖土鸡",
        priceCents: 7600,
        unit: "锅",
        description:
          "农家现杀走地土鸡切块煸炒至金黄，搭配野生干茶树菇、青红椒与蒜瓣干锅焖烧，上桌小火咕嘟，越吃越香。",
        imageUrl: "/demo/stirfry-dish.svg",
        specs: [
          {
            name: "辣度",
            required: true,
            options: [
              { label: "微辣", priceDeltaCents: 0 },
              { label: "中辣", priceDeltaCents: 0 },
            ],
          },
        ],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 5,
      },
      {
        category: "招牌硬菜",
        name: "清蒸大闸蟹（公母对蟹）",
        priceCents: 12800,
        unit: "份",
        description:
          "时令鲜活湖蟹，蟹黄满溢、蟹膏黏唇，配紫苏姜茶与秘制蟹醋。因每日鲜货限量供应，售完即止。",
        imageUrl: "/demo/seasonal-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: true,
        seasonalTag: "时令限量",
        isSoldOut: true, // 默认估清用于演示置灰 & 套餐跳过提示
        sortOrder: 6,
      },

      // 家常热炒
      {
        category: "家常热炒",
        name: "冬笋腊肉炒蒜苗",
        priceCents: 4800,
        unit: "份",
        description:
          "冬季当季鲜货！清晨现挖的雷竹冬笋脆嫩清甜，与农家柏木熏制的咸香腊五花、红根青蒜苗大火猛炒，满锅镬气与山野鲜味，一年只卖这两个月。",
        imageUrl: "/demo/seasonal-dish.svg",
        specs: [
          {
            name: "辣度",
            required: true,
            options: [
              { label: "不辣", priceDeltaCents: 0 },
              { label: "微辣（放小米椒）", priceDeltaCents: 0 },
            ],
          },
        ],
        isSignature: false,
        isSeasonal: true,
        seasonalTag: "当季鲜货",
        isSoldOut: false,
        sortOrder: 1,
      },
      {
        category: "家常热炒",
        name: "农家小炒黄牛肉",
        priceCents: 5800,
        unit: "份",
        description:
          "选用新鲜黄牛吊龙肉逆纹切薄片，搭配湖南樟树港青椒、拍蒜与泡椒猛火快炒30秒出锅。牛肉嫩滑多汁、香辣下饭，配白米饭连吃两碗。",
        imageUrl: "/demo/stirfry-dish.svg",
        specs: [
          {
            name: "辣度",
            required: true,
            options: [
              { label: "微辣", priceDeltaCents: 0 },
              { label: "中辣", priceDeltaCents: 0 },
              { label: "湘味重辣", priceDeltaCents: 0 },
            ],
          },
        ],
        isSignature: true,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 2,
      },
      {
        category: "家常热炒",
        name: "霜打矮脚青菜",
        priceCents: 2400,
        unit: "份",
        description:
          "经历初霜洗礼的本地矮脚乌塌菜，自带天然清甜！用猪油渣与蒜瓣大火快炒，菜叶翠绿软糯、解腻爽口，是冬季桌桌必点的时令素菜。",
        imageUrl: "/demo/seasonal-dish.svg",
        specs: [
          {
            name: "做法",
            required: true,
            options: [
              { label: "猪油渣蒜炒（推荐）", priceDeltaCents: 0 },
              { label: "清炒（全素）", priceDeltaCents: 0 },
            ],
          },
        ],
        isSignature: false,
        isSeasonal: true,
        seasonalTag: "冬季尝鲜",
        isSoldOut: false,
        sortOrder: 3,
      },
      {
        category: "家常热炒",
        name: "干煸四季豆",
        priceCents: 2800,
        unit: "份",
        description:
          "新鲜嫩四季豆慢煸至虎皮起皱，加入肉末、宜宾芽菜与干辣椒炒出焦香，咸香干爽，大人小孩都喜欢。",
        imageUrl: "/demo/stirfry-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 4,
      },

      // 老火汤煲
      {
        category: "老火汤煲",
        name: "山药老鸭滋补煲",
        priceCents: 8200,
        unit: "煲",
        description:
          "两年散养麻鸭与焦作铁棍山药、党参红枣小火慢煲三小时。汤色奶白清亮、鲜而不腻，冬季喝上一碗浑身暖洋洋。",
        imageUrl: "/demo/soup-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: true,
        seasonalTag: "冬季滋补",
        isSoldOut: false,
        sortOrder: 1,
      },
      {
        category: "老火汤煲",
        name: "鲜鲫鱼萝卜丝汤",
        priceCents: 4200,
        unit: "盆",
        description:
          "活野生鲫鱼两面煎至金黄，冲入滚水大火熬出浓白鱼汤，下霜打白萝卜丝与枸杞葱花，清甜鲜美、老少皆宜。",
        imageUrl: "/demo/soup-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 2,
      },

      // 主食点心
      {
        category: "主食点心",
        name: "扬州什锦蛋炒饭",
        priceCents: 2800,
        unit: "大份",
        description:
          "隔夜东北五常米配土鸡蛋、虾仁、火腿丁、青豆与甜玉米，旺火颠勺粒粒分明、金黄喷香，适合3-4人分食。",
        imageUrl: "/demo/staple-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 1,
      },
      {
        category: "主食点心",
        name: "现烙葱油千层饼",
        priceCents: 2200,
        unit: "份",
        description:
          "手工现擀现烙，外皮金黄酥脆、内里层次分明满是香葱味，趁热吃焦香掉渣，聚餐主食人气王。",
        imageUrl: "/demo/staple-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 2,
      },
      {
        category: "主食点心",
        name: "五常香米饭",
        priceCents: 300,
        unit: "碗",
        description: "精选东北五常长粒香米，现蒸现打，软糯弹牙。",
        imageUrl: "/demo/staple-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 3,
      },

      // 酒水茶饮
      {
        category: "酒水茶饮",
        name: "现榨热玉米汁",
        priceCents: 2800,
        unit: "扎",
        description:
          "甜玉米粒现磨现煮，浓稠顺滑、自然香甜不加香精，一扎约4-5杯，老人孩子首选饮品。",
        imageUrl: "/demo/drink-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 1,
      },
      {
        category: "酒水茶饮",
        name: "冰镇酸梅汤",
        priceCents: 2200,
        unit: "扎",
        description: "乌梅、山楂、陈皮、甘草古法慢熬，酸甜生津、解辣解腻。",
        imageUrl: "/demo/drink-dish.svg",
        specs: [],
        isSignature: false,
        isSeasonal: false,
        seasonalTag: null,
        isSoldOut: false,
        sortOrder: 2,
      },
    ];

    const dishMap = new Map<string, number>();
    for (const d of dishes) {
      const catId = categoryMap.get(d.category)!;
      const existing = await client.query<{ id: number }>(
        `SELECT id FROM dishes WHERE name = $1 LIMIT 1`,
        [d.name]
      );
      if (existing.rows.length > 0) {
        await client.query(
          `UPDATE dishes
           SET category_id = $1, price_cents = $2, unit = $3, description = $4,
               image_url = $5, specs = $6::jsonb, is_signature = $7, is_seasonal = $8,
               seasonal_tag = $9, is_sold_out = $10, is_active = TRUE, sort_order = $11
           WHERE id = $12`,
          [
            catId,
            d.priceCents,
            d.unit,
            d.description,
            d.imageUrl,
            JSON.stringify(d.specs),
            d.isSignature,
            d.isSeasonal,
            d.seasonalTag,
            d.isSoldOut,
            d.sortOrder,
            existing.rows[0].id,
          ]
        );
        dishMap.set(d.name, existing.rows[0].id);
      } else {
        const res = await client.query<{ id: number }>(
          `INSERT INTO dishes (
             category_id, name, price_cents, unit, description, image_url,
             specs, is_signature, is_seasonal, seasonal_tag, is_sold_out, sort_order
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12)
           RETURNING id`,
          [
            catId,
            d.name,
            d.priceCents,
            d.unit,
            d.description,
            d.imageUrl,
            JSON.stringify(d.specs),
            d.isSignature,
            d.isSeasonal,
            d.seasonalTag,
            d.isSoldOut,
            d.sortOrder,
          ]
        );
        dishMap.set(d.name, res.rows[0].id);
      }
    }

    // 4. 酒席 / 聚餐推荐菜单方案
    const recommendations = [
      {
        name: "6人家庭欢聚经典餐",
        sceneTag: "4-6人聚餐",
        guestCountLabel: "4-6人",
        description:
          "荤素均衡、老少皆宜！包含两道开胃凉菜、外婆红烧肉与清蒸鲈鱼两大招牌硬菜、两道时令家常炒菜、鲜美鱼汤及主食，家人小聚省心不踩雷。",
        coverImageUrl: "/demo/banquet-menu.svg",
        sortOrder: 1,
        items: [
          { dish: "秘制手撕口水鸡", group: "冷菜", qty: 1 },
          { dish: "老醋蜇头拌黄瓜", group: "冷菜", qty: 1 },
          { dish: "外婆红烧肉配笋干", group: "热菜", qty: 1 },
          { dish: "古法清蒸野生大鲈鱼", group: "热菜", qty: 1 },
          { dish: "冬笋腊肉炒蒜苗", group: "热菜", qty: 1 },
          { dish: "霜打矮脚青菜", group: "热菜", qty: 1 },
          { dish: "鲜鲫鱼萝卜丝汤", group: "汤品", qty: 1 },
          { dish: "现烙葱油千层饼", group: "主食", qty: 1 },
          { dish: "现榨热玉米汁", group: "酒水", qty: 1 },
        ],
      },
      {
        name: "十全十美标准酒席",
        sceneTag: "8-10人标准酒席",
        guestCountLabel: "8-10人",
        description:
          "本地街坊办寿宴、满月酒、亲友团聚点单率最高的一套！四凉六热一老火汤双主食配热饮，分量实在、体面大方，上桌倍儿有面子。",
        coverImageUrl: "/demo/banquet-menu.svg",
        sortOrder: 2,
        items: [
          { dish: "秘制手撕口水鸡", group: "冷菜", qty: 1 },
          { dish: "五香卤牛肉", group: "冷菜", qty: 1 },
          { dish: "老醋蜇头拌黄瓜", group: "冷菜", qty: 1 },
          { dish: "糟卤毛豆拼花生", group: "冷菜", qty: 1 },
          { dish: "外婆红烧肉配笋干", group: "热菜", qty: 1 },
          { dish: "古法清蒸野生大鲈鱼", group: "热菜", qty: 1 },
          { dish: "蒜蓉粉丝蒸大明虾", group: "热菜", qty: 1 },
          { dish: "干锅茶树菇焖土鸡", group: "热菜", qty: 1 },
          { dish: "冬笋腊肉炒蒜苗", group: "热菜", qty: 1 },
          { dish: "霜打矮脚青菜", group: "热菜", qty: 1 },
          { dish: "山药老鸭滋补煲", group: "汤品", qty: 1 },
          { dish: "扬州什锦蛋炒饭", group: "主食", qty: 1 },
          { dish: "现烙葱油千层饼", group: "主食", qty: 1 },
          { dish: "现榨热玉米汁", group: "酒水", qty: 2 },
        ],
      },
      {
        name: "冬季暖心高档宴席（含时令蟹）",
        sceneTag: "10-12人高档宴席",
        guestCountLabel: "10-12人",
        description:
          "商务宴请与冬日大家族聚会首选！集合炭火羊蝎子锅、大明虾、清蒸大鲈鱼与时令大闸蟹（若当日限量售罄会自动跳过不计费），滋补丰盛。",
        coverImageUrl: "/demo/banquet-menu.svg",
        sortOrder: 3,
        items: [
          { dish: "五香卤牛肉", group: "冷菜", qty: 1 },
          { dish: "秘制手撕口水鸡", group: "冷菜", qty: 1 },
          { dish: "老醋蜇头拌黄瓜", group: "冷菜", qty: 1 },
          { dish: "古法炭火羊蝎子锅", group: "热菜", qty: 1 },
          { dish: "清蒸大闸蟹（公母对蟹）", group: "热菜", qty: 1 },
          { dish: "蒜蓉粉丝蒸大明虾", group: "热菜", qty: 1 },
          { dish: "古法清蒸野生大鲈鱼", group: "热菜", qty: 1 },
          { dish: "外婆红烧肉配笋干", group: "热菜", qty: 1 },
          { dish: "农家小炒黄牛肉", group: "热菜", qty: 1 },
          { dish: "霜打矮脚青菜", group: "热菜", qty: 1 },
          { dish: "山药老鸭滋补煲", group: "汤品", qty: 1 },
          { dish: "扬州什锦蛋炒饭", group: "主食", qty: 2 },
          { dish: "现榨热玉米汁", group: "酒水", qty: 2 },
        ],
      },
      {
        name: "老顾客回头率TOP热销搭配",
        sceneTag: "以往热销搭配",
        guestCountLabel: "4-6人",
        description:
          "根据近三个月老熟客点单统计组合而成：口水鸡+红烧肉+小炒黄牛肉+干煸四季豆+鱼汤，下饭又过瘾，不知道吃什么直接闭眼点！",
        coverImageUrl: "/demo/banquet-menu.svg",
        sortOrder: 4,
        items: [
          { dish: "秘制手撕口水鸡", group: "冷菜", qty: 1 },
          { dish: "外婆红烧肉配笋干", group: "热菜", qty: 1 },
          { dish: "农家小炒黄牛肉", group: "热菜", qty: 1 },
          { dish: "干煸四季豆", group: "热菜", qty: 1 },
          { dish: "霜打矮脚青菜", group: "热菜", qty: 1 },
          { dish: "鲜鲫鱼萝卜丝汤", group: "汤品", qty: 1 },
          { dish: "五常香米饭", group: "主食", qty: 4 },
        ],
      },
    ];

    for (const rec of recommendations) {
      const existing = await client.query<{ id: number }>(
        `SELECT id FROM recommendation_menus WHERE name = $1 LIMIT 1`,
        [rec.name]
      );
      let menuId: number;
      if (existing.rows.length > 0) {
        menuId = existing.rows[0].id;
        await client.query(
          `UPDATE recommendation_menus
           SET scene_tag = $1, guest_count_label = $2, description = $3,
               cover_image_url = $4, is_active = TRUE, sort_order = $5
           WHERE id = $6`,
          [
            rec.sceneTag,
            rec.guestCountLabel,
            rec.description,
            rec.coverImageUrl,
            rec.sortOrder,
            menuId,
          ]
        );
        await client.query(
          `DELETE FROM recommendation_menu_items WHERE menu_id = $1`,
          [menuId]
        );
      } else {
        const res = await client.query<{ id: number }>(
          `INSERT INTO recommendation_menus (
             name, scene_tag, guest_count_label, description, cover_image_url, sort_order
           )
           VALUES ($1,$2,$3,$4,$5,$6)
           RETURNING id`,
          [
            rec.name,
            rec.sceneTag,
            rec.guestCountLabel,
            rec.description,
            rec.coverImageUrl,
            rec.sortOrder,
          ]
        );
        menuId = res.rows[0].id;
      }

      for (let i = 0; i < rec.items.length; i++) {
        const item = rec.items[i];
        const dishId = dishMap.get(item.dish);
        if (!dishId) continue;
        await client.query(
          `INSERT INTO recommendation_menu_items (menu_id, dish_id, group_name, quantity, sort_order)
           VALUES ($1, $2, $3, $4, $5)`,
          [menuId, dishId, item.group, item.qty, i + 1]
        );
      }
    }

    await client.query("COMMIT");
    console.log(
      `✓ 演示数据写入完成：${tables.length} 张桌台，${categoryNames.length} 个分类，${dishes.length} 道菜品，${recommendations.length} 套推荐菜单`
    );
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function main() {
  const schemaOnly = process.argv.includes("--schema-only");
  await runSchema();
  if (!schemaOnly) {
    await seedData();
  }
}

main()
  .catch((err) => {
    console.error("初始化失败：", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
