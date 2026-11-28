/* ==========================================================================
   AI INTERVIEW PRO - INTERVIEW SIMULATOR & TALKING AI AVATAR ENGINE
   ========================================================================== */

class InterviewSimulator {
  constructor() {
    this.sessionConfig = {
      role: 'software_engineer',
      roleName: 'Software Engineer',
      jdText: '',
      resumeText: '',
      difficulty: 'Mid-Level',
      categories: ['technical', 'aptitude', 'hr'],
      questionCount: 3
    };

    this.activeQuestions = [];
    this.currentIndex = 0;
    this.answers = [];
    this.timerInterval = null;
    this.secondsElapsed = 0;
    this.isPaused = false;
    this.isSpeaking = false;
    this.isListening = false;
    this.speechRecognition = null;
    this.baseDictationText = '';
    this.dictatedFinalText = '';
    this.manualStop = false;
    this.mouthInterval = null;
    this.voiceEnabled = this.loadVoiceEnabled();
  }

  // Persisted AI Voice Narration preference (shared between Setup page & in-session toggle)
  loadVoiceEnabled() {
    const saved = localStorage.getItem('ai_interview_voice_enabled');
    return saved === null ? true : saved === 'true';
  }

  setVoiceEnabled(enabled) {
    this.voiceEnabled = enabled;
    localStorage.setItem('ai_interview_voice_enabled', String(enabled));

    // Keep both toggle switches (Setup page + in-session top bar) in sync
    const setupToggle = document.getElementById('setup-voice-toggle');
    const simToggle = document.getElementById('sim-voice-toggle');
    if (setupToggle) setupToggle.checked = enabled;
    if (simToggle) simToggle.checked = enabled;

    // Update status badge pill
    const statusPill = document.getElementById('setup-voice-status-text');
    if (statusPill) {
      statusPill.textContent = enabled ? 'ON' : 'OFF';
      statusPill.className = `voice-status-pill ${enabled ? 'on' : 'off'}`;
    }

    // If voice is turned off mid-speech, stop immediately
    if (!enabled && this.isSpeaking) {
      window.speechSynthesis.cancel();
      this.setSpeakingState(false);
    }

    const speakBtn = document.getElementById('btn-speak-question');
    const statusText = document.getElementById('ai-avatar-status-text');
    if (speakBtn) {
      speakBtn.disabled = !enabled;
      speakBtn.title = enabled ? 'Repeat the question aloud' : 'Turn on AI Voice to use this';
    }
    if (statusText && !this.isSpeaking) {
      statusText.textContent = enabled ? 'AI Interviewer: Ready • Timer active' : 'AI Interviewer: Voice narration is off';
    }
  }

  // Start new mock session asynchronously
  async startSession(config) {
    this.stopVoiceDictation();
    if (this.isSpeaking) {
      window.speechSynthesis.cancel();
      this.setSpeakingState(false);
    }
    this.sessionConfig = { ...this.sessionConfig, ...config };

    showToast('AI is synthesizing custom questions from your role & resume...', 'info');

    // Call LLM Service (live API if configured, or smart generator)
    this.activeQuestions = await llmService.generateInterviewQuestions(this.sessionConfig);

    if (!this.activeQuestions || this.activeQuestions.length === 0) {
      showToast('Could not initialize questions. Using standard question bank.', 'error');
      this.activeQuestions = getQuestionsForSession(
        this.sessionConfig.role,
        this.sessionConfig.categories,
        this.sessionConfig.questionCount
      );
    }

    this.currentIndex = 0;
    this.answers = this.activeQuestions.map(q => ({
      questionId: q.id,
      questionText: q.question,
      category: q.category,
      difficulty: q.difficulty || this.sessionConfig.difficulty,
      keywords: q.keywords || ['architecture', 'trade-offs'],
      idealAnswer: q.idealAnswer,
      contextTip: q.contextTip,
      candidateAnswer: '',
      timeSpentSeconds: 0
    }));

    this.secondsElapsed = 0;
    this.isPaused = false;
    this.startTimer();
    this.renderCurrentQuestion();

    // Automatically speak the first question aloud via talking AI avatar
    setTimeout(() => {
      this.readQuestionAloud();
    }, 600);

    return true;
  }

  // Timer controls
  startTimer() {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      if (!this.isPaused) {
        this.secondsElapsed++;
        if (this.answers[this.currentIndex]) {
          this.answers[this.currentIndex].timeSpentSeconds++;
        }
        this.updateTimerDisplay();
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    if (this.isPaused) {
      this.stopVoiceDictation();
    }
    const pauseBtn = document.getElementById('btn-timer-pause');
    if (pauseBtn) {
      pauseBtn.innerHTML = this.isPaused
        ? `<svg width="14" height="14" fill="currentColor" viewBox="0 0 16 16"><path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"/></svg> Resume`
        : `<svg width="14" height="14" fill="currentColor" viewBox="0 0 16 16"><path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z"/></svg> Pause`;
    }
  }

  updateTimerDisplay() {
    const timerEl = document.getElementById('interview-clock-display');
    if (!timerEl) return;
    const mins = Math.floor(this.secondsElapsed / 60).toString().padStart(2, '0');
    const secs = (this.secondsElapsed % 60).toString().padStart(2, '0');
    timerEl.textContent = `${mins}:${secs}`;
  }

  // Render active question in simulator
  renderCurrentQuestion() {
    this.stopVoiceDictation();
    const q = this.activeQuestions[this.currentIndex];
    if (!q) return;

    // Category Badge
    const categoryBadgeEl = document.getElementById('sim-question-category');
    if (categoryBadgeEl) {
      categoryBadgeEl.className = 'badge';
      if (q.category === 'technical') {
        categoryBadgeEl.classList.add('badge-tech');
        categoryBadgeEl.textContent = `Technical • ${q.difficulty || this.sessionConfig.difficulty}`;
      } else if (q.category === 'aptitude') {
        categoryBadgeEl.classList.add('badge-apt');
        categoryBadgeEl.textContent = `Analytical / Aptitude`;
      } else {
        categoryBadgeEl.classList.add('badge-hr');
        categoryBadgeEl.textContent = `HR & Behavioral`;
      }
    }

    // Counter & Progress Bar
    const counterEl = document.getElementById('sim-question-counter');
    if (counterEl) {
      counterEl.textContent = `Question ${this.currentIndex + 1} of ${this.activeQuestions.length}`;
    }

    const progressPercent = ((this.currentIndex + 1) / this.activeQuestions.length) * 100;
    const progressBarFill = document.getElementById('sim-progress-bar-fill');
    if (progressBarFill) {
      progressBarFill.style.width = `${progressPercent}%`;
    }

    // Question Text & Tip
    const questionTextEl = document.getElementById('sim-question-text');
    if (questionTextEl) {
      questionTextEl.textContent = q.question;
    }

    const tipEl = document.getElementById('sim-question-tip');
    if (tipEl) {
      tipEl.textContent = q.contextTip || 'Focus on structured problem solving, specific technical decisions, and measurable outcomes.';
    }

    // Textarea Answer
    const textarea = document.getElementById('sim-answer-textarea');
    if (textarea) {
      textarea.value = this.answers[this.currentIndex].candidateAnswer || '';
      this.updateWordCount(textarea.value);
    }

    // Update Action Button
    const submitBtn = document.getElementById('sim-btn-submit-next');
    if (submitBtn) {
      const isLast = this.currentIndex === this.activeQuestions.length - 1;
      submitBtn.innerHTML = isLast
        ? `Submit & Complete Interview <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M12.736 3.97a.733.733 0 0 1 1.047 0c.286.289.29.756.01 1.05L7.88 12.01a.733.733 0 0 1-1.065.02L3.217 8.384a.757.757 0 0 1 0-1.06.733.733 0 0 1 1.047 0l3.052 3.093 5.4-6.425z"/></svg>`
        : `Next Question <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M4 8a.5.5 0 0 1 .5-.5h5.793L8.146 5.354a.5.5 0 1 1 .708-.708l3 3a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708-.708L10.293 8.5H4.5A.5.5 0 0 1 4 8"/></svg>`;
    }

    this.setIdleState();
    this.setVoiceEnabled(this.voiceEnabled); // sync toggle UI + speak button disabled state
  }

  // Update Answer word/char count
  updateWordCount(text) {
    const trimmed = text.trim();
    const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
    const charCount = text.length;

    const countEl = document.getElementById('sim-word-count');
    if (countEl) {
      countEl.textContent = `${wordCount} words | ${charCount} characters`;
    }

    if (this.answers[this.currentIndex]) {
      this.answers[this.currentIndex].candidateAnswer = text;
    }

    this.updateTrainerLiveNote(wordCount);
  }

  // AI Trainer: live coaching note that reacts to how much the candidate has written
  updateTrainerLiveNote(wordCount) {
    const noteEl = document.getElementById('ai-trainer-live-note');
    if (!noteEl) return;

    if (wordCount === 0) {
      noteEl.innerHTML = '💡 Use the <strong>STAR method</strong> — Situation, Task, Action, Result — to keep your answer structured.';
    } else if (wordCount < 25) {
      noteEl.innerHTML = '✍️ Good start — try adding more specific detail: what exactly did <em>you</em> do, and what was the outcome?';
    } else if (wordCount < 90) {
      noteEl.innerHTML = '👍 Solid length. Make sure you clearly state the <strong>Result</strong> — a metric, outcome, or lesson learned.';
    } else {
      noteEl.innerHTML = '🎯 Great depth! Read it back once — trim anything that doesn\'t directly support your main point.';
    }
  }

  // Next Question
  proceedNextQuestion() {
    this.stopVoiceDictation();
    const currentAns = document.getElementById('sim-answer-textarea')?.value.trim() || '';
    this.answers[this.currentIndex].candidateAnswer = currentAns;

    if (this.isSpeaking) {
      window.speechSynthesis.cancel();
      this.setSpeakingState(false);
    }

    if (this.currentIndex < this.activeQuestions.length - 1) {
      this.currentIndex++;
      this.renderCurrentQuestion();
      showToast(`Question ${this.currentIndex + 1} of ${this.activeQuestions.length}`, 'info');

      // Auto-speak next question
      setTimeout(() => {
        this.readQuestionAloud();
      }, 400);
    } else {
      this.finishSession();
    }
  }

  // Skip Question
  skipQuestion() {
    this.stopVoiceDictation();
    if (this.isSpeaking) {
      window.speechSynthesis.cancel();
      this.setSpeakingState(false);
    }

    if (this.answers[this.currentIndex]) {
      this.answers[this.currentIndex].candidateAnswer = '[Question Skipped by Candidate]';
    }

    if (this.currentIndex < this.activeQuestions.length - 1) {
      this.currentIndex++;
      this.renderCurrentQuestion();
      showToast('Question skipped.', 'info');
    } else {
      this.finishSession();
    }
  }

  // Complete Interview & Run AI Scoring
  async finishSession() {
    this.stopTimer();
    this.stopVoiceDictation();

    if (this.isSpeaking) {
      window.speechSynthesis.cancel();
      this.setSpeakingState(false);
    }

    showToast('AI is analyzing your answers & preparing detailed feedback...', 'info');

    // Local baseline (always available, ensures scorecard never fails)
    const evaluation = this.evaluateResponses();

    // Call AI evaluation via Backend API (OpenRouter GLM-5.3 Flash)
    try {
      const aiResult = await llmService.evaluateInterviewWithAI(this.sessionConfig, this.answers);
      if (aiResult) {
        this.mergeAIEvaluation(evaluation, aiResult);
        showToast('Interview evaluated by GLM-5.3 Flash! Detailed personalized scorecard ready.', 'success');
      } else {
        showToast('Interview complete! Detailed scorecard and recommendations ready.', 'success');
      }
    } catch (err) {
      console.warn('AI evaluation failed, using built-in scoring engine:', err);
      showToast('Interview complete! Detailed scorecard ready.', 'success');
    }

    const savedRecord = appState.recordInterview(evaluation);

    // Best-effort: persist this interview into SQLite database
    syncInterviewToBackend(this.sessionConfig, this.answers, evaluation);

    renderFeedbackScreen(savedRecord);
    router.navigateTo('feedback');
  }

  // Overlay the AI's scores, ratings and personalized insights onto the local evaluation
  mergeAIEvaluation(evaluation, aiResult) {
    if (typeof aiResult.overallScore === 'number') evaluation.overallScore = Math.round(aiResult.overallScore);
    if (aiResult.rating) evaluation.rating = aiResult.rating;
    if (aiResult.executiveSummary) evaluation.executiveSummary = aiResult.executiveSummary;

    evaluation.metrics = {
      technical: typeof aiResult.technicalScore === 'number' ? Math.round(aiResult.technicalScore) : evaluation.metrics.technical,
      aptitude: typeof aiResult.aptitudeScore === 'number' ? Math.round(aiResult.aptitudeScore) : evaluation.metrics.aptitude,
      communication: typeof aiResult.communicationScore === 'number' ? Math.round(aiResult.communicationScore) : evaluation.metrics.communication
    };

    if (Array.isArray(aiResult.strengths) && aiResult.strengths.length > 0) {
      evaluation.insights.strengths = aiResult.strengths;
    }
    if (Array.isArray(aiResult.improvements) && aiResult.improvements.length > 0) {
      evaluation.insights.improvements = aiResult.improvements;
    }

    if (Array.isArray(aiResult.perQuestionFeedback)) {
      aiResult.perQuestionFeedback.forEach(item => {
        const target = evaluation.breakdown[item.index];
        if (target) {
          if (typeof item.score === 'number') target.score = Math.round(item.score);
          if (item.feedback) target.feedback = item.feedback;
          if (item.howToImprove) target.howToImprove = item.howToImprove;
          if (Array.isArray(item.keyOmissions)) target.keyOmissions = item.keyOmissions;
          if (item.idealAnswer) target.idealAnswer = item.idealAnswer;
        }
      });
    }
  }

  // AI Evaluation Scoring Algorithm
  evaluateResponses() {
    let totalKeywordHits = 0;
    let totalKeywordsPossible = 0;
    let totalWords = 0;

    const breakdown = this.answers.map(ans => {
      const text = (ans.candidateAnswer || '').toLowerCase();
      const isSkipped = text.includes('[question skipped') || text.length === 0;

      let matchedKeywords = [];
      let missingKeywords = [];

      if (!isSkipped) {
        (ans.keywords || []).forEach(kw => {
          totalKeywordsPossible++;
          if (text.includes(kw.toLowerCase())) {
            matchedKeywords.push(kw);
            totalKeywordHits++;
          } else {
            missingKeywords.push(kw);
          }
        });
        totalWords += text.split(/\s+/).length;
      } else {
        totalKeywordsPossible += (ans.keywords || []).length;
        missingKeywords = [...(ans.keywords || [])];
      }

      let qScore = 0;
      if (!isSkipped) {
        const keywordScore = (matchedKeywords.length / (ans.keywords?.length || 1)) * 50;
        const lengthScore = Math.min(30, (text.split(/\s+/).length / 40) * 30);
        const structureScore = 20;
        qScore = Math.min(98, Math.round(keywordScore + lengthScore + structureScore));
      }

      let feedback = '';
      let howToImprove = '';
      if (isSkipped) {
        feedback = 'Question was skipped. In a live interview, skipping conveys a lack of familiarity with this domain. Always attempt a structured response or clarify assumptions.';
        howToImprove = `To score high on this question: 1. Structure your answer using the STAR or Architectural Decomposition framework. 2. Address concepts: ${(ans.keywords || []).slice(0, 3).join(', ') || 'core principles'}. 3. Discuss real-world trade-offs and error handling.`;
      } else if (qScore >= 80) {
        feedback = `Outstanding response! You effectively addressed core architectural trade-offs, mentioning key principles such as ${matchedKeywords.slice(0, 3).join(', ')}.`;
        howToImprove = `To achieve a perfect score: 1. Detail production edge cases like ${missingKeywords[0] || 'sudden traffic spikes'}. 2. Clarify telemetry, observability, and rollback strategies.`;
      } else if (qScore >= 60) {
        feedback = `Solid foundation. To score higher at the ${this.sessionConfig.difficulty} bar, articulate specific edge-cases and incorporate concepts like ${missingKeywords.slice(0, 2).join(', ')}.`;
        howToImprove = `Enhance this response by: 1. Outlining failure mitigation (e.g. circuit breakers, exponential backoff). 2. Quantifying outcomes with specific latency or SLA benchmarks.`;
      } else {
        feedback = `Answer was brief. Ensure you outline specific technical rationale and quantify results. Review the recommended answer below.`;
        howToImprove = `Structure your response step-by-step: 1. State architectural assumptions. 2. Walk through component interactions. 3. Detail why you chose this design over alternatives.`;
      }

      return {
        questionId: ans.questionId,
        questionText: ans.questionText,
        category: ans.category,
        difficulty: ans.difficulty,
        candidateAnswer: ans.candidateAnswer || 'No response provided.',
        score: qScore,
        matchedKeywords,
        missingKeywords,
        keyOmissions: missingKeywords.slice(0, 3),
        feedback,
        howToImprove,
        idealAnswer: ans.idealAnswer || `A top-performing response should clearly structure the solution, detail trade-offs, and cover error recovery.`
      };
    });

    const techQuestions = breakdown.filter(b => b.category === 'technical');
    const aptQuestions = breakdown.filter(b => b.category === 'aptitude');
    const hrQuestions = breakdown.filter(b => b.category === 'hr');

    const avgScore = (arr) => arr.length ? Math.round(arr.reduce((a, c) => a + c.score, 0) / arr.length) : 80;

    const technicalScore = avgScore(techQuestions);
    const aptitudeScore = avgScore(aptQuestions);
    const hrScore = avgScore(hrQuestions);

    const overallScore = Math.round((technicalScore * 0.45) + (aptitudeScore * 0.3) + (hrScore * 0.25));

    let rating = 'Needs Practice';
    if (overallScore >= 85) rating = 'Strong Hire (Top 5%)';
    else if (overallScore >= 72) rating = 'Hire / Qualified';
    else if (overallScore >= 60) rating = 'Lean Hire';

    const strengths = [];
    const improvements = [];

    if (technicalScore >= 75) {
      strengths.push('Demonstrated deep architectural thinking and accurate technical terminology.');
    } else {
      improvements.push({
        area: 'Technical Rigor & Trade-off Analysis',
        whatWasMissing: 'Responses did not sufficiently address concurrency constraints, edge cases, and architectural trade-offs.',
        howToImprove: 'When discussing systems, explicitly compare alternative designs and articulate latency budgets, caching strategies, and data consistency.'
      });
    }

    if (hrScore >= 75) {
      strengths.push('Effectively structured behavioral responses using the STAR method with clear personal accountability.');
    } else {
      improvements.push({
        area: 'Behavioral Impact & Measurable Outcomes',
        whatWasMissing: 'Candidate answers were narrative without quantifying business or team impact.',
        howToImprove: 'Structure behavioral answers with Situation, Task, Action, and quantifiable Result (e.g., % latency reduction, team delivery speed).'
      });
    }

    if (aptitudeScore >= 75) {
      strengths.push('Methodical hypothesis-driven diagnostic logic and structured estimation breakdown.');
    } else {
      improvements.push({
        area: 'Problem Decomposition & Triage Protocol',
        whatWasMissing: 'Skipped structured assumption-testing when diagnosing ambiguous production issues.',
        howToImprove: 'Break troubleshooting into a clear triage tree: inspect telemetry/metrics first, isolate suspect layers, and formulate verifiable test hypotheses.'
      });
    }

    if (strengths.length === 0) {
      strengths.push('Great communication clarity and proactive problem-solving attitude.');
    }

    return {
      role: this.sessionConfig.role,
      roleName: this.sessionConfig.roleName,
      difficulty: this.sessionConfig.difficulty,
      categories: this.sessionConfig.categories,
      questions: this.activeQuestions,
      overallScore,
      rating,
      metrics: {
        technical: technicalScore,
        aptitude: aptitudeScore,
        communication: hrScore
      },
      insights: {
        strengths,
        improvements
      },
      breakdown
    };
  }

  // ==========================================================================
  // TALKING AI AVATAR & SPEECH SYNTHESIS CONTROLS
  // ==========================================================================
  readQuestionAloud() {
    if (this.isListening) {
      this.stopVoiceDictation();
    }

    if (!('speechSynthesis' in window)) {
      showToast('Text-to-speech is not supported in this browser.', 'info');
      return;
    }

    if (!this.voiceEnabled) {
      const statusText = document.getElementById('ai-avatar-status-text');
      if (statusText) statusText.textContent = 'AI Interviewer: Voice narration is off';
      return;
    }

    if (this.isSpeaking) {
      window.speechSynthesis.cancel();
      this.setSpeakingState(false);
      return;
    }

    const q = this.activeQuestions[this.currentIndex];
    if (!q) return;

    const utterance = new SpeechSynthesisUtterance(q.question);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    utterance.onstart = () => this.setSpeakingState(true);
    utterance.onend = () => this.setSpeakingState(false);
    utterance.onerror = () => this.setSpeakingState(false);

    window.speechSynthesis.speak(utterance);
  }

  setSpeakingState(speaking) {
    this.isSpeaking = speaking;
    const stage = document.getElementById('talking-ai-stage');
    const avatarWrap = document.getElementById('ai-face-hologram');
    const speakBtn = document.getElementById('btn-speak-question');
    const statusText = document.getElementById('ai-avatar-status-text');

    if (speaking) {
      if (stage) stage.classList.add('speaking');
      if (avatarWrap) avatarWrap.classList.add('speaking');
      if (speakBtn) speakBtn.innerHTML = `<svg width="14" height="14" fill="currentColor" viewBox="0 0 16 16"><path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z"/></svg> Stop Audio`;
      if (statusText) statusText.textContent = 'AI Interviewer: Speaking question aloud...';
      this.startMouthAnimation();
    } else {
      if (stage) stage.classList.remove('speaking');
      if (avatarWrap) avatarWrap.classList.remove('speaking');
      if (speakBtn) speakBtn.innerHTML = `<svg width="14" height="14" fill="currentColor" viewBox="0 0 16 16"><path d="M11.536 14.01A8.47 8.47 0 0 0 14.026 8a8.47 8.47 0 0 0-2.49-6.01l-.708.707A7.48 7.48 0 0 1 13.025 8c0 2.071-.84 3.946-2.197 5.303z"/><path d="M10.121 12.596A6.48 6.48 0 0 0 12.025 8a6.48 6.48 0 0 0-1.904-4.596l-.707.707A5.48 5.48 0 0 1 11.025 8a5.48 5.48 0 0 1-1.61 3.89z"/><path d="M8.707 11.182A4.5 4.5 0 0 0 10.025 8a4.5 4.5 0 0 0-1.318-3.182L8 5.525A3.5 3.5 0 0 1 9.025 8 3.5 3.5 0 0 1 8 10.475zM6.717 3.55A.5.5 0 0 1 7 4v8a.5.5 0 0 1-.812.39L3.825 10.5H1.5A.5.5 0 0 1 1 10V6a.5.5 0 0 1 .5-.5h2.325l2.363-1.89a.5.5 0 0 1 .529-.06"/></svg> Read Aloud`;
      if (statusText) statusText.textContent = 'AI Interviewer: Ready • Timer active';
      this.stopMouthAnimation();
    }
  }

  // Animate the AI face's mouth path between open/closed shapes while speaking,
  // giving a real (if stylized) talking / lip-sync impression.
  startMouthAnimation() {
    this.stopMouthAnimation();
    const mouthPath = document.getElementById('ai-mouth-path');
    if (!mouthPath) return;

    const shapes = [
      'M 46,78 Q 60,82 74,78',
      'M 44,76 Q 60,92 76,76',
      'M 46,77 Q 60,86 74,77',
      'M 45,76 Q 60,90 75,76'
    ];
    let i = 0;
    this.mouthInterval = setInterval(() => {
      i = (i + 1) % shapes.length;
      mouthPath.setAttribute('d', shapes[i]);
    }, 130);
  }

  stopMouthAnimation() {
    if (this.mouthInterval) {
      clearInterval(this.mouthInterval);
      this.mouthInterval = null;
    }
    const mouthPath = document.getElementById('ai-mouth-path');
    if (mouthPath) mouthPath.setAttribute('d', 'M 46,78 Q 60,82 74,78');
  }

  setListeningState(listening) {
    this.isListening = listening;
    const stage = document.getElementById('talking-ai-stage');
    const avatarWrap = document.getElementById('ai-face-hologram');
    const micBtn = document.getElementById('btn-voice-dictation');
    const statusText = document.getElementById('ai-avatar-status-text');
    const micStatusLabel = document.getElementById('mic-status-label');

    if (listening) {
      if (stage) stage.classList.add('listening');
      if (avatarWrap) avatarWrap.classList.add('listening');
      if (micBtn) micBtn.classList.add('btn-danger');
      if (statusText) statusText.textContent = 'AI Interviewer: Listening to your response...';
      if (micStatusLabel) micStatusLabel.textContent = '🔴 Recording — tap the mic again to stop';
    } else {
      if (stage) stage.classList.remove('listening');
      if (avatarWrap) avatarWrap.classList.remove('listening');
      if (micBtn) micBtn.classList.remove('btn-danger');
      if (statusText) statusText.textContent = this.voiceEnabled ? 'AI Interviewer: Ready • Timer active' : 'AI Interviewer: Voice narration is off';
      if (micStatusLabel) micStatusLabel.textContent = 'Tap the mic to dictate your answer by voice';
    }
  }

  setIdleState() {
    const stage = document.getElementById('talking-ai-stage');
    const avatarWrap = document.getElementById('ai-face-hologram');
    const statusText = document.getElementById('ai-avatar-status-text');
    if (stage) {
      stage.classList.remove('speaking');
      stage.classList.remove('listening');
    }
    if (avatarWrap) {
      avatarWrap.classList.remove('speaking');
      avatarWrap.classList.remove('listening');
    }
    if (statusText) {
      statusText.textContent = 'AI Interviewer: Ready • Timer active';
    }
  }

  stopVoiceDictation() {
    this.manualStop = true;
    this.isListening = false;
    if (this.speechRecognition) {
      try {
        this.speechRecognition.onend = null;
        this.speechRecognition.onerror = null;
        this.speechRecognition.onresult = null;
        this.speechRecognition.stop();
      } catch (e) {
        try {
          this.speechRecognition.abort();
        } catch (err) {}
      }
      this.speechRecognition = null;
    }
    this.dictatedFinalText = '';
    const textarea = document.getElementById('sim-answer-textarea');
    if (textarea) {
      this.baseDictationText = textarea.value.trim();
    }
    this.setListeningState(false);
  }

  // Voice to Text Dictation
  toggleVoiceDictation() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('Voice dictation is not supported in this browser. Please use Chrome or Edge.', 'warning');
      return;
    }

    if (this.isListening) {
      this.stopVoiceDictation();
      return;
    }

    // Stop TTS if currently speaking so the microphone doesn't pick up the computer audio
    if (this.isSpeaking) {
      window.speechSynthesis.cancel();
      this.setSpeakingState(false);
    }

    const textarea = document.getElementById('sim-answer-textarea');
    this.baseDictationText = textarea ? textarea.value.trim() : '';
    this.dictatedFinalText = '';
    this.manualStop = false;
    this.isListening = true;

    try {
      this.startSpeechRecognitionInstance();
      showToast('Microphone active. Speak your response...', 'info');
    } catch (e) {
      console.error('Failed to initialize microphone:', e);
      showToast('Could not initialize microphone.', 'error');
      this.stopVoiceDictation();
    }
  }

  startSpeechRecognitionInstance() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    if (this.speechRecognition) {
      try {
        this.speechRecognition.onend = null;
        this.speechRecognition.onerror = null;
        this.speechRecognition.onresult = null;
        this.speechRecognition.abort();
      } catch (e) {}
      this.speechRecognition = null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      this.setListeningState(true);
    };

    recognition.onresult = (event) => {
      let interim = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const item = event.results[i];
        if (item.isFinal) {
          const chunk = item[0].transcript.trim();
          if (chunk) {
            this.dictatedFinalText = (this.dictatedFinalText ? this.dictatedFinalText + ' ' : '') + chunk;
          }
        } else {
          interim += item[0].transcript;
        }
      }

      const parts = [];
      if (this.baseDictationText) parts.push(this.baseDictationText);
      if (this.dictatedFinalText) parts.push(this.dictatedFinalText);
      if (interim.trim()) parts.push(interim.trim());

      const fullText = parts.join(' ').trim();
      const inputArea = document.getElementById('sim-answer-textarea');
      if (inputArea) {
        inputArea.value = fullText;
        this.updateWordCount(fullText);
      }
    };

    recognition.onerror = (e) => {
      console.warn('Speech recognition error:', e.error);
      if (e.error === 'no-speech') {
        // Silence detected, will auto-restart on onend if still listening
        return;
      }
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        showToast('Microphone access was denied. Please allow microphone permissions in your browser.', 'error');
        this.stopVoiceDictation();
        return;
      }
      if (e.error === 'audio-capture') {
        showToast('No microphone detected. Please check your mic connection.', 'error');
        this.stopVoiceDictation();
        return;
      }
      if (e.error === 'network') {
        showToast('Network error during voice recognition.', 'warning');
        this.stopVoiceDictation();
        return;
      }
      this.stopVoiceDictation();
    };

    recognition.onend = () => {
      if (this.isListening && !this.manualStop) {
        try {
          this.startSpeechRecognitionInstance();
          return;
        } catch (err) {
          console.warn('Auto-restart speech recognition failed:', err);
        }
      }
      this.setListeningState(false);
    };

    this.speechRecognition = recognition;
    recognition.start();
  }
}

// Global simulator singleton
const interviewSimulator = new InterviewSimulator();
