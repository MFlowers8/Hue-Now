-- ============================================================
-- HUE&NOW — Supabase PostgreSQL Schema
-- File: docs/schema.sql
-- Run this in your Supabase project's SQL Editor

-- How to use this File:
-- 1. Open your Supabase project dashboard
-- 2. Go to SQL Editor
-- 3. Pate the entire contents of this file and click Run
-- 4. The Storage bucket section (Section 4) may need to be run
--    seperately if your Supabase project already has a photos 
--    bucket - just skip that INSERT line if so.
-- ============================================================


-- ─────────────────────────────────────────────────────────────
-- SECTION 1: TABLES
-- ─────────────────────────────────────────────────────────────

-- 1. Profiles
-- Auto-populated on signup via trigger (see Section 3)
CREATE TABLE public.profiles (
  id                    UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username              TEXT UNIQUE,
  name                  TEXT,
  avatar_url            TEXT,
  is_public             BOOLEAN DEFAULT FALSE,
  allow_location        BOOLEAN DEFAULT FALSE,
  notifications_enabled BOOLEAN DEFAULT TRUE,
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Daily Colors
-- One row per user per day — stores the target color and reveal state
CREATE TABLE public.daily_colors (
  id                  UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id             UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  date                DATE NOT NULL,
  target_color_hex    TEXT NOT NULL,   -- e.g. '#E97451'
  target_color_name   TEXT NOT NULL,   -- e.g. 'Burnt Sienna'
  is_revealed         BOOLEAN DEFAULT FALSE,
  revealed_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, date)
);

-- 3. Photos
-- One row per captured photo — max 6 per user per day (enforced in app)
CREATE TABLE public.photos (
  id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id          UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  daily_color_id   UUID REFERENCES public.daily_colors(id) ON DELETE CASCADE NOT NULL,
  storage_path     TEXT NOT NULL,          -- Supabase Storage bucket path
  picked_color_hex TEXT NOT NULL,          -- Hex color tapped by user via eyedropper
  delta_e_score    DECIMAL(6,2) NOT NULL,  -- Perceptual color difference score
  grid_position    INT NOT NULL CHECK (grid_position BETWEEN 1 AND 6),
  latitude         DECIMAL(9,6),           -- Optional — only stored if user enables location
  longitude        DECIMAL(9,6),           -- Optional — only stored if user enables location
  taken_at         TIMESTAMPTZ DEFAULT NOW(),
  date             DATE NOT NULL,
  UNIQUE(user_id, date, grid_position)     -- Prevents duplicate grid slot entries
);


-- ─────────────────────────────────────────────────────────────
-- SECTION 2: ROW LEVEL SECURITY (RLS)
-- ─────────────────────────────────────────────────────────────

-- Enable RLS on all tables
ALTER TABLE public.profiles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_colors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photos       ENABLE ROW LEVEL SECURITY;

-- Profiles: users can only read and write their own profile row
CREATE POLICY "Users can manage their own profile"
  ON public.profiles
  FOR ALL
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Daily Colors: users can only read and write their own daily color records
CREATE POLICY "Users can manage their own daily colors"
  ON public.daily_colors
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Photos: users can only read and write their own photos
CREATE POLICY "Users can manage their own photos"
  ON public.photos
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- ─────────────────────────────────────────────────────────────
-- SECTION 3: TRIGGER — AUTO-CREATE PROFILE ON SIGNUP
-- ─────────────────────────────────────────────────────────────

-- Function: runs after a new user is inserted into auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, name)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'username',
    NEW.raw_user_meta_data->>'name'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: fires the function above after every new signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();


-- ─────────────────────────────────────────────────────────────
-- SECTION 4: STORAGE BUCKET
-- ─────────────────────────────────────────────────────────────

-- Run this separately in the Supabase Storage dashboard OR via SQL:
-- Creates a private bucket for user photo uploads

INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', false);

-- Storage Policy: authenticated users can upload to their own folder
CREATE POLICY "Users can upload their own photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'photos' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Storage Policy: authenticated users can read their own photos
CREATE POLICY "Users can read their own photos"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'photos' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Storage Policy: authenticated users can delete their own photos
CREATE POLICY "Users can delete their own photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'photos' AND auth.uid()::text = (storage.foldername(name))[1]);