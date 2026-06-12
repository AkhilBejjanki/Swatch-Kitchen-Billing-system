# Swach Kitchen Billing System

Production billing system for Swach Kitchen, Hyderabad.

## Apps

- `frontend`: Vite + React + TypeScript UI deployed to Vercel.
- `backend`: Railway Express API for auth, menu, orders, and reports.
- `printserver`: Separate Windows localhost USB print server on `http://localhost:5000`.
- `supabase/migrations`: PostgreSQL schema, RLS, indexes, and initial seed data.

## Environment Split

The frontend must use both URLs:

- `VITE_API_URL`: Railway backend API.
- `VITE_PRINT_URL`: Local print server, normally `http://localhost:5000`.

The Railway backend never talks to the USB printer. The print server never owns a database connection.
