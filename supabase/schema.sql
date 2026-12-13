-- AI GestureTalk PostgreSQL / Supabase Schema
-- Run this SQL in your Supabase SQL Editor before enabling Authenticated Cloud Sync.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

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

DROP POLICY IF EXISTS "Users can delete own communication history" ON public.communication_history;
CREATE POLICY "Users can delete own communication history"
  ON public.communication_history
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
