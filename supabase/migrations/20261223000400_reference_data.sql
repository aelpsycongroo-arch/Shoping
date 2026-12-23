-- Reference data only. Cargo companies, exchange rate, fees and products are entered by the operator: nothing here is invented.
insert into public.marketplaces (id, name, name_zh, home_url, sort) values
  ('taobao', 'Taobao', '淘宝', 'https://www.taobao.com', 1),
  ('pinduoduo', 'Pinduoduo', '拼多多', 'https://www.pinduoduo.com', 2),
  ('1688', '1688', '1688', 'https://www.1688.com', 3),
  ('alibaba', 'Alibaba', '阿里巴巴国际站', 'https://www.alibaba.com', 4);

insert into public.product_categories (id, name_mn, name_en, name_zh, sort) values
  ('electronics', 'Электроник', 'Electronics', '数码电子', 1),
  ('computers', 'Компьютер, эд анги', 'Computers & parts', '电脑配件', 2),
  ('fashion', 'Хувцас', 'Clothing', '服装', 3),
  ('shoes_bags', 'Гутал, цүнх', 'Shoes & bags', '鞋包', 4),
  ('home', 'Гэр ахуй', 'Home & living', '家居生活', 5),
  ('kids', 'Хүүхдийн бараа', 'Baby & kids', '母婴儿童', 6),
  ('beauty', 'Гоо сайхан', 'Beauty', '美妆个护', 7),
  ('auto', 'Авто сэлбэг', 'Auto parts', '汽车配件', 8),
  ('outdoor', 'Спорт, аялал', 'Sports & outdoor', '运动户外', 9),
  ('tools', 'Багаж, тоног төхөөрөмж', 'Tools & equipment', '五金工具', 10);

insert into public.admin_settings (key, value, is_public) values
  ('price_max_age_hours', '72', true),
  ('cargo_prepaid', 'false', true),
  ('bank_transfer', '{"enabled": false, "bank": "", "account_number": "", "account_name": ""}', true),
  ('ai', '{"enabled": true, "model": null, "effort": "medium", "max_candidates": 8, "daily_limit": 20}', false);

insert into public.order_transitions (from_status, to_status, actor) values
  ('purchasing', 'awaiting_purchasing', 'admin'),
  ('purchased', 'seller_preparing', 'agent'),
  ('purchased', 'shipped_to_china_warehouse', 'agent'),
  ('seller_preparing', 'shipped_to_china_warehouse', 'agent'),
  ('shipped_to_china_warehouse', 'arrived_china_warehouse', 'agent'),
  ('arrived_china_warehouse', 'in_international_transit', 'agent'),
  ('in_international_transit', 'arrived_mongolia', 'agent'),
  ('arrived_mongolia', 'ready_for_pickup', 'agent'),
  ('ready_for_pickup', 'delivered', 'agent');
