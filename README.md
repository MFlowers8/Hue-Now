# HUE&NOW

> **Explore the World in Color.** A daily color-hunting Progressive Web App (PWA).

> **Status:** Work in Progress — core workflows and PWA capabilities are actively under development.

HUE&NOW challenges users every day with a specific target color name and shade. Throughout the day (12:00 AM – 11:59 PM), users capture live photos of matching objects around them, use an interactive eyedropper to pinpoint their intended target color, and see how closely their find matches the target using perceptual color difference scoring (Delta-E). Users take up to six pictures a day and can explore their color journey over time through a monthly calendar archive.

---

## Project Status

### Implemented

- [x] Project architecture, routing, and layout system (`AppLayout`, `BottomNav`, `ProtectedRoute`)
- [x] Supabase database schema, RLS policies, and storage bucket
- [x] Authentication — Signup (with live username availability check), Login, and email confirmation flow
- [x] `colorUtils.ts` — deterministic daily color engine using `color-name-list` (~9,000 filtered shades)
- [x] Home Page — yesterday/today state machine, dynamic solid background color, photo carousel
- [x] Color Reveal Page — 4-step animated reveal with tap-to-skip
- [x] Camera Page — live viewfinder, front/back toggle, unrevealed guard, 6-photo limit guard

### In Progress / Planned

- [ ] Compare Page — Canvas tap-to-pixel eyedropper, Delta-E scoring, "Add to Collection" / "Retake"
- [ ] Grid Page — collection view with "Back Home" button viewing all photos taken that day
- [ ] Profile Page — monthly calendar archive
- [ ] Day Detail Page — past-day photo viewer
- [ ] Settings Page — avatar upload, username edit, Public/Location/Notifications toggles
- [ ] PWA configuration — Vite PWA plugin, web app manifest, offline caching, installability
- [ ] Push Notifications — daily color drop reminder (optional)

---

## Design & UI Flow

![UI screens exported from Figma](./docs/images/figma-ui-flow.png)

This diagram outlines the planned screens, camera/canvas capture workflow, and navigation routes guiding development in React, TypeScript, and Tailwind CSS.

## App Screenshots

<p align="center">
  <img src="./docs/images/screenshot-splashscreen.png" alt="Splashscreen" width="240" />
  <img src="./docs/images/screenshot-login.PNG" alt="Login Page" width="240" />
  <img src="./docs/images/screenshot-precolor.PNG" alt="Home Page Before Color Reveal" width="240" />
</p>

<p align="center">
  <img src="./docs/images/screenshot-colorReveal.PNG" alt="Color Reveal Page" width="240" />
  <img src="./docs/images/screenshot-postcolorReveal.PNG" alt="Home Page After Color Reveal" width="240" />
  <img src="./docs/images/screenshot-camera.PNG" alt="Camera Page" width="240" />
</p>

```
## Design & UI Flow

![UI screens exported from Figma](/docs/images/figma-ui-flow.png)
This diagram outlines the planned screens, camera/canvas capture workflow, and navigation routes guiding development in React, TypeScript, and Tailwind CSS.

<p align="center">
    <img src="docs/images/screenshot-splashscreen.png)" alt="Splashscreen" width="600" />
</p>

![Screenshot of Splashscreen](/docs/images/screenshot-splashscreen.png)
![Screenshot of Login Page](/docs/images/screenshot-login.PNG)
![Screenshot of Home Page Before color reveal](/docs/images/screenshot-precolor.PNG)
![Screenshot of Color Reveal Page](/docs/images/screenshot-colorReveal.PNG)
![Screenshot of Home page after color reveal](/docs/images/screenshot-postcolorReveal.PNG)
![Screenshot of Camera Page](/docs/images/screenshot-camera.PNG)
```

---

## Features

- **Daily Color Challenge** — Every day at midnight, a new color and name are determined from a curated palette of ~9,000+ visually rich shades.
- **Color Reveal** — A 4-step reveal experience unveiling today's color name and background fill before photo hunting begins.
- **In-the-Moment Camera Only** — Strict live camera capture (`react-webcam`) with no camera-roll photo uploads allowed.
- **Interactive Eyedropper & Delta-E Scoring** — Tap anywhere on captured photos to pick a pixel color and compute an instant perceptual accuracy match score against the target hue using `colorjs.io`.
- **Daily Grid Collection** — Users collect up to 6 photos per day to complete their daily color palette grid.
- **Dynamic Themed Interface** — App backgrounds dynamically match the active target color.
- **Profile & Monthly Calendar History** — An archive of past days showing monthly color swatches, photos, and the ability to review past grids.
- **PWA Ready** — Installable on iOS and Android with offline caching via Vite PWA.

---

## Tech Stack

### Frontend & UI

- **React + Vite** — High-performance React app build tool and dev server
- **TypeScript** — End-to-end type safety and structured data interfaces
- **Tailwind CSS v4** — Utility-first styling for dynamic gradients and responsive layouts
- **React Router (v6/v7)** — Centralized layout architecture and page transitions
- **Lucide React** — Minimalist UI iconography

### Browser & Hardware APIs

- **react-webcam / MediaDevices API** — In-browser hardware camera access with front/back camera toggling
- **Canvas API** — Viewport frame snapshotting and tap-to-pixel RGBA color extraction

### Color Engine

- **colorjs.io** — Color space conversions (RGB → CIELAB) and Delta-E (ΔE) perceptual difference calculation
- **color-name-list** — Database of 30,000+ named color shades filtered for high visual saturation

### Backend & Authentication (Supabase)

- **Supabase Auth** — User signup/login with live username availability validation and email confirmation
- **Supabase PostgreSQL** — Relational database with Row Level Security (RLS) policies
- **Supabase Storage** — Secure cloud bucket storage for captured collection photos

### Utilities & Deployment

- **date-fns** — Date formatting and calendar intervals

---

## Database Schema

The full schema SQL is located in [`docs/schema.sql`](docs/schema.sql).

It creates the following:

**Tables**

- `profiles` — User display names, avatars, and settings toggles (public account, location, notifications)
- `daily_colors` — Per-user daily target color records including hex, name, and reveal status
- `photos` — Captured photo records with storage path, picked color, Delta-E score, grid position, and optional location

**Policies**

- Row Level Security (RLS) enabled on all three tables
- Each table has a policy restricting all operations to the authenticated owner (`auth.uid() = user_id`)
- A database trigger auto-creates a `profiles` row on new user signup

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- A free [Supabase](https://supabase.com/) project

### Setup

```bash
# 1. Clone and install
git clone [https://github.com/your-username/hue-and-now.git]
cd hue-now
npm install

# 2. Add environment variables
cp .env.example .env
# Fill in your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY

# 3. Run the dev server
npm run dev
```

Open `http://localhost:5173` in your browser.

> See [`docs/schema.sql`](docs/schema.sql) to set up your Supabase database tables and policies.

---

## Security

- Row Level Security (RLS) ensures users can only access their own data
- Live camera enforcement via WebRTC — no file upload path exists
- Supabase keys are stored in `.env` and excluded from version control via `.gitignore`
