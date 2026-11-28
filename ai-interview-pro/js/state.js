/* ==========================================================================
   AI INTERVIEW PRO - REACTIVE STATE STORE (ZERO DUMMY USER DEFAULTS)
   ========================================================================== */

const STORAGE_KEYS = {
  USER: 'ai_interview_user_v3',
  HISTORY: 'ai_interview_history_v3'
};

// Clean fresh guest state - NO HARDCODED ALEX MORGAN DUMMY VALUES
const CLEAN_USER = {
  name: '',
  email: '',
  phone: '',
  role: 'Software Engineer',
  roleKey: 'software_engineer',
  expLevel: 'Mid-Level (3-5 Years)',
  bio: '',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
  skills: [],
  joinedDate: 'Joined Today',
  isAuthenticated: false
};

class StateStore {
  constructor() {
    this.user = this.loadUser();
    this.interviews = this.loadHistory();
    this.listeners = [];
  }

  loadUser() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USER);
      return saved ? JSON.parse(saved) : { ...CLEAN_USER };
    } catch (e) {
      return { ...CLEAN_USER };
    }
  }

  saveUser() {
    try {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(this.user));
      this.notify('user_updated', this.user);
    } catch (e) {
      console.error('Failed to save user state', e);
    }
  }

  loadHistory() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.HISTORY);
      // Strictly starts empty: 0 interviews!
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  }

  saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(this.interviews));
      this.notify('history_updated', this.interviews);
    } catch (e) {
      console.error('Failed to save interview history', e);
    }
  }

  updateProfile(updates) {
    this.user = { ...this.user, ...updates };
    this.saveUser();
  }

  updateAvatar(newAvatarDataUri) {
    this.user.avatar = newAvatarDataUri;
    this.saveUser();
  }

  recordInterview(interviewResult) {
    const sessionRecord = {
      id: 'mock_' + Date.now(),
      timestamp: new Date().toISOString(),
      dateFormatted: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      timeFormatted: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      role: interviewResult.role,
      roleName: interviewResult.roleName,
      difficulty: interviewResult.difficulty || 'Mid-Level',
      categories: interviewResult.categories,
      questionCount: interviewResult.questions.length,
      overallScore: interviewResult.overallScore,
      rating: interviewResult.rating,
      metrics: interviewResult.metrics,
      executiveSummary: interviewResult.executiveSummary || '',
      breakdown: interviewResult.breakdown,
      insights: interviewResult.insights
    };

    this.interviews.unshift(sessionRecord);
    this.saveHistory();
    return sessionRecord;
  }

  clearHistory() {
    this.interviews = [];
    this.saveHistory();
    llmService.clearAskedHistory();
  }

  // Retrieve all previously asked questions across all completed sessions
  getAllAskedQuestionTexts() {
    const list = [];
    (this.interviews || []).forEach(sess => {
      if (Array.isArray(sess.breakdown)) {
        sess.breakdown.forEach(b => {
          if (b.questionText && !list.includes(b.questionText)) {
            list.push(b.questionText);
          }
        });
      }
    });
    return list;
  }

  // Aggregate metrics for Dashboard and Analytics
  getMetrics() {
    const total = this.interviews.length;
    if (total === 0) {
      return {
        totalInterviews: 0,
        averageScore: null,
        targetRole: this.user.role || 'Not Specified',
        readinessStatus: 'Not Evaluated Yet',
        readinessPct: 0,
        aggregatedStrengths: [],
        aggregatedImprovements: []
      };
    }

    const totalScore = this.interviews.reduce((acc, curr) => acc + curr.overallScore, 0);
    const avg = Math.round(totalScore / total);

    let readiness = 'Beginner';
    if (avg >= 85) readiness = 'Ready for Offers (Top 5%)';
    else if (avg >= 70) readiness = 'Solid Foundation (Competitive)';
    else if (avg >= 55) readiness = 'Needs Additional Practice';

    // Aggregate Strengths and Improvement areas across all past interviews
    const strengthsSet = new Set();
    const improvementsSet = new Set();

    this.interviews.forEach(session => {
      (session.insights?.strengths || []).forEach(s => strengthsSet.add(s));
      (session.insights?.improvements || []).forEach(imp => improvementsSet.add(imp));
    });

    return {
      totalInterviews: total,
      averageScore: avg,
      targetRole: this.user.role || 'Software Engineer',
      readinessStatus: readiness,
      readinessPct: avg,
      aggregatedStrengths: Array.from(strengthsSet).slice(0, 5),
      aggregatedImprovements: Array.from(improvementsSet).slice(0, 5)
    };
  }

  subscribe(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(cb => cb !== callback);
    };
  }

  notify(event, data) {
    this.listeners.forEach(cb => {
      try {
        cb(event, data);
      } catch (err) {
        console.error('Error in state subscriber', err);
      }
    });
  }
}

// Global state singleton
const appState = new StateStore();
