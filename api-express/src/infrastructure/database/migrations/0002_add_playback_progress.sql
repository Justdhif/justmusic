ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS artist text;

ALTER TABLE public.listening_history
  ADD COLUMN IF NOT EXISTS position_sec integer NOT NULL DEFAULT 0;
