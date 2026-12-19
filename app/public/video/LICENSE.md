# Hero footage licence

Both clips are stock footage, licensed for commercial use with no attribution required (Pexels Licence).
They are **placeholders**. This is not Belahma's grill and not Belahma's food.

| file | source | notes |
| --- | --- | --- |
| `embers.mp4` | Pexels video 12632758 — https://www.pexels.com/video/close-up-view-of-burning-embers-12632758/ | 6s excerpt from 00:02, cropped to 720x1280, H.264 CRF 30, no audio |
| `grill.mp4` | Pexels video 2961911 — https://www.pexels.com/video/cooking-barbecue-on-stick-in-a-charcoal-grill-2961911/ | full 8s clip, cropped to 720x1280, H.264 CRF 30, no audio |
| `embers.jpg`, `grill.jpg` | first frames of the two clips | poster images |

To replace with Belahma's own footage: film one continuous shot of the charcoal bed (10s) and one of
skewers being turned on the grate (10s), shoot vertical, lock the phone down, no hands in frame,
then encode the same way (`-vf crop=...,scale=720:1280 -crf 30 -an`).
