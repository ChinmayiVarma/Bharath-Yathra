# Bharath Yathra - Supabase Database

Database setup is completed on Supabase (PostgreSQL).

## Environment variables

Create a local `.env` file. Do not commit it to GitHub.

VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_publishable_key

Ask the database team member for the project URL and publishable key.
Never use or share the secret / service role key in frontend code.

## Tables

- profiles
- roles
- user_roles
- destinations
- destination_submissions
- reviews
- safety_alerts
- moderation_events
- bookmarks

## Roles

student, traveller, contributor, verifier, super_admin, govt_admin

New users automatically get a profile with 0 XP and the traveller role.

## Storage buckets

- destination-images
- submission-images

Both buckets are public for reading. Upload is allowed for authenticated users.

## Security

Row Level Security is enabled.
Public users can read destinations.
Users can manage their own bookmarks, reviews and submissions.
Admins can read and update pending submissions, reviews and safety alerts.

## Files in this folder

- schema.sql - table structure, functions and RLS policies
- seed.sql - roles and sample destination data
