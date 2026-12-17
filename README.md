# Evangadi Forum

Solo Evangadi Phase 4 Week 3 forum with authentication, questions, answers, and AI-assisted document search.

## Features

- Register and log in with JWT
- Ask questions and post answers
- Question detail pages
- Similar-question recommendations
- RAG document upload and search

## Setup

1. Create the database with `backend/db/schema.sql`.
2. Copy `backend/.env.example` to `backend/.env` and add your database, JWT, and Gemini values.
3. Copy `frontend/.env.example` to `frontend/.env` if needed.
4. Install dependencies:

```bash
cd backend && npm install
cd ../frontend && npm install
```

## Run

```bash
cd backend
npm start
```

```bash
cd frontend
npm run dev
```

The API runs on http://localhost:3777 and the frontend runs on http://localhost:5173.
