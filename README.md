# AI Interview Pro — Modern AI Mock Interview Platform

A modern, high-converting, responsive web application interface (Frontend SPA) for AI-powered interview preparation. Built using clean **HTML5**, **modern CSS3** (Custom properties, dark glassmorphism, responsive Grid/Flexbox), and **modular vanilla JavaScript**.

---

## 🚀 Key Features & Screen Navigation

1. **Landing Page**:
   - High-impact hero section (*"Ace Your Next Interview with AI Precision"*) with animated badges, dynamic social proof stats, and live simulated session preview.
   - Interactive feature grid highlighting dynamic role-based questions, real-time AI performance analysis, and personalized STAR feedback.
   - 3-step workflow walkthrough (*Upload Resume $\rightarrow$ Mock Session $\rightarrow$ Scorecard*).
   - Theme toggle (Dark Tech Modern & Light theme).

2. **Authentication (Login & Register)**:
   - Centered glassmorphic card modal with smooth tab switcher.
   - Login form with email, password, "Remember Me", and a **1-Click Instant Demo Login** button for quick testing.
   - Register form with name, email, password, and target role dropdown.

3. **Dashboard (Post-Login View)**:
   - **Zero Prior Interviews Guarantee**: Starts fresh with **0 completed interviews**, showing an inviting onboarding empty state card and prompt to start your first session (no fake pre-filled 12 interviews).
   - Dynamic metrics: Total Interviews Completed (`0`), Average Score (`--`), Target Role indicator, and Readiness score.
   - Responsive sidebar with user avatar, name, active role, navigation links, and logout button.

4. **Setup Workflow (Resume Upload & JD Input)**:
   - **Step 1: Resume Upload**: Drag-and-drop file upload zone supporting `.pdf` and `.docx` with animated parsing progress and extracted skill tag chips.
   - **Step 2: Role & JD Setup**: Role selector (Software Engineer, Data Scientist, Product Manager, HR Specialist), category selection checkboxes (*Technical*, *Aptitude*, *HR/Behavioral*), question count selector (3 or 5), and job description / key skills text area.

5. **Interactive Interview Simulator**:
   - Real-time interview card with question category color badge (*Technical*, *Aptitude*, *HR*), progress bar, and live ticking timer with pause/resume capability.
   - AI Interviewer persona box with animated audio speech waveform.
   - **Web Speech API integration**:
     - *Read Aloud*: Text-to-speech AI reads the question aloud with voice visualizer animation.
     - *Voice Dictation*: Speech recognition microphone button to speak your answers.
   - Text answer input box with real-time character & word counter.
   - Next Question, Skip Question, and End Session controls with confirmation.

6. **Detailed Performance & Feedback Screen**:
   - Animated SVG circular score gauge (0-100) with hiring recommendation badge (*Strong Hire*, *Qualified*, *Needs Practice*).
   - Metric breakdown progress bars evaluating:
     - **Technical Accuracy %**
     - **Communication & Clarity %**
     - **Aptitude & Problem Solving %**
   - Actionable *Key Strengths* and *Areas for Improvement* bullet lists.
   - Question-by-question accordion deep dive showing your submitted response, AI performance critique with detected concepts, and AI recommended model answer.

7. **Dedicated User Profile Page**:
   - **Editable Profile Photo**:
     - Click **"Upload Custom Image"** or click on the avatar overlay to choose any local image from your device (instantly converted via `FileReader` to a data URI and saved).
     - Or choose from a curated gallery of preset tech avatars.
     - **Instant Sync**: Updates immediately across the sidebar avatar, topbar avatar, and profile card without reloading!
   - **Editable Profile Form**:
     - Full Name, Email, Phone Number, Target Job Role, Experience Level, and Bio / Pitch.
     - Interactive **Key Skills Tag Manager** (add new skills by typing and pressing Enter or Add, remove with &times;).
     - Save Profile button with validation and toast confirmation.

8. **Analytics & History Screen**:
   - Displays all completed interviews taken during the session (starts at 0 and grows dynamically).
   - View detailed scorecards of any past session.
   - Option to clear history and reset counters back to 0 anytime.

---

## 🛠️ How to Open & Run

This is a **Frontend-only Single Page Application** with **zero build steps** or external package dependencies. Unzip it into its own folder — `index.html` sits at the top level, so serving that folder is all you need.

### Option 1: Direct in Browser
Double-click or open `index.html` directly in Google Chrome, Microsoft Edge, Mozilla Firefox, or Safari.

### Option 2: Local HTTP Server (Recommended)
`cd` into the folder that directly contains `index.html` (the one you just unzipped), then run:
```powershell
python -m http.server 5000
```
Then n
avigate to **`http://localhost:5000`** — the app loads immediately, no extra folder in the URL.

> If you instead see a plain "Directory listing for /" page, it means the server was started one folder too high (e.g. from the parent folder containing this one). `cd` one level down into the folder with `index.html` in it and restart the server.

### Optional: Save interviews to a real SQLite database
By default the app stores everything in browser localStorage. If you also
want every completed interview saved into an actual `.db` file you can open
in VS Code, start the small Flask backend alongside the frontend — see
`backend/README.md`. This is fully optional; the app works completely fine
without it.


# Terminal 1 — website
cd ai-interview-pro
python -m http.server 5000
# Terminal 2 — database backend
cd ai-interview-pro
cd backend
pip install -r requirements.txt
python app.py