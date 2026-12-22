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

-- =============================================================
-- HUE & NOW — DATABASE SCHEMA & SECURITY POLICIES
-- =============================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─────────────────────────────────────────────────────────────
-- SECTION 1: TABLES
-- ─────────────────────────────────────────────────────────────

-- 1. Profiles Table
-- Stores user identity, avatar, and preference toggles.
-- Auto-populated on signup via auth.users trigger.
CREATE TABLE public.profiles (
  id                    UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username              TEXT UNIQUE NOT NULL,
  name                  TEXT,
  avatar_url            TEXT,
  is_public             BOOLEAN DEFAULT FALSE,
  location_enabled      BOOLEAN DEFAULT FALSE,
  notifications_enabled BOOLEAN DEFAULT TRUE,
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Daily Colors Table
-- Stores the deterministic daily color challenge per user per day.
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

-- 3. Photos Table
-- Stores captured challenge photos (up to 6 per day) and Delta-E match scores.
CREATE TABLE public.photos (
  id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id          UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  daily_color_id   UUID REFERENCES public.daily_colors(id) ON DELETE CASCADE NOT NULL,
  storage_path     TEXT NOT NULL,          -- Path inside 'photos' bucket
  picked_color_hex TEXT NOT NULL,          -- Color sampled via tap-to-pixel
  delta_e_score    DECIMAL(6,2) NOT NULL,  -- Perceptual color distance score
  grid_position    INT NOT NULL CHECK (grid_position BETWEEN 1 AND 6),
  latitude         DECIMAL(9,6),           -- Optional geotag (if enabled)
  longitude        DECIMAL(9,6),           -- Optional geotag (if enabled)
  taken_at         TIMESTAMPTZ DEFAULT NOW(),
  date             DATE NOT NULL,
  UNIQUE(user_id, date, grid_position)     -- Enforces max 1 photo per grid slot
);

-- ─────────────────────────────────────────────────────────────
-- SECTION 2: ROW LEVEL SECURITY (RLS)
-- ─────────────────────────────────────────────────────────────

ALTER TABLE public.profiles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_colors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photos       ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
-- Public SELECT allows sign-up validation (checking if username is available)
CREATE POLICY "Public profiles are viewable by everyone"
  ON public.profiles
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Daily Colors Policies (Restricted to owner)
CREATE POLICY "Users can manage their own daily colors"
  ON public.daily_colors
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Photos Policies (Restricted to owner)
CREATE POLICY "Users can manage their own photos"
  ON public.photos
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────
-- SECTION 3: AUTOMATIC PROFILE CREATION TRIGGER
-- ─────────────────────────────────────────────────────────────

-- Function that copies signup metadata into public.profiles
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

-- Trigger firing immediately after auth.users insertion
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- SECTION 4: STORAGE BUCKETS & POLICIES
-- ─────────────────────────────────────────────────────────────

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('photos', 'photos', false),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Storage Policies: 'photos' (Private — User-isolated folders)
CREATE POLICY "Users can upload their own photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'photos' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can read their own photos"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'photos' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete their own photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'photos' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- Storage Policies: 'avatars' (Public read, Owner write)
CREATE POLICY "Avatars are publicly viewable"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'avatars');

CREATE POLICY "Users can upload and update own avatar"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'avatars' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'avatars' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );
