-- Remove placeholder videos seeded with a joke/demo YouTube URL.
-- Replace with real, DGMS-approved training content before production use.
DELETE FROM public.safety_videos
WHERE video_url LIKE '%youtube.com/embed/dQw4w9WgXcQ%';
