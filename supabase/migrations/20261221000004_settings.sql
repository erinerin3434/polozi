-- Production defaults. Values are business decisions and can be changed by admins in the panel.
insert into public.app_settings (key, value, description) values
  ('free_daily_limit', '20', 'Practice answers per day on the free plan'),
  ('free_mistakes_visible', '5', 'Mistakes visible in the notebook on the free plan'),
  ('premium_price_mkd', '299', 'Premium price in MKD'),
  ('premium_days', '30', 'Days of premium access per payment'),
  ('bank_transfer', 'null', 'Bank transfer details shown to students: {"recipient","bank","iban","account","purpose_prefix"}. null = method disabled')
on conflict (key) do nothing;
