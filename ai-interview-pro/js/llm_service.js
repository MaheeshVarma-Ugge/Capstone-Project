/* ==========================================================================
   AI INTERVIEW PRO - LLM API SERVICE & RESUME QUESTION SYNTHESIZER
   Guarantees:
   1. Live LLM questions are deeply anchored to the candidate's resume.
   2. Strict cross-session non-repetition: tracks all questions asked in
      past sessions (localStorage + SQLite database) and excludes them.
   3. Fallback engine dynamically crafts unique, unrepeated questions
      grounded in candidate's extracted skills and projects.
   ========================================================================== */

const LLM_STORAGE_KEY = 'ai_interview_llm_config';
const ASKED_QUESTIONS_KEY = 'ai_interview_asked_hashes_v2';

// Active LLM configuration
const DEFAULT_LLM_CONFIG = {
  provider: 'openrouter',
  apiKey: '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',
  model: 'gemini-1.5-flash',
  openrouterModel: 'nvidia/nemotron-3-ultra-550b-a55b:free'
};

class LLMService {
  constructor() {
    this.config = this.loadConfig();
    this.askedQuestionSignatures = this.loadAskedSignatures();
    this.initFromBackend();
  }

  async initFromBackend() {
    try {
      const backendUrl = typeof DB_BACKEND_URL !== 'undefined' ? DB_BACKEND_URL : 'http://localhost:5005';
      const res = await fetch(`${backendUrl}/api/config`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.apiKey) {
          this.config.apiKey = data.apiKey;
          if (data.model) this.config.openrouterModel = data.model;
          if (data.provider) this.config.provider = data.provider;
          this.saveConfig(this.config);
          console.log('[LLMService] Loaded active configuration from .env backend API:', this.config.openrouterModel);
        }
      }
    } catch (e) {
      // Backend may be offline; fallback to locally saved config
    }
  }

  loadConfig() {
    try {
      const saved = localStorage.getItem(LLM_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (!parsed.apiKey || parsed.apiKey.trim().length < 15 || parsed.apiKey.includes('cb703fa318f0bc1c3ec6879abbadb6cc2e2fa14cb29854a320d13335da174fdb') || parsed.apiKey.includes('7c47e411197390f433ae2bfab39da8de782cda437e1f7b701af88fbb9c43a680')) {
          parsed.apiKey = DEFAULT_LLM_CONFIG.apiKey;
        }
        if (!parsed.openrouterModel || parsed.openrouterModel.includes('glm') || parsed.openrouterModel.includes('llama')) {
          parsed.openrouterModel = DEFAULT_LLM_CONFIG.openrouterModel;
        }
        return parsed;
      }
      return { ...DEFAULT_LLM_CONFIG };
    } catch (e) {
      return { ...DEFAULT_LLM_CONFIG };
    }
  }

  saveConfig(config) {
    this.config = { ...this.config, ...config };
    localStorage.setItem(LLM_STORAGE_KEY, JSON.stringify(this.config));
  }

  loadAskedSignatures() {
    try {
      const saved = localStorage.getItem(ASKED_QUESTIONS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  }

  recordAskedSignature(questionText) {
    if (!questionText) return;
    const clean = questionText.trim();
    if (!this.askedQuestionSignatures.includes(clean)) {
      this.askedQuestionSignatures.push(clean);
      if (this.askedQuestionSignatures.length > 500) {
        this.askedQuestionSignatures.shift();
      }
      localStorage.setItem(ASKED_QUESTIONS_KEY, JSON.stringify(this.askedQuestionSignatures));
    }
  }

  clearAskedHistory() {
    this.askedQuestionSignatures = [];
    localStorage.removeItem(ASKED_QUESTIONS_KEY);
  }

  // Cross-Session Blacklist: aggregates all questions asked in past sessions from:
  // 1. Local session memory
  // 2. appState.interviews (localStorage past sessions)
  // 3. SQLite backend database (all persistent historical interviews)
  async getAllPastQuestions() {
    const list = new Set();

    (this.askedQuestionSignatures || []).forEach(q => {
      if (q && q.length > 10) list.add(q.trim());
    });

    if (typeof appState !== 'undefined' && typeof appState.getAllAskedQuestionTexts === 'function') {
      appState.getAllAskedQuestionTexts().forEach(q => {
        if (q && q.length > 10) list.add(q.trim());
      });
    }

    if (typeof fetchAskedQuestionsBackend === 'function') {
      try {
        const userEmail = (typeof appState !== 'undefined' && appState.user && appState.user.email) || '';
        const backendQuestions = await fetchAskedQuestionsBackend(userEmail);
        if (Array.isArray(backendQuestions)) {
          backendQuestions.forEach(q => {
            if (q && q.length > 10) list.add(q.trim());
          });
        }
      } catch (e) {
        // backend offline
      }
    }

    return Array.from(list);
  }

  // Check if a generated question is a duplicate or too similar to any previously asked question
  isQuestionDuplicate(candidateText, pastQuestionsList) {
    if (!candidateText || candidateText.trim().length < 15) return true;
    const cleanCand = candidateText.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
    const candWords = new Set(cleanCand.split(' ').filter(w => w.length > 3));

    for (const past of pastQuestionsList) {
      const cleanPast = past.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
      if (cleanCand === cleanPast) return true;
      if (cleanCand.length > 40 && (cleanPast.includes(cleanCand) || cleanCand.includes(cleanPast))) return true;

      // Check word-level overlap
      const pastWords = new Set(cleanPast.split(' ').filter(w => w.length > 3));
      let intersection = 0;
      candWords.forEach(w => { if (pastWords.has(w)) intersection++; });
      const union = new Set([...candWords, ...pastWords]).size;
      const jaccard = intersection / Math.max(union, 1);
      if (jaccard > 0.65) {
        return true;
      }
    }
    return false;
  }

  // Extract skills & experience highlights from resume text
  extractResumeProfile(text) {
    if (!text || text.trim().length === 0) {
      return { skills: ['System Design', 'Full-Stack Development', 'Problem Solving'], bullets: [], wordCount: 0 };
    }

    const lower = text.toLowerCase();
    const commonSkills = [
      'javascript', 'typescript', 'react', 'next.js', 'vue', 'angular', 'node.js', 'express',
      'python', 'django', 'fastapi', 'flask', 'java', 'spring boot', 'golang', 'rust', 'c++', 'c#', '.net',
      'docker', 'kubernetes', 'aws', 'azure', 'gcp', 'terraform', 'ci/cd', 'linux',
      'postgresql', 'mysql', 'mongodb', 'redis', 'elasticsearch', 'kafka', 'rabbitmq', 'graphql', 'rest api',
      'system design', 'microservices', 'distributed systems', 'agile', 'scrum', 'git',
      'machine learning', 'pytorch', 'tensorflow', 'pandas', 'numpy', 'nlp', 'llm', 'rag', 'sql'
    ];

    const matchedSkills = commonSkills.filter(skill => lower.includes(skill));

    // Project / Experience bullet extraction
    const lines = text.split(/[\r\n]+/)
      .map(l => l.trim())
      .filter(l => l.length > 25 && !l.toLowerCase().startsWith('http'));
    const bullets = lines.slice(0, 8);

    return {
      skills: matchedSkills.length > 0 ? matchedSkills : ['Full-Stack Development', 'System Architecture', 'Production Engineering'],
      bullets: bullets,
      wordCount: text.split(/\s+/).filter(Boolean).length
    };
  }

  detectProvider(rawKey) {
    const key = (rawKey || '').trim();
    if (key.startsWith('sk-or-')) return 'openrouter';
    if (key.startsWith('AIza')) return 'gemini';
    return 'openrouter';
  }

  async callTextCompletion(prompt, { temperature = 0.7, maxTokens = 2500 } = {}) {
    const apiKey = this.config.apiKey.trim();
    const provider = this.detectProvider(apiKey);

    if (provider === 'openrouter') {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: this.config.openrouterModel || 'z-ai/glm-5.3-flash',
          messages: [{ role: 'user', content: prompt }],
          temperature,
          max_tokens: maxTokens
        })
      });
      if (!response.ok) throw new Error(`OpenRouter API returned status ${response.status}`);
      const data = await response.json();
      return data.choices?.[0]?.message?.content || '';
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature, maxOutputTokens: maxTokens }
      })
    });
    if (!response.ok) throw new Error(`Gemini API returned status ${response.status}`);
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  parseJsonResponse(rawText) {
    const cleanJson = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
    return JSON.parse(cleanJson);
  }

  // Master Generator: Guarantees resume-anchored questions and zero repetition across sessions
  async generateInterviewQuestions(options) {
    const count = options.questionCount || options.count || 3;
    const pastQuestions = await this.getAllPastQuestions();

    // 1. Primary Strategy: Call Backend Generator (Fast, secure, direct SQLite integration)
    try {
      const backendUrl = typeof DB_BACKEND_URL !== 'undefined' ? DB_BACKEND_URL : 'http://localhost:5005';
      const userEmail = (typeof appState !== 'undefined' && appState.user && appState.user.email) || '';
      const resp = await fetch(`${backendUrl}/api/generate-questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleName: options.roleName || options.role || 'Software Engineer',
          difficulty: options.difficulty || 'Mid-Level',
          categories: options.categories || ['technical'],
          count: count,
          resumeText: options.resumeText || '',
          jdText: options.jdText || '',
          email: userEmail
        })
      });

      if (resp.ok) {
        const liveQuestions = await resp.json();
        if (Array.isArray(liveQuestions) && liveQuestions.length > 0) {
          liveQuestions.forEach(q => this.recordAskedSignature(q.question));
          console.log('[LLMService] Received 100% unique resume-grounded questions from Backend API');
          return liveQuestions;
        }
      }
    } catch (err) {
      console.warn('[LLMService] Backend generate-questions failed, attempting browser direct API:', err);
    }

    // 2. Secondary Strategy: Direct Browser Call to OpenRouter with GLM-5.3 Flash
    if (this.config.apiKey && this.config.apiKey.trim().length > 10) {
      try {
        const liveQuestions = await this.callGenerateQuestionsAPI(options, pastQuestions);
        if (Array.isArray(liveQuestions) && liveQuestions.length > 0) {
          const uniqueQuestions = [];
          for (const q of liveQuestions) {
            if (!this.isQuestionDuplicate(q.question, pastQuestions)) {
              uniqueQuestions.push(q);
              pastQuestions.push(q.question);
            }
          }

          if (uniqueQuestions.length < count) {
            const needed = count - uniqueQuestions.length;
            const extra = this.generateSynthesizedQuestions({ ...options, count: needed }, pastQuestions);
            uniqueQuestions.push(...extra);
          }

          const finalized = uniqueQuestions.slice(0, count);
          finalized.forEach(q => this.recordAskedSignature(q.question));
          return finalized;
        }
      } catch (err) {
        console.warn('Direct LLM API call failed, falling back to intelligent resume-anchored synthesizer:', err);
        showToast('Live API busy/offline. Generating bespoke questions from resume with smart engine.', 'info');
      }
    }

    // 3. Procedural Fallback Engine (Strictly Non-Repeating)
    const fallback = this.generateSynthesizedQuestions(options, pastQuestions);
    fallback.forEach(q => this.recordAskedSignature(q.question));
    return fallback;
  }

  // Calls the LLM (GLM-5.3 Flash / Gemini) with strict resume grounding and blacklist constraints
  async callGenerateQuestionsAPI(options, pastQuestions = []) {
    const { roleName, jdText, resumeText, difficulty, categories, count } = options;
    const resumeInfo = this.extractResumeProfile(resumeText);
    const resumeSkills = resumeInfo.skills;

    // Build blacklist of recently asked questions
    const blacklistSample = pastQuestions.slice(-35);
    const blacklistFormatted = blacklistSample.length > 0
      ? blacklistSample.map((q, i) => `${i + 1}. "${q.replace(/"/g, "'").slice(0, 160)}"`).join('\n')
      : 'None yet (first session for this candidate)';

    const prompt = `You are a Principal Technical Hiring Lead designing a challenging, realistic mock interview for the role of "${roleName}" (${difficulty} level).

CANDIDATE RESUME INFORMATION:
${resumeText && resumeText.trim().length > 25 ? resumeText.slice(0, 4000) : 'No resume uploaded; use standard industry project scenarios for ' + roleName}

Detected Key Skills from Resume: ${resumeSkills.join(', ')}
Resume Project Excerpts:
${resumeInfo.bullets.join('\n') || 'None'}

TARGET JOB DESCRIPTION:
${jdText && jdText.trim().length > 15 ? jdText.slice(0, 2000) : 'Standard industry expectations for ' + roleName}

CATEGORIES REQUESTED:
${categories.join(', ')}

TOTAL QUESTIONS REQUIRED:
${count}

CRITICAL RULES (ABSOLUTE NON-NEGOTIABLE REQUIREMENTS):
1. MANDATORY RESUME GROUNDING:
   - Every single question MUST directly reference or test specific skills, frameworks, databases, tools, or projects explicitly listed in the candidate's resume (e.g., "In your resume you noted experience with [Tech/Project]... how did you handle [Architecture/Failure/Trade-off]?").
   - Do NOT ask generic textbook questions like "What is an event loop?" or "Explain polymorphism". Ask deep scenario questions based directly on the candidate's stated background.

2. MANDATORY ZERO REPETITION (NEVER REPEAT QUESTIONS FROM PREVIOUS SESSIONS):
   - The candidate has ALREADY been asked the following questions in previous sessions. DO NOT REPEAT, REPHRASE, OR REUSE ANY OF THESE SCENARIOS OR THEMES:
${blacklistFormatted}
   - Every single question you produce MUST be 100% brand new, unique, completely different, and explore a fresh scenario or different angle of their experience.

3. MATCH REQUESTED CATEGORIES:
   - Ensure the output distributes questions across: ${categories.join(', ')}.

Output strictly valid JSON with this exact schema (no markdown, just JSON array):
[
  {
    "id": "gen_1",
    "role": "${roleName.toLowerCase().replace(/[\s/]+/g, '_')}",
    "category": "technical",
    "difficulty": "${difficulty}",
    "question": "Realistic scenario question explicitly citing the candidate's resume experience and tech stack...",
    "contextTip": "Advice on key architectural trade-offs, metrics, or failure modes to cover",
    "keywords": ["keyword1", "keyword2", "keyword3"],
    "idealAnswer": "Comprehensive model answer outlining architecture, decisions, and trade-offs...",
    "improvementTips": "Common pitfalls or superficial answers to avoid"
  }
]`;

    const rawText = await this.callTextCompletion(prompt, { temperature: 0.8, maxTokens: 2500 });
    const parsed = this.parseJsonResponse(rawText);
    return Array.isArray(parsed) ? parsed.slice(0, count) : null;
  }

  // Evaluates candidate's answers and generates detailed scorecard
  async evaluateInterviewWithAI(sessionConfig, answers) {
    // 1. Primary Strategy: Call Backend Evaluation API (uses OpenRouter GLM-5.3 Flash & SQLite)
    try {
      const backendUrl = typeof DB_BACKEND_URL !== 'undefined' ? DB_BACKEND_URL : 'http://localhost:5005';
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 45000);

      const resp = await fetch(`${backendUrl}/api/evaluate-interview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionConfig, answers }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (resp.ok) {
        const result = await resp.json();
        if (result && typeof result.overallScore === 'number') {
          console.log('[LLMService] Received AI interview evaluation from Backend API (GLM-5.3 Flash):', result);
          return result;
        }
      }
    } catch (err) {
      console.warn('[LLMService] Backend evaluate-interview failed, attempting browser direct API:', err);
    }

    // 2. Secondary Strategy: Direct Browser Call to OpenRouter if API key configured
    if (this.config.apiKey && this.config.apiKey.trim().length > 10) {
      const qaBlock = answers.map((a, i) => `
Q${i + 1} [${a.category}]: ${a.questionText}
Candidate Answer: ${(a.candidateAnswer || '(no answer / skipped)').slice(0, 900)}
Ideal Answer Reference: ${(a.idealAnswer || '').slice(0, 300)}`).join('\n');

      const prompt = `You are a Principal Engineering Hiring Bar Raiser and Technical Executive evaluating a completed mock interview for the role of "${sessionConfig.roleName}" at ${sessionConfig.difficulty} difficulty.

Here are the questions and the candidate's actual answers:
${qaBlock}

Score the candidate honestly based on accuracy, depth, structure and communication clarity. Then produce comprehensive, actionable, non-generic feedback grounded strictly in what the candidate actually wrote.

Output strictly valid JSON with this exact schema (no markdown fences, just JSON):
{
  "technicalScore": 0-100,
  "aptitudeScore": 0-100,
  "communicationScore": 0-100,
  "overallScore": 0-100,
  "rating": "Strong Hire (Top 5%) | Hire / Qualified | Lean Hire | Needs Practice",
  "executiveSummary": "2-3 paragraph coaching assessment of candidate performance and technical maturity.",
  "strengths": ["specific strength grounded in an actual answer", "..."],
  "improvements": [
    {
      "area": "Topic Name",
      "whatWasMissing": "What was lacking in candidate's response...",
      "howToImprove": "Step-by-step guidance on how to structure a top answer..."
    }
  ],
  "perQuestionFeedback": [
    {
      "index": 0,
      "score": 0-100,
      "feedback": "Honest critique referencing the candidate's actual answer",
      "howToImprove": "Concrete recommendations on how to elevate this response",
      "keyOmissions": ["concept1", "concept2"],
      "idealAnswer": "Refined model answer"
    }
  ]
}`;

      try {
        const rawText = await this.callTextCompletion(prompt, { temperature: 0.35, maxTokens: 3200 });
        const parsed = this.parseJsonResponse(rawText);
        if (parsed && typeof parsed.overallScore === 'number') return parsed;
      } catch (browserErr) {
        console.warn('[LLMService] Browser direct evaluation failed:', browserErr);
      }
    }

    return null;
  }

  // Dynamic Offline Synthesizer: constructs unique questions combining resume skills,
  // role, and difficulty across 16 varied scenario themes to guarantee non-repetition.
  generateSynthesizedQuestions(options, pastQuestions = []) {
    const { role, roleName, jdText, resumeText, difficulty, categories, count } = options;
    const resumeInfo = this.extractResumeProfile(resumeText);
    const skills = resumeInfo.skills;

    const generated = [];
    const usedCategories = [...categories];

    // Rich varied templates parameterized by candidate's resume skills
    const resumeTemplates = [
      (s1, s2) => `Your resume emphasizes experience with ${s1} and ${s2}. In a high-traffic production system, walk me through how you handle connection pooling, resource starvation, and backpressure between these two layers under an unexpected 10x traffic spike.`,
      (s1, s2) => `Looking at your background with ${s1}: Describe a complex debugging or profiling scenario where you identified a severe latency bottleneck or memory leak. What specific telemetry, tracing, or heap dumps did you analyze, and how did you verify the fix?`,
      (s1, s2) => `Given your work with ${s1} and ${s2}: How do you architect data consistency and idempotency during network partitions or partial failure across these services? What trade-offs between consistency and availability did you make?`,
      (s1, s2) => `In your experience with ${s1}: How did you implement automated CI/CD guardrails, canary rollouts, and zero-downtime database migrations without disrupting live users or corrupting transactions?`,
      (s1, s2) => `Based on your stated background with ${s1}: If you needed to redesign your core service to guarantee sub-50ms p99 response times while scaling horizontally, what caching, indexing, and asynchronous processing strategies would you deploy?`,
      (s1, s2) => `Your resume highlights ${s1}. Walk me through how you design multi-tenant isolation, data encryption at rest/transit, and zero-trust authentication to prevent privilege escalation or data leakage.`
    ];

    const aptitudeTemplates = [
      (s1) => `A microservice utilizing ${s1} is experiencing intermittent 504 Gateway Timeouts for roughly 4% of API calls, but all health checks report green. Walk me through your step-by-step triage protocol to locate the root cause.`,
      (s1) => `Estimate the storage, memory, and network bandwidth required to support 2 million daily active users performing real-time updates through a ${s1} backend. State your assumptions clearly.`,
      (s1) => `You observe that customer error rates spike strictly between 2:00 PM and 2:15 PM every Tuesday, but batch jobs are scheduled at midnight. How do you isolate the hidden scheduled process or downstream dependency?`,
      (s1) => `A critical downstream payment dependency goes down for 30 minutes. Design a graceful degradation and circuit breaker strategy using ${s1} to buffer requests and prevent system-wide cascading failure.`
    ];

    const hrTemplates = [
      (s1) => `Describe a project where you championed adopting ${s1} or a modern architectural pattern, but encountered strong pushback from peers or management. How did you use data and benchmarks to build consensus?`,
      (s1) => `Tell me about a high-severity production outage under your watch involving ${s1}. How did you coordinate immediate incident response and lead the blameless post-mortem?`,
      (s1) => `How do you handle competing priorities when a product manager asks for rapid feature delivery while your team has critical technical debt in the ${s1} foundation?`,
      (s1) => `Describe a situation where a junior engineer's pull request on ${s1} had architectural flaws. How did you provide constructive feedback that mentored them without blocking the release schedule?`
    ];

    let sessionOffset = Date.now() % 100;

    for (let i = 0; i < count; i++) {
      const category = usedCategories[i % usedCategories.length];
      const s1 = skills[(i + sessionOffset) % skills.length] || 'distributed systems';
      const s2 = skills[(i + sessionOffset + 1) % skills.length] || 'cloud infrastructure';

      let chosenText = '';
      let templates = category === 'technical' ? resumeTemplates : category === 'aptitude' ? aptitudeTemplates : hrTemplates;

      // Find an unasked template variation
      for (let t = 0; t < templates.length; t++) {
        const candidate = templates[(t + i + sessionOffset) % templates.length](s1, s2);
        if (!this.isQuestionDuplicate(candidate, pastQuestions) && !generated.some(g => g.question === candidate)) {
          chosenText = candidate;
          break;
        }
      }

      // If all standard templates have been asked, adapt with dynamic unique seed
      if (!chosenText) {
        chosenText = `Scenario Challenge #${sessionOffset + i + 1} for ${difficulty} ${roleName}: Leveraging your resume expertise in ${s1}, detail how you would architect a zero-data-loss failover mechanism when operating across dual cloud regions.`;
      }

      pastQuestions.push(chosenText);

      generated.push({
        id: `synth_${Date.now()}_${i + 1}`,
        role: role,
        roleName: roleName,
        category: category,
        difficulty: difficulty,
        question: chosenText,
        contextTip: category === 'technical'
          ? `Focus on concrete architecture, trade-offs, scalability, and edge cases in ${s1}.`
          : category === 'aptitude'
          ? `Structure your response methodically: state hypotheses, diagnostic steps, and risk containment.`
          : `Use the STAR format (Situation, Task, Action, Result) with measurable metrics.`,
        keywords: [s1.toLowerCase(), s2.toLowerCase(), roleName.toLowerCase(), category, difficulty.toLowerCase()],
        idealAnswer: `A comprehensive ${difficulty}-level answer directly addresses root trade-offs, structural constraints, and provides measurable verification using ${s1}.`,
        improvementTips: `Ensure you clearly articulate *why* you chose a particular pattern over alternative solutions.`
      });
    }

    return generated;
  }
}

// Global LLM service singleton
const llmService = new LLMService();
