-- AI GestureTalk PostgreSQL / Supabase Schema
-- Run this SQL in your Supabase SQL Editor before enabling Authenticated Cloud Sync.
-- Safe to re-run (idempotent).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Communication History (text & symbol metadata only — never video or landmarks)
CREATE TABLE IF NOT EXISTS public.communication_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  gesture_id TEXT NOT NULL,
  gesture_name TEXT NOT NULL,
  gesture_symbol TEXT NOT NULL,
  recognized_message TEXT NOT NULL,
  confidence_score DOUBLE PRECISION NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Indexes for fast chronological retrieval and gesture filtering
CREATE INDEX IF NOT EXISTS idx_communication_history_user_created
  ON public.communication_history (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_communication_history_gesture_id
  ON public.communication_history (gesture_id);

-- Row Level Security (strict user-specific data protection)
ALTER TABLE public.communication_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own communication history" ON public.communication_history;
CREATE POLICY "Users can view own communication history"
  ON public.communication_history
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own communication history" ON public.communication_history;
CREATE POLICY "Users can insert own communication history"
  ON public.communication_history
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own communication history" ON public.communication_history;
CREATE POLICY "Users can update own communication history"
  ON public.communication_history
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own communication history" ON public.communication_history;
CREATE POLICY "Users can delete own communication history"
  ON public.communication_history
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 2. Shared User Preferences & Saved Settings (accessibility, speech, haptics, favorites, recent)
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  accessibility JSONB NOT NULL DEFAULT '{"highContrast":false,"largeText":false,"reducedMotion":false}'::jsonb,
  speech JSONB NOT NULL DEFAULT '{"muted":false,"autoSpeak":true,"voiceURI":null,"rate":1}'::jsonb,
  haptics_enabled BOOLEAN NOT NULL DEFAULT true,
  favorite_gestures TEXT[] NOT NULL DEFAULT '{}'::text[],
  recent_gestures TEXT[] NOT NULL DEFAULT '{}'::text[],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own preferences" ON public.user_preferences;
CREATE POLICY "Users can manage own preferences"
  ON public.user_preferences
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3. Shared Gesture Registry & Library Customizations (custom gestures, threshold overrides, validation state)
CREATE TABLE IF NOT EXISTS public.user_gesture_registry (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
  custom_gestures JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.user_gesture_registry ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own gesture registry" ON public.user_gesture_registry;
CREATE POLICY "Users can manage own gesture registry"
  ON public.user_gesture_registry
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
