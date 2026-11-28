# AI Interview Pro — Autonomous Intelligent Mock Interview & Evaluation System

> **Capstone Project — Team 190**  
> **Repository:** [AI-INTERVIEW-PREPARATION-CAPSTONE-PROJECT-TEAM190]https://github.com/MaheeshVarma-Ugge/Capstone-Project.git

---

## 📌 Executive Summary & Abstract

Securing technical, analytical, and managerial roles in modern competitive hiring requires strong subject mastery, crisp communication under time constraints, and the ability to formulate responses adhering to structured frameworks such as **STAR** (*Situation, Task, Action, Result*). Traditional preparation methods—such as static question banks or human mock interviews—often suffer from static questioning, lack of domain customization, subjective evaluation biases, and scheduling barriers.

**AI Interview Pro** is an autonomous, full-stack, voice-enabled interview preparation system engineered to simulate realistic corporate technical and behavioral interviews. By leveraging cutting-edge Large Language Models (LLMs), real-time speech processing via browser-native Web Speech APIs, and an automated multi-criteria evaluation engine, the platform creates an adaptive, resume-aware interview environment. Candidates receive honest, data-driven scorecards, granular category assessments (*Technical*, *Aptitude*, *Behavioral*), and actionable improvement roadmaps tailored specifically to their performance.

---

## 🌟 Key System Capabilities & Architectural Highlights

### 1. Context-Aware Adaptive Question Generation
- Dynamic prompt engineering synthesizes candidate resumes, target job descriptions (JDs), and selected difficulty levels into tailored interview question sets.
- Strict anti-hallucination and anti-repetition constraints ensure distinct questions across Technical, Aptitude, and HR/Behavioral dimensions.
- Zero boilerplate: questions focus directly on candidate projects, architectural trade-offs, algorithms, and situational scenarios.

### 2. Multi-Modal Conversational AI Engine
- **Intelligent Speech Synthesis (TTS):** Natural, debounce-protected speech synthesis reads each question aloud with synchronized facial visualizer animations.
- **Real-Time Voice Dictation (STT):** Continuous speech recognition with dual-stream tokenization (*interim buffer vs. final commit*) completely eliminates stuttering and duplicate speech transcription.
- **Hands-Free Voice Command Navigation:** Candidates can conduct interviews entirely via natural speech commands without touching a mouse or keyboard.

### 3. Rigorous Evaluation & Honest Scoring Matrix
- **STAR Rubric Evaluation:** Answers are graded against objective criteria including technical accuracy, conceptual clarity, depth of explanation, and conciseness.
- **Zero-Credit Enforcement for Skipped/Empty Answers:** Unlike conventional platforms that generate generic placeholder praise, unanswered or skipped questions receive an honest score of **0**, accompanied by targeted study recommendations and model reference answers.
- **Non-Redundant Feedback Engine:** Evaluates overall performance without repeating critique cards, isolating concrete weaknesses and highlighting demonstrable strengths.

### 4. Interactive Holographic AI Interviewer Interface
- Audio-responsive waveform canvas reacts dynamically to interviewer speech and candidate voice inputs.
- Responsive, dark-mode glassmorphic interface built with clean HTML5/CSS3 and modular ES6+ JavaScript, designed with zero unnecessary framework bloat.

### 5. Persistent Historical Analytics
- Embedded SQLite3 relational backend records complete session audits, including verbatim transcripts, scoring rubrics, and category-level progress over time.
- Integrated dashboard with dynamic readiness scores and interactive trend visualizations.

---

## 🏗️ System Architecture

```
 ┌────────────────────────────────────────────────────────────────────────┐
 │                      Candidate Client (Browser)                        │
 │  ┌──────────────────────────────────────────────────────────────────┐  │
 │  │               Responsive Glassmorphic UI (SPA)                   │  │
 │  │   [Landing]  [Auth]  [Setup/JD]  [Live Interview]  [Scorecard]   │  │
 │  └───────────────┬───────────────────────────────┬──────────────────┘  │
 │                  │ Web Speech API                │ Fetch / REST API    │
 │       ┌──────────┴──────────┐                    │                     │
 │       │  TTS & STT Engine   │                    │                     │
 │       │ (Voice Commands &   │                    │                     │
 │       │  Speech Dictation)  │                    │                     │
 │       └─────────────────────┘                    │                     │
 └──────────────────────────────────────────────────┼─────────────────────┘
                                                    │ HTTP :5005
                                                    ▼
 ┌────────────────────────────────────────────────────────────────────────┐
 │                       Backend Engine (Flask)                           │
 │                                                                        │
 │   ┌──────────────────────┐        ┌────────────────────────────────┐   │
 │   │  REST API Endpoints  │        │       OpenRouter LLM Client    │   │
 │   │  • /api/generate-q   │◄──────►│       (GLM-5.3-Flash / Gemini) │   │
 │   │  • /api/evaluate     │        │   Contextual Prompt Pipelines  │   │
 │   │  • /api/analytics    │        └────────────────────────────────┘   │
 │   └──────────┬───────────┘                                             │
 │              │                                                         │
 │              ▼                                                         │
 │   ┌────────────────────────────────────────────────────────────────┐   │
 │   │                   SQLite3 Relational Storage                   │   │
 │   │   • Users  • Interviews  • Questions  • Transcripts  • Scores  │   │
 │   └────────────────────────────────────────────────────────────────┘   │
 └────────────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Technology Stack

| Layer | Technologies & Frameworks | Purpose & Implementation Details |
| :--- | :--- | :--- |
| **Frontend UI** | HTML5, Modern CSS3 (Glassmorphism, Flex/Grid) | High-speed, responsive, accessible user interface with zero build dependencies |
| **Client Scripting** | Vanilla ES6+ JavaScript, Canvas API | Modular SPA routing, state management, and real-time audio visualizer rendering |
| **Speech Processing** | Web Speech API (`SpeechRecognition`, `SpeechSynthesis`) | In-browser speech-to-text dictation, voice command parser, and text-to-speech narration |
| **Backend API** | Python 3.11, Flask, Flask-CORS | RESTful microservice handling prompt construction, session orchestration, and evaluation |
| **LLM Provider** | OpenRouter API (`z-ai/glm-5.3-flash` / Google Gemini) | High-throughput, low-latency reasoning engine for bespoke question generation & grading |
| **Database** | SQLite3 with Foreign Key Integrity | Relational storage for candidate credentials, interview metadata, questions, and feedback |
| **Environment** | Python `dotenv`, Cross-Origin Resource Sharing (CORS) | Secure environment isolation and cross-origin client integration |

---

## 🗣️ Voice Command System

During live interview sessions, candidate speech is parsed in real time by the intent recognition parser. Candidates can speak the following natural phrases to navigate hands-free:

| Command Phrase | System Action | Behavioral Effect |
| :--- | :--- | :--- |
| `"next question"` | `goToNextQuestion()` | Submits the current answer and navigates to the next question |
| `"skip question"` | `skipQuestion()` | Marks question as skipped, records 0 score, advances immediately |
| `"repeat question"` | `speakCurrentQuestion()` | Cancels current speech and re-narrates the question clearly |
| `"clear answer"` | `clearCurrentAnswer()` | Clears the active answer textarea for a fresh response |
| `"pause timer"` | `pauseInterviewTimer()` | Temporarily halts the session countdown timer |
| `"resume timer"` | `resumeInterviewTimer()` | Resumes active question countdown |
| `"submit interview"` | `finalizeInterview()` | Ends session, triggers LLM evaluation, opens Scorecard |

---

## 📂 Project Directory Structure

```
ai-interview-pro/
├── index.html                   # Core Single Page Application entrypoint
├── css/
│   ├── main.css                 # Base theme variables, glassmorphism, typography
│   ├── auth.css                 # Login and registration modal aesthetics
│   ├── dashboard.css            # Candidate dashboard and metric cards styling
│   ├── interview.css            # Live interview room, avatar visualizer, controls
│   └── scorecard.css            # Evaluation metrics, SVG gauges, feedback accordion
├── js/
│   ├── app.js                   # Application state manager & router
│   ├── auth.js                  # User authentication & session persistence
│   ├── dashboard.js             # Metrics aggregation & recent activity logic
│   ├── interview.js             # STT dictation, voice command engine & TTS controller
│   ├── scorecard.js             # Scorecard renderer, category breakdown & advice cards
│   ├── history.js               # Historical interview logs & clearing utilities
│   └── visualizer.js            # Holographic canvas audio waveform generator
├── backend/
│   ├── app.py                   # Flask REST server, prompt pipelines, SQLite operations
│   ├── interview_platform.db    # SQLite database holding interview history and audit logs
│   ├── requirements.txt         # Python package dependencies
│   └── README.md                # Dedicated backend setup & API documentation
├── assets/                      # Application icons, demo avatars, and branding graphics
├── .env.example                 # Environment configuration template
├── .gitignore                   # Excludes secret keys, virtual environments, and caches
└── README.md                    # Primary project documentation
```

---

## 🚀 Getting Started & Local Setup

### Prerequisites
- **Python 3.10+** installed on your system.
- Modern web browser with Web Speech API support (**Google Chrome**, **Microsoft Edge**, or **Brave** recommended).
- An **OpenRouter API Key** (or Google Gemini API Key) for LLM evaluation.

---

### Step 1: Clone the Repository
```bash
git clone https://github.com/MaheeshVarma-Ugge/Capstone-Project.git
cd AI-INTERVIEW-PREPARATION-CAPSTONE-PROJECT-TEAM190
```

---

### Step 2: Configure Environment Variables
Copy the template configuration file to `.env`:https://github.com/MaheeshVarma-Ugge/Capstone-Project.git
```bash
cp .env.example .env
```
Open `.env` in any text editor and provide your credentials:
```ini
OPENROUTER_API_KEY=your_actual_api_key_here
OPENROUTER_MODEL=z-ai/glm-5.3-flash
PORT=5005
```

---

### Step 3: Set Up and Run the Flask Backend
Open a terminal in the project directory:
```bash
# Navigate to backend directory
cd backend

# Install dependencies
pip install -r requirements.txt

# Run the backend server
python app.py
```
The Flask backend will initialize the SQLite database (`interview_platform.db`) and begin listening on **`http://localhost:5005`**.

---

### Step 4: Run the Frontend Application
Open a second terminal in the root directory:
```bash
# Start a simple HTTP server
python -m http.server 5000
```
Open your browser and navigate to:
```
http://localhost:5000
```

---

## 📊 Evaluation & Scoring Methodology

The evaluation engine adheres to the **STAR Framework** (*Situation, Task, Action, Result*), assessing responses across three core domains:

```mermaid
pie title Evaluation Weight Distribution
    "Technical Accuracy & Depth" : 45
    "Problem Solving & Logic" : 30
    "Communication Clarity & Structure" : 25
```

1. **Technical Accuracy (45%):** Correctness of syntax, architecture patterns, complexity analysis ($O(n)$ bounds), and industry best practices.
2. **Aptitude & Problem Solving (30%):** Logical deduction, edge-case consideration, structured breakdown, and analytical reasoning.
3. **Communication & Structure (25%):** Conciseness, presence of concrete action verbs, clarity of thought, and alignment with the STAR framework.

---

## 🔒 Security, Privacy & Integrity

- **Credential Isolation:** API keys are managed strictly server-side through environment variables (`.env`). Client requests never expose or transmit raw provider credentials.
- **Plagiarism & Originality Guarantee:** All prompt generation templates, speech engine integrations, and evaluation heuristics were independently authored and tested for this capstone project.
- **Client-Side Data Protection:** Candidate profile avatars, session tokens, and local cache records are sanitized to prevent cross-site scripting (XSS) and injection vulnerabilities.

---

## 👥 Capstone Project Information

- **Project Title:** AI Interview Preparation System
- **Team ID:** Team 190
- **Team Members Names & Roles:**
- Ugge Maheesh Varma (Product Lead)
- Kodam Shishir Bhagath (Frontend & UX)
- Vedasree Maduri (AI & ML Engineer)
- Vadde Mokshitha (Database Designer (Backend))
- Pulluri Hari Charan (Documents Formatter)
  
- **Academic Year:** 2026
- **Target Repository:**

---

## 📄 License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
