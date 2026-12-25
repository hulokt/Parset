-- A student who has not chosen yet starts on the Steady schedule: an hour on each weekday.
alter table public.study_preferences alter column day_minutes set default '{60,60,60,60,60,0,0}';
