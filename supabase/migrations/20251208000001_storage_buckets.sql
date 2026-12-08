-- Create storage buckets for hazard report media
INSERT INTO storage.buckets (id, name, public, avif_autodetection, file_size_limit, allowed_mime_types)
VALUES 
  ('hazard-photos', 'hazard-photos', true, false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic']),
  ('hazard-voice-notes', 'hazard-voice-notes', true, false, 5242880, ARRAY['audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav'])
ON CONFLICT (id) DO NOTHING;

-- Storage policies for hazard-photos
CREATE POLICY "Anyone can view hazard photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'hazard-photos');

CREATE POLICY "Authenticated users can upload hazard photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'hazard-photos');

CREATE POLICY "Users can update own hazard photos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'hazard-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Storage policies for hazard-voice-notes
CREATE POLICY "Anyone can view hazard voice notes"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'hazard-voice-notes');

CREATE POLICY "Authenticated users can upload hazard voice notes"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'hazard-voice-notes');

CREATE POLICY "Users can update own hazard voice notes"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'hazard-voice-notes' AND auth.uid()::text = (storage.foldername(name))[1]);
