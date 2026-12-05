-- New WhatsApp number on the DEE RECORDS site: +234 724 051 7341
-- The DEE site reads its contact number from site_settings, so it is updated here too.
update public.site_settings
   set contact_phone = '+234 724 051 7341', updated_at = now()
 where id = true;

update public.site_settings
   set theme_config = replace(replace(replace(theme_config::text,
         '2347010321548', '2347240517341'),
         '+234 701 032 1548', '+234 724 051 7341'),
         '07010321548', '07240517341')::jsonb
 where id = true and theme_config::text ~ '(2347010321548|701 032 1548|07010321548)';

select contact_phone,
       theme_config::text like '%2347010321548%' or theme_config::text like '%701 032 1548%' as old_number_still_in_settings
  from public.site_settings where id = true;
