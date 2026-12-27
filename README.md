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
5. **Admins / Moderators** (`Demo Moderator Sandbox` · `Approved Government / Tourism Admin`)
   - Protected workspace with centralized UI and handler permission helpers (`src/utils/permissions.ts`).
   - Public self-service Super Admin claim forms have been **removed**. A clearly labelled **Demo Moderator Sandbox** (`demo-sandbox@local.invalid`) lets reviewers inspect moderation queues in this frontend prototype without mimicking real authentication or conferring backend privileges.
   - Ordinary users cannot self-register as Government Admins. Requests require a **canonical Indian State/UT** jurisdiction, bind strictly to a **stable account ID** (never auto-granted by email string alone), and require explicit Super Admin approval. Jurisdiction restrictions use exact canonical matching (rejecting partial or single-character substrings) and govern destination, safety-alert, **and review** moderation.
   - Self-approval is blocked on submissions, reviews, and community alerts; explicit transition rules block duplicate or invalid actions; rejecting or requesting changes on a previously approved destination immediately removes it from public discovery while preserving immutable moderation history across submissions, reviews, and safety alerts.

### Safety, Content & Asset Accuracy Policy

- Sample catalog entries (`src/data/destinations.ts`) are explicitly labeled **Sample / Demo**.
- Bundled destination images are **AI-generated illustrations**, explicitly labelled as illustrations (not actual photographs of the destinations).
- The SVG map (`src/components/AtlasMapView.tsx`) is explicitly labelled as an **illustrative vector outline** (not an official Survey of India boundary map).
- Auto-generated numeric safety scores (e.g., `82`) and invented local hospitals/contacts have been removed. Unverified safety fields display **`Not yet verified`** / **`Information unavailable`**, paired only with India's official emergency numbers (`112` National Emergency · `1363` Tourist Helpline).
- Approving destination content **never** automatically marks the destination safe.
- **Safety alerts** require an authenticated account, block impersonation phrasing (`hasAuthorityImpersonation`), enter a `Pending Review` (`Unverified — Pending Moderation`) queue before appearing publicly, enforce **required future expiry dates up to 180 days** (rejecting missing/invalid/past/over-limit dates rather than silently making them non-expiring), exclude expired alerts from public display, maintain immutable `moderationHistory`, and clearly distinguish sample demo advisories, approved community reports, and demo moderator notices (never claiming official government verification).
- **Field notes** bind signed-in notes to the authenticated `authorId` (`authorKind: 'account'`), label guest notes strictly as `Guest Contribution` (no free-text impersonation), allow edit/delete strictly by the owning account inside the handler, and safely preserve pre-existing unowned records as `legacy` (or `sample` for seeded notes).
- **Evidence & photo previews:** Review evidence distinguishes submitted vs. moderator-reviewed status and explicitly warns that authenticity is **not independently verified** in this prototype. Contributor local photo previews (`ContributorDashboard`) validate JPG/JPEG/PNG/WebP ≤ 5 MB with `URL.createObjectURL` cleanup and are never stored as base64 in `localStorage`.
- **Storage error handling & migration:** `safeSaveJson` returns `{ ok, error }` and `persistMultipleJson` reports partial write failures; critical handlers never show success messages if persistence fails. Existing `_v2` localStorage data migrates non-destructively when `_v3` keys are absent (legacy global progress moves into the isolated `'guest'` bucket so it never leaks into registered accounts). New entity IDs use `crypto.randomUUID()` and timestamps use ISO-8601 strings.

### Preserved Interactive Features

- **Destination Discovery (`ExploreView`)** — editorial catalog with search, region/category/bookmark filters synchronized with the map, keyboard-operable cards, and dossier drawer (`DestinationDrawer`) displaying **approved reviews only** with accurate average rating.
- **Interactive India Atlas (`AtlasMapView`)** — geographically projected illustrative SVG map with deduplicated markers, synchronized `Saved Only` filter, zoom/reset, and empty-state recovery.
- **Safety Preparedness (`SafetyView`)** — honest unverified safety matrix, dynamic readiness checklist that clears stale results on input change, and moderated community safety alert reporting.
- **Gamified Learning (`LearnView`)** — corrected heritage quiz (tracks **first-attempt accuracy** strictly so retries do not inflate scores), cultural flashcards, and anti-XP-farming progression (one-time XP per quiz item, flashcard, bookmark, safety checklist, field note, review, endorsed destination, and approved submission — isolated per account ID in `localStorage`).

---

## Simulated vs. Production Integrations

| Capability | Current Prototype | Production Requirement |
| --- | --- | --- |
| Account Auth & Passwords | Browser `localStorage` with Web Crypto SHA-256 hash | Server-side Auth (e.g., Firebase Auth / OIDC / Argon2id sessions) |
| Super Admin / Moderator Access | Clearly labelled Demo Moderator Sandbox (local only) | Trusted backend IAM / signed custom claims & server-side RBAC |
| Email / Phone OTP | Strict simulated match (`482910` / `639204`) | Transactional email & SMS OTP API |
| Student Institutional Verification | Simulated check returning `SIM-STU-*` ref | Institutional SSO / academic email verification API |
| Indian Resident Identity & Face Auth | Simulated consent flow only | Authorized UIDAI Aadhaar Face Auth partner via secure backend |
| Foreign Visitor Identity | Simulated consent flow only | Authorized passport KYC provider returning masked status |
| RBAC, Moderation & Audit History | Client-side state in `localStorage` (version `_v3` with recovery warnings) | Backend API + relational DB with server-enforced authorization |
| Media & Visit Evidence | Metadata labels (`mediaAuthenticated: false`, `evidenceAuthenticated: false`) | Signed object storage upload + server-side authenticity checks |
| Safety Metrics & Local Facilities | Displayed as `Not yet verified` / `Information unavailable` | Verified field surveys / authoritative government tourism & health APIs |
| Destination Visuals & Map | Bundled AI-generated illustrations & illustrative SVG outline | Licensed genuine photography & certified Survey of India / GIS basemap |

### Privacy Note

No raw Aadhaar numbers, passport scans, biometric templates, or plaintext passwords are collected, logged, or stored in frontend code or `localStorage`.

---

## Local Development

```bash
npm install
npm run dev
```

Type-check, test, and build:

```bash
npm run lint
npm test
npm run build
```
