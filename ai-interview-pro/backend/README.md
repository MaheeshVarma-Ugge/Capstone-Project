# AI Interview Pro — Backend (Flask + SQLite)

A Flask REST backend with an embedded SQLite database (`interview_platform.db`) providing:
1. **User Authentication & Profiles**: Username, email, and password (salted SHA-256 hash) storage and verification.
2. **Section-Wise Reports & History**: Complete mock interview scorecards broken down by section (Technical, Aptitude, HR/Behavioral) with individual questions, candidate answers, scores, feedback, strengths, and improvements.
3. **Dynamic LLM Configuration**: Loads API keys and models from `.env` (`OPENROUTER_API_KEY`, `OPENROUTER_MODEL=z-ai/glm-5.3-flash`) and provides them to the frontend via `/api/config`.

---

## ⚙️ Environment Configuration (.env)

Create a `.env` file in the root or `backend/` folder:

```env
OPENROUTER_API_KEY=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
OPENROUTER_MODEL=z-ai/glm-5.3-flash
```

---

## 🗄️ Database Architecture (`interview_platform.db`)

The SQLite database consists of 4 relational tables:

### 1. `users` Table
Stores registered candidate credentials and roles:
- `user_id` (INTEGER PRIMARY KEY)
- `name` (TEXT) — Username / Candidate full name
- `email` (TEXT UNIQUE) — Candidate login email
- `password_hash` (TEXT) — Salted SHA-256 password hash (`salt$hash`)
- `role` (TEXT) — Target role (e.g., Software Engineer, Data Scientist)
- `created_at` (TEXT) — Timestamp

### 2. `interviews` Table
Stores completed mock interview sessions and aggregated scorecard metrics:
- `interview_id` (INTEGER PRIMARY KEY)
- `user_id` (INTEGER, FOREIGN KEY -> `users.user_id`)
- `role_name` (TEXT)
- `difficulty` (TEXT)
- `question_count` (INTEGER)
- `overall_score` (INTEGER, 0-100)
- `rating` (TEXT, e.g., "Strong Hire", "Qualified", "Needs Practice")
- `technical_score` (INTEGER, 0-100) — Section score
- `aptitude_score` (INTEGER, 0-100) — Section score
- `communication_score` (INTEGER, 0-100) — Section score
- `strengths` (TEXT, JSON array of strengths)
- `improvements` (TEXT, JSON array of growth areas)
- `created_at` (TEXT) — Timestamp

### 3. `questions` Table
Stores individual questions grouped by category/section:
- `question_id` (INTEGER PRIMARY KEY)
- `interview_id` (INTEGER, FOREIGN KEY -> `interviews.interview_id`)
- `category` (TEXT) — Section identifier: "Technical", "Aptitude", "HR / Behavioral"
- `question_text` (TEXT)
- `ideal_answer` (TEXT)
- `order_index` (INTEGER)

### 4. `answers` Table
Stores candidate responses and AI evaluation per question:
- `answer_id` (INTEGER PRIMARY KEY)
- `question_id` (INTEGER, FOREIGN KEY -> `questions.question_id`)
- `user_id` (INTEGER, FOREIGN KEY -> `users.user_id`)
- `answer_text` (TEXT)
- `score` (INTEGER, 0-100)
- `feedback` (TEXT)
- `time_spent_seconds` (INTEGER)
- `created_at` (TEXT)

---

## 🚀 Running the Project

```bash
# Terminal 1 — Frontend (Website)
cd ai-interview-pro
python -m http.server 5000

# Terminal 2 — Backend API (Flask + SQLite)
cd ai-interview-pro/backend
python app.py
```

- **Frontend Application**: `http://localhost:5000`
- **Backend API**: `http://localhost:5001`

---

## 📡 REST API Reference

| Method | Endpoint | Description |
|:---|:---|:---|
| `GET` | `/` | API status and endpoint directory |
| `GET` | `/api/health` | Service and database health check |
| `GET` | `/api/config` | Returns active LLM provider and model configured from `.env` |
| `POST` | `/api/auth/register` | Register user with username, email, password, and role |
| `POST` | `/api/auth/login` | Authenticate user with email and password |
| `POST` | `/api/save-interview` | Save full interview session with section Q&As and feedback |
| `GET` | `/api/reports?email=...` | Retrieve list of candidate reports with section breakdown scores |
| `GET` | `/api/reports/<id>` | Retrieve complete report organized section-wise (Technical, Aptitude, HR) |
| `GET` | `/api/history?email=...` | Legacy history endpoint |
