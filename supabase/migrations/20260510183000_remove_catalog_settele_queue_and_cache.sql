DROP TRIGGER IF EXISTS trg_catalog_enqueue_video_fetch ON public.catalog_questions;

DROP FUNCTION IF EXISTS public.enqueue_catalog_video_fetch();

DROP TABLE IF EXISTS public.catalog_video_fetch_queue;

DROP TABLE IF EXISTS public.catalog_sat_video_cache;
