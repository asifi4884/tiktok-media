# EventPulse daily videos

The EventPulse site (repo asifi4884/eventpulse) builds the day's slides every morning (public/social/<date>-<slot>/tt-NN.jpg,
9:16, plus post.json). This folder turns them into short voiced videos, rendered here so they cost no Netlify credits:

1. `python3 eventpulse/video_job.py --ep-root ~/eventpulse` → jobs/<YYYYMMDD>-ep-morning.json / -ep-evening.json
   (engine "events": the same events plan() picked for the day's slides, as data — a cover with the event count, one
   scene per event with its own natural sentence (day, time, venue, teams for matches), the evening "Bilirdinizmi?"
   site feature, and an eventpulse.az call to action that is also spoken; captions word by word).
2. Commit the job files and push once → the "Render video" workflow adds the ElevenLabs voice and own music,
   renders remotion/src/Events.tsx and publishes
   https://asifi4884.github.io/tiktok-media/v/<YYYYMMDD>-ep-<slot>.mp4 (about 6-8 min per video).
3. Buffer: Instagram **reel** (one video, `type: "reel"`, `shouldShareToFeed: true`, caption = ig_caption), TikTok video
   (caption), and 30 minutes later the same video as **one** Instagram story.

Instagram anti-spam rules (account was flagged on 2026-12-03 for publishing many media in one burst):
one reel per slot instead of a 9-image carousel, the story is a single video (not 9 frames), never in the same minute
as the reel, rotating captions without self-mention/domain, max 5 hashtags, own voice and own music (no copyrighted audio),
never retry a post Buffer reports as spam (it is usually live already — the reconcile task deletes Buffer's failed copy).
