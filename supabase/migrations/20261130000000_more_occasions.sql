-- More gifting occasions: seasonal and cultural holidays, plus a few life moments.
-- Values can only be added to an enum, never removed, so this list is append-only.
alter type public.occasion add value if not exists 'hanukkah' after 'christmas';
alter type public.occasion add value if not exists 'holidays' after 'hanukkah';
alter type public.occasion add value if not exists 'valentines' after 'holidays';
alter type public.occasion add value if not exists 'mothers_day' after 'valentines';
alter type public.occasion add value if not exists 'fathers_day' after 'mothers_day';
alter type public.occasion add value if not exists 'easter' after 'fathers_day';
alter type public.occasion add value if not exists 'diwali' after 'easter';
alter type public.occasion add value if not exists 'eid' after 'diwali';
alter type public.occasion add value if not exists 'lunar_new_year' after 'eid';
alter type public.occasion add value if not exists 'anniversary' after 'wedding';
alter type public.occasion add value if not exists 'retirement' after 'graduation';
