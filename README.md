# heavy-rotation

Data for the Heavy Rotation iPhone home-screen widget (built with the Scriptable app).
The widget downloads `latest.json` from this repo. A GitHub Action (`.github/workflows/update-latest.yml`) rebuilds it every hour from the Heavy Rotation CMS using the Framer Server API. It needs the repo secret `FRAMER_API_KEY`.

## What is in here

| File | What it holds |
|---|---|
| `latest.json` | All published Heavy Rotation album reviews, newest first: artist, album, headline, score, stamp tier, cover image, review link |

## Details

- Stamp tiers follow the magazine: 80-89 Certified, 90-99 Top Shelf, 100 Holy Grail.
- Cover images and review links point to the Heavy Rotation site.
- The widget has three layouts, picked with the widget Parameter in iOS: `latest` (default), `scores`, `covers`.
- This repo is public. Only put information here that is already public.
