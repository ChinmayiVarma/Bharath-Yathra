# Bharat Yathra (Bharath-Yathra)

A community-driven tourism discovery platform to explore India's lesser-known destinations, cultural heritage, and local attractions through verified user contributions, interactive maps, safety assessments, and gamified learning.

---

## Architecture Overview

Bharat Yathra uses a **single-account, multiple-role** frontend architecture built with React, TypeScript, Vite, and Tailwind CSS v4.

### Entry Experience & User Categories

The homepage (`src/components/HomeView.tsx`) introduces the platform, lets guests **Explore Without Account**, and offers distinct entry flows for five categories:

1. **Students / Learners** (`Basic Student` · `Verified Student`)
   - Basic access via email OTP & age unlocks quizzes, flashcards, and learning tracks.
   - Institutional verification (school/college + student ID or institutional email) unlocks the Verified Student badge. **Does not require Aadhaar or passport verification.**
2. **Travellers / Visitors** (`General Visitor` · `Verified Visitor`)
   - General visitors browse destinations, maps, safety alerts, and bookmarks without identity verification.
   - Optional identity verification unlocks Verified Visitor status for trusted reviews.
3. **Destination Contributors** (`Verified Contributor — Auto-Unlocked`)
   - Requires verified email, phone, identity verification, and simulated face authentication.
   - Role unlocks **automatically** once verification succeeds.
   - **All new destination submissions remain separated from role approval** and pass through admin moderation (`Pending Review`, `Approved`, `Rejected`, `Changes Requested`) before becoming publicly visible.
4. **Reviewers / Verifiers** (`Basic Reviewer` · `Verified Reviewer`)
   - Verified email & phone unlocks Basic Reviewer submissions (moderated).
   - Identity verification + visit evidence unlocks Verified Reviewer status.
5. **Admins / Moderators** (`Super Admin` · `Approved Government / Tourism Admin`)
   - Protected workspace separate from public user dashboards.
   - Ordinary users cannot self-register as administrators.
   - Government / Tourism Admin requests enter a Super Admin approval queue.

### Existing Features Preserved

- **Destination Discovery (`ExploreView`)** — editorial catalog, search, region/category filtering, bookmarks, and dossier drawer (`DestinationDrawer`) with field notes and peer verification.
- **Interactive India Atlas (`AtlasMapView`)** — geographically projected SVG map with zoom, reset, region filters, and clickable destination pins.
- **Safety Assessment (`SafetyView`)** — multi-factor safety matrix, trip readiness checklist generator, and community safety advisories.
- **Gamified Learning (`LearnView`)** — cultural heritage quiz, flashcards, XP ranking, streaks, and explorer badges.

---

## Simulated vs. Future Production Integrations

This stage is a **frontend prototype**. All external verification steps live in a cleanly separated service adapter (`src/services/verificationService.ts`):

| Integration | Current Prototype | Future Production Architecture |
| --- | --- | --- |
| Email / Phone OTP | Simulated codes (`482910` / `639204`) | `POST /api/auth/email-otp/verify` & SMS gateway |
| Student Institutional Check | Simulated verification returning opaque `SIM-STU-*` ref | Institutional domain / SSO or academic verification API |
| Indian Resident Identity & Face Auth | **Simulated consent flow only** | Authorized **UIDAI Aadhaar Face Authentication** provider via secure backend APIs |
| Foreign Visitor Identity | **Simulated consent flow only** | Authorized passport KYC partner returning masked status |
| Role-Based Access & Persistence | Browser `localStorage` | Secure backend auth + relational DB (e.g., PostgreSQL) with server-enforced RBAC |
| Destination & Review Moderation | Client-side moderation ledger | Server-side workflow tables, audit logs, and object storage for original photos |

### Privacy & Security Rule

No raw Aadhaar numbers, passport scans, or biometric templates are collected, logged, or stored in frontend code or `localStorage`. Only boolean verification flags and opaque simulated reference tokens (`SIM-*`) are recorded.

---

## Prototype Demo Accounts

- **Aarav Sharma** (`aarav.sharma@example.edu`) — Basic Student & General Visitor (use to test role upgrades and verification reuse).
- **Chinmayi Varma** (`owner@bharathyathra.org`) — Super Admin / Project Owner (use to test destination approval, review moderation, safety alerts, and Govt Admin approvals).

---

## Local Development

```bash
npm install
npm run dev
```

Build and type-check:

```bash
npm run lint
npm run build
```
