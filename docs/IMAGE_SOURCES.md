# EventSphere Event Photography & Attribution

All event photographs and category fallback banners are stored locally as optimized `960x540` (16:9) WebP assets under [`frontend/public/images/events/`](../frontend/public/images/events/).

Every photograph is sourced from **Unsplash** ([Unsplash License](https://unsplash.com/license)) or **Pexels** ([Pexels License](https://www.pexels.com/license/)), both of which grant irrevocable, non-exclusive, worldwide copyright permission for commercial and non-commercial use without requiring attribution, though full source links are documented below for transparency.

---

## 1. Event-Specific Photographs (12 Demo Events)

| Event Code      | Event Name                          | Local Asset Path                                             | License / Origin | Source URL                                  |
| --------------- | ----------------------------------- | ------------------------------------------------------------ | ---------------- | ------------------------------------------- |
| `EVT-SFM-2026`  | Startup Founders Meetup             | `/images/events/startup-founders-meetup.webp`                | Pexels License   | https://www.pexels.com/photo/7648057/       |
| `EVT-AIML-2026` | AI and Machine Learning Workshop    | `/images/events/ai-machine-learning-workshop.webp`           | Unsplash License | https://unsplash.com/photos/photo-1640163561346-7778a2edf353 |
| `EVT-TCF-2026`  | Technology Career Fair              | `/images/events/technology-career-fair.webp`                 | Pexels License   | https://www.pexels.com/photo/35138560/      |
| `EVT-CES-2026`  | Cloud Engineering Summit            | `/images/events/cloud-engineering-summit.webp`               | Unsplash License | https://unsplash.com/photos/photo-1762968274962-20c12e6e8ecd |
| `EVT-JSD-2026`  | JavaScript Developers Conference    | `/images/events/javascript-developers-conference.webp`       | Unsplash License | https://unsplash.com/photos/photo-1582192730841-2a682d7375f9 |
| `EVT-LMF-2026`  | Live Music Festival                 | `/images/events/live-music-festival.webp`                    | Unsplash License | https://unsplash.com/photos/photo-1514525253161-7a46d19cd819 |
| `EVT-NFC-2026`  | National Football Championship      | `/images/events/national-football-championship.webp`         | Pexels License   | https://www.pexels.com/photo/39743415/      |
| `EVT-TPA-2026`  | Theatre and Performing Arts Evening | `/images/events/theatre-performing-arts.webp`                | Unsplash License | https://unsplash.com/photos/photo-1562329265-95a6d7a83440 |
| `EVT-DOB-2026`  | DevOps Automation Bootcamp          | `/images/events/devops-automation-bootcamp.webp`             | Unsplash License | https://unsplash.com/photos/photo-1517245386807-bb43f82c33c4 |
| `EVT-DIE-2026`  | Design and Innovation Expo          | `/images/events/design-innovation-expo.webp`                 | Pexels License   | https://www.pexels.com/photo/29608796/      |
| `EVT-CSC-2026`  | Cybersecurity Conference            | `/images/events/cybersecurity-conference.webp`               | Unsplash License | https://unsplash.com/photos/photo-1550751827-4bd374c3f58b |
| `EVT-DPW-2026`  | Digital Photography Workshop        | `/images/events/digital-photography-workshop.webp`           | Unsplash License | https://unsplash.com/photos/photo-1605270854320-07767ebafa10 |

---

## 2. Category Fallback Photographs

When a new event is created without a custom `imageUrl` or an external image URL fails to load, EventSphere automatically falls back to one of these distinct category photographs:

| Category     | Fallback Asset Path                       | License / Origin | Source URL                                  |
| ------------ | ----------------------------------------- | ---------------- | ------------------------------------------- |
| `Music`      | `/images/events/fallback-music.webp`      | Unsplash License | https://unsplash.com/photos/photo-1585279222876-17a681486ded |
| `Technology` | `/images/events/fallback-technology.webp` | Unsplash License | https://unsplash.com/photos/photo-1558494949-ef010cbdcc31 |
| `Sports`     | `/images/events/fallback-sports.webp`     | Pexels License   | https://www.pexels.com/photo/1657324/       |
| `Conference` | `/images/events/fallback-conference.webp` | Pexels License   | https://www.pexels.com/photo/26202153/      |
| `Theatre`    | `/images/events/fallback-theatre.webp`    | Pexels License   | https://www.pexels.com/photo/12616962/      |
| `Workshops`  | `/images/events/fallback-workshops.webp`  | Unsplash License | https://unsplash.com/photos/photo-1542744173-8e7e53415bb0 |
