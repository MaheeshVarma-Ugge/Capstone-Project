/* ==========================================================================
   AI INTERVIEW PRO - SQLITE DATABASE SYNC & AUTH SERVICE
   Synchronizes user authentication (username, password, roles) and
   completed interviews/reports section-wise with the local Flask backend
   (backend/app.py) and SQLite (interview_platform.db).
   ========================================================================== */

const DB_BACKEND_URL = window.DB_BACKEND_URL || 'http://localhost:5005';

// Register a new user in SQLite database
async function registerUserBackend(name, email, password, role) {
  try {
    const response = await fetch(`${DB_BACKEND_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `Registration failed (${response.status})`);
    }
    return { success: true, user: data.user };
  } catch (err) {
    console.warn('[DB Auth] Register warning:', err.message);
    return { success: false, error: err.message };
  }
}

// Log in an existing user from SQLite database
async function loginUserBackend(email, password) {
  try {
    const response = await fetch(`${DB_BACKEND_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `Login failed (${response.status})`);
    }
    return { success: true, user: data.user };
  } catch (err) {
    console.warn('[DB Auth] Login warning:', err.message);
    return { success: false, error: err.message };
  }
}

// Fetch all previously asked questions from SQLite database across all historical interviews
async function fetchAskedQuestionsBackend(email = '') {
  try {
    const url = email
      ? `${DB_BACKEND_URL}/api/asked-questions?email=${encodeURIComponent(email)}`
      : `${DB_BACKEND_URL}/api/asked-questions`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Status ${response.status}`);
    return await response.json();
  } catch (err) {
    console.warn('[DB Sync] fetchAskedQuestions skipped:', err.message);
    return [];
  }
}

// Fetch all reports section-wise from SQLite database
async function fetchReportsBackend(email = '') {
  try {
    const url = email 
      ? `${DB_BACKEND_URL}/api/reports?email=${encodeURIComponent(email)}`
      : `${DB_BACKEND_URL}/api/reports`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Status ${response.status}`);
    return await response.json();
  } catch (err) {
    console.warn('[DB Reports] Fetch skipped (backend offline):', err.message);
    return null;
  }
}

// Fetch a single report broken down section-wise
async function fetchReportDetailBackend(interviewId) {
  try {
    const response = await fetch(`${DB_BACKEND_URL}/api/reports/${interviewId}`);
    if (!response.ok) throw new Error(`Status ${response.status}`);
    return await response.json();
  } catch (err) {
    console.warn('[DB Reports] Detail fetch failed:', err.message);
    return null;
  }
}

// Persist interview session & section Q&A into SQLite
async function syncInterviewToBackend(sessionConfig, answers, evaluation) {
  try {
    const payload = {
      user: {
        name: (appState.user && appState.user.name) || 'Guest Candidate',
        email: (appState.user && appState.user.email) || 'guest@local',
        role: (appState.user && appState.user.role) || sessionConfig.roleName
      },
      session: {
        roleName: sessionConfig.roleName,
        difficulty: sessionConfig.difficulty,
        questionCount: sessionConfig.questionCount,
        overallScore: evaluation.overallScore,
        rating: evaluation.rating,
        metrics: evaluation.metrics,
        executiveSummary: evaluation.executiveSummary || ''
      },
      insights: {
        strengths: (evaluation.insights && evaluation.insights.strengths) || [],
        improvements: (evaluation.insights && evaluation.insights.improvements) || [],
        executiveSummary: evaluation.executiveSummary || ''
      },
      qna: evaluation.breakdown.map((b, i) => ({
        questionText: b.questionText,
        category: b.category,
        idealAnswer: b.idealAnswer,
        candidateAnswer: b.candidateAnswer,
        score: b.score,
        feedback: b.feedback,
        howToImprove: b.howToImprove || '',
        keyOmissions: b.keyOmissions || [],
        timeSpentSeconds: (answers[i] && answers[i].timeSpentSeconds) || 0
      }))
    };

    const response = await fetch(`${DB_BACKEND_URL}/api/save-interview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error(`Backend responded with status ${response.status}`);

    const data = await response.json();
    console.log('[DB Sync] Interview saved to interview_platform.db section-wise —', data);
    return data;
  } catch (err) {
    console.warn('[DB Sync] Skipped (backend not reachable):', err.message);
    return null;
  }
}
