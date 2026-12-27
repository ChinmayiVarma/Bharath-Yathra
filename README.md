# Bharat Yathra (Bharath-Yathra)

A community-driven tourism discovery platform to explore India's lesser-known destinations, cultural heritage, and local attractions through moderated user contributions, interactive maps, honest safety checklists, and gamified learning.

---

## Architecture Overview

Bharat Yathra uses a **single-account, multiple-role** frontend prototype built with React, TypeScript, Vite, and Tailwind CSS v4.

> **Prototype Boundary:** Frontend authentication, role checks, and `localStorage` persistence are **not** a substitute for server-side authentication, database-enforced RBAC, or real identity verification APIs. Browser `localStorage` is **not** a secure database.

### Entry Experience & User Categories

The homepage (`src/components/HomeView.tsx`) introduces the platform, lets guests **Explore Without Account**, and provides separate entry paths for five categories:

1. **Students / Learners** (`Basic Student` · `Verified Student`)
   - Basic access requires name, age, email, and simulated email OTP verification before unlocking quizzes, flashcards, and learning tracks.
   - Verified Student adds institutional details (school/college + student ID or institutional email) without requiring Aadhaar or passport details.
2. **Travellers / Visitors** (`General Visitor` · `Verified Visitor`)
   - General visitors browse sample destinations, maps, advisories, and bookmarks freely without identity verification.
   - Optional simulated identity verification unlocks Verified Visitor status; verified reviews still require visit evidence.
3. **Destination Contributors** (`Verified Contributor`)
   - Requires simulated contact, identity, and face-auth consent verification before unlocking the contributor workspace.
   - Requires destination name, state, district, India GPS coordinates (`6.5°–37.6° N`, `68.0°–97.5° E`), description, cultural/historical context, photo metadata, and references.
   - **Content approval is strictly separated from role unlock and safety verification.** Every submission enters the moderation queue (`Pending Review`, `Approved`, `Rejected`, `Changes Requested`), supports previewing before submit, edit & resubmit when changes are requested, and maintains a submission history log.
4. **Reviewers / Verifiers** (`Basic Reviewer` · `Verified Reviewer`)
   - Basic Reviewer requires verified contact simulation; all reviews pass through moderation.
   - Verified Reviewer adds simulated identity verification and mandatory visit evidence (evidence is marked unauthenticated pending real verification).
5. **Admins / Moderators** (`Super Admin` · `Approved Government / Tourism Admin`)
   - Protected workspace with centralized UI permission helpers (`src/utils/permissions.ts`).
   - There is **no hardcoded Super Admin password or one-click demo bypass**. On a fresh browser profile, the owner may complete a one-time **First-Run Prototype Owner Setup** with a custom passphrase (hashed client-side via Web Crypto SHA-256). Once claimed, owner setup locks.
   - Ordinary users cannot self-register as Government Admins; requests enter a Super Admin approval queue with jurisdiction checks (`canModerateDestination`).

### Safety & Data Accuracy Policy

- Sample catalog entries (`src/data/destinations.ts`) are explicitly labeled **Sample / Demo**.
- Auto-generated numeric safety scores (e.g., `82`) and invented local hospitals/contacts have been removed.
- Unverified safety fields display **`Not yet verified`** / **`Information unavailable`**, paired only with India's official emergency numbers (`112` National Emergency · `1363` Tourist Helpline).
- Approving destination content **never** automatically marks the destination safe.

### Preserved Interactive Features

- **Destination Discovery (`ExploreView`)** — editorial catalog with search, region/category/bookmark filters synchronized with the map, and dossier drawer (`DestinationDrawer`).
- **Interactive India Atlas (`AtlasMapView`)** — geographically projected SVG map with deduplicated markers, synchronized filters, zoom/reset, and empty-state recovery.
- **Safety Preparedness (`SafetyView`)** — honest unverified safety matrix, dynamic readiness checklist that clears stale results on input change, and community safety alert reporting.
- **Gamified Learning (`LearnView`)** — corrected heritage quiz (varied answer indices, factual explanations, accurate session and overall accuracy), cultural flashcards, and anti-XP-farming progression (one-time XP per quiz item, flashcard, bookmark, safety checklist, and destination endorsement).

---

## Simulated vs. Production Integrations

| Capability | Current Prototype | Production Requirement |
| --- | --- | --- |
| Account Auth & Passwords | Browser `localStorage` with Web Crypto SHA-256 hash | Server-side Auth (e.g., Firebase Auth / OIDC / Argon2id sessions) |
| Email / Phone OTP | Strict simulated match (`482910` / `639204`) | Transactional email & SMS OTP API |
| Student Institutional Verification | Simulated check returning `SIM-STU-*` ref | Institutional SSO / academic email verification API |
| Indian Resident Identity & Face Auth | Simulated consent flow only | Authorized UIDAI Aadhaar Face Auth partner via secure backend |
| Foreign Visitor Identity | Simulated consent flow only | Authorized passport KYC provider returning masked status |
| RBAC, Moderation & Audit History | Client-side state in `localStorage` | Backend API + relational DB with server-enforced authorization |
| Media & Visit Evidence | Metadata labels (`mediaAuthenticated: false`) | Signed object storage upload + server-side authenticity checks |
| Safety Metrics & Local Facilities | Displayed as `Not yet verified` / `Information unavailable` | Verified field surveys / authoritative government tourism & health APIs |

### Privacy Note

No raw Aadhaar numbers, passport scans, biometric templates, or plaintext passwords are collected, logged, or stored in frontend code or `localStorage`.

---

## Local Development

```bash
npm install
npm run dev
```

Type-check and build:

```bash
npm run lint
npm run build
```
