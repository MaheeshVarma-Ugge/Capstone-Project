/* ==========================================================================
   AI INTERVIEW PRO - QUESTION BANK & EVALUATION CRITERIA
   ========================================================================== */

const QUESTION_BANK = [
  // --- SOFTWARE ENGINEER / TECH ---
  {
    id: "se_tech_1",
    role: "software_engineer",
    category: "technical",
    question: "Explain the differences between SQL and NoSQL databases. How would you decide which one to use when architecting a high-throughput real-time telemetry service versus an e-commerce order ledger?",
    contextTip: "Focus on ACID vs BASE, horizontal vs vertical scalability, schema rigidity, and data consistency requirements.",
    keywords: ["acid", "base", "transactions", "scalability", "sharding", "consistency", "mongodb", "postgresql", "latency", "schema"],
    idealAnswer: "SQL databases adhere to ACID properties and use rigid relational schemas, making them ideal for transaction-critical data like e-commerce order ledgers where consistency and financial integrity cannot be compromised. In contrast, NoSQL databases (such as Cassandra or MongoDB) favor high horizontal write throughput, flexible schemas, and eventual consistency (BASE), making them superior for high-velocity real-time telemetry and time-series data.",
    improvementTips: "Make sure to contrast specific scalability models (sharding vs master-replica) and cite real data scenarios."
  },
  {
    id: "se_tech_2",
    role: "software_engineer",
    category: "technical",
    question: "How do you detect and mitigate memory leaks in a long-running Node.js or browser single-page web application?",
    contextTip: "Discuss heap snapshots, uncleaned event listeners, closures, global references, and profiling tools like Chrome DevTools.",
    keywords: ["heap snapshot", "event listeners", "closures", "garbage collection", "devtools", "profiling", "timers", "detached dom"],
    idealAnswer: "Memory leaks typically stem from detached DOM trees, uncleared setInterval/setTimeout timers, accidental global variables, and uncleaned event listeners. In the browser, you take heap snapshots in Chrome DevTools to inspect retained objects and memory deltas across user actions. In Node.js, you can monitor process.memoryUsage(), generate core dumps with heapdump, and enforce lifecycle cleanup patterns like abort controllers.",
    improvementTips: "Always name concrete profiling tools and explain garbage collection retainment trees."
  },
  {
    id: "se_tech_3",
    role: "software_engineer",
    category: "technical",
    question: "Describe how you would design a distributed rate limiter that handles 100,000 requests per second across multiple data centers.",
    contextTip: "Discuss Token Bucket or Leaky Bucket algorithms, Redis with Lua scripts, sliding window counters, and local memory caches.",
    keywords: ["token bucket", "sliding window", "redis", "lua scripts", "distributed", "concurrency", "race conditions", "latency"],
    idealAnswer: "I would use a Sliding Window Counter algorithm backed by Redis clusters. To prevent network roundtrips for all 100k req/sec, I'd implement a tiered hybrid strategy: local in-memory batching using an in-process token bucket combined with atomic Redis Lua scripts to decrement tokens across instances without race conditions.",
    improvementTips: "Mention fault-tolerance: what happens if the central Redis cache cluster experiences temporary network partition?"
  },

  // --- SOFTWARE ENGINEER / APTITUDE ---
  {
    id: "se_apt_1",
    role: "software_engineer",
    category: "aptitude",
    question: "You have 8 identical-looking balls. One is slightly heavier than the rest. Using a two-pan balance scale, how can you find the heavier ball in just 2 weighings?",
    contextTip: "Divide and conquer logic using ternary branching (weigh 3 vs 3, leave 2).",
    keywords: ["weighings", "divide", "balance", "ternary", "scale", "groups", "balls"],
    idealAnswer: "Divide the 8 balls into three groups: 3, 3, and 2. For Weighing 1: place 3 balls on each pan. If balanced, the heavy ball is among the remaining 2 balls; weigh them against each other in Weighing 2 to find it. If unbalanced, take the heavier group of 3: weigh any 1 ball against another in Weighing 2. If balanced, the 3rd ball is the culprit; if unbalanced, the heavier pan holds it.",
    improvementTips: "Explain the mathematical intuition: $3^2 = 9$, which can discern up to 9 states in 2 weighings."
  },
  {
    id: "se_apt_2",
    role: "software_engineer",
    category: "aptitude",
    question: "An API server's response latency suddenly spikes by 400% during off-peak hours without any code deployments. Walk me through your methodical troubleshooting approach.",
    contextTip: "Structure your diagnosis: Observability/Metrics, Infrastructure, Dependencies, Background cron jobs, Network.",
    keywords: ["metrics", "cpu", "memory", "apm", "database locks", "cron jobs", "third party", "logs", "network", "latency"],
    idealAnswer: "I follow a hypothesis-driven triaging process: 1) Verify APM telemetry to isolate whether the latency is in DB queries, external API calls, or CPU spikes. 2) Check for automated off-peak cron jobs such as database re-indexing or batch ETL jobs creating table locks. 3) Inspect infrastructure health (noisy neighbors, memory swapping, cloud provider incidents). 4) Check recent config changes and certificate renewals.",
    improvementTips: "Emphasize not changing production settings blindly; capture thread dumps and query logs first."
  },

  // --- SOFTWARE ENGINEER / HR & BEHAVIORAL ---
  {
    id: "se_hr_1",
    role: "software_engineer",
    category: "hr",
    question: "Tell me about a time when you strongly disagreed with a senior engineer or product manager on a technical architecture decision. How did you handle it?",
    contextTip: "Use the STAR framework (Situation, Task, Action, Result) focusing on objective data, mutual respect, and outcome.",
    keywords: ["star", "disagreement", "data", "compromise", "architecture", "trade-offs", "respect", "consensus", "outcome"],
    idealAnswer: "In my previous project, a senior engineer proposed rewriting our microservices in a trendy framework right before a major client deadline. Recognizing the delivery risk, I scheduled a technical review where I presented benchmarks and migration estimates. Instead of an adversarial dispute, I framed it around risk management and suggested creating a small proof-of-concept for the following quarter. This preserved team trust and ensured on-time delivery.",
    improvementTips: "Highlight that you committed fully to the team's final decision even if it wasn't your first choice."
  },
  {
    id: "se_hr_2",
    role: "software_engineer",
    category: "hr",
    question: "Describe a situation where a critical production bug occurred under your watch. What immediate and post-mortem actions did you take?",
    contextTip: "Show accountability, fast containment, blameless post-mortem, and automated guardrails.",
    keywords: ["incident", "containment", "rollback", "post-mortem", "root cause", "ownership", "monitoring", "action items"],
    idealAnswer: "During a release, an unhandled null exception blocked user checkouts. I immediately initiated incident response, rolled back the deployment within 6 minutes, and restored traffic. Once resolved, I led a blameless post-mortem to uncover why our CI pipeline didn't catch the missing validation. We implemented strict integration test coverage and automated rollback triggers on error rate spikes.",
    improvementTips: "Focus on systemic prevention rather than blaming human error."
  },

  // --- DATA SCIENTIST / AI ---
  {
    id: "ds_tech_1",
    role: "data_scientist",
    category: "technical",
    question: "How do you tackle severe class imbalance in a fraud detection dataset where fraudulent cases represent only 0.1% of transactions?",
    contextTip: "Address resampling (SMOTE, undersampling), evaluation metrics (PR-AUC vs ROC-AUC), focal loss, and ensemble techniques.",
    keywords: ["imbalance", "smote", "precision", "recall", "f1-score", "pr-auc", "focal loss", "resampling", "xgboost"],
    idealAnswer: "Accuracy is meaningless here. I would use PR-AUC (Precision-Recall Area Under Curve) and F1-score as evaluation metrics. On the data level, I would apply stratified sampling and SMOTE or Tomek Links. On the algorithmic level, I would tune class weights (scale_pos_weight in XGBoost) or use Focal Loss to down-weight easy negatives, and calibrate classification probability thresholds based on the business cost of false negatives.",
    improvementTips: "Connect the decision directly to financial risk: false negatives (missed fraud) cost more than false alarms."
  },
  {
    id: "ds_apt_1",
    role: "data_scientist",
    category: "aptitude",
    question: "You run an A/B test for a new recommendation algorithm. The overall conversion rate dropped by 2%, but inside every single geographic cohort, conversion increased by 4%. Explain this paradox.",
    contextTip: "Identify Simpson's Paradox and explain confounding demographic weight shifts.",
    keywords: ["simpson's paradox", "confounding variable", "weights", "cohort", "sample size", "distribution", "bias"],
    idealAnswer: "This is a textbook example of Simpson's Paradox. It occurs when a confounding variable shifts the composition between groups. For instance, the new variant may have inadvertently been assigned a disproportionately large traffic share from a low-converting region. Even though it performed better within that specific region and all others, the weighted overall average skewed downward.",
    improvementTips: "State how you would prevent this with stratified randomization in the experimentation engine."
  },
  {
    id: "ds_hr_1",
    role: "data_scientist",
    category: "hr",
    question: "How do you explain the predictions of a complex 'black box' machine learning model to non-technical executive stakeholders?",
    contextTip: "Discuss SHAP/LIME values, feature importance, translated business metrics, and actionable storytelling.",
    keywords: ["explainability", "shap", "feature importance", "business impact", "translation", "stakeholders", "trust"],
    idealAnswer: "I avoid mathematical jargon and focus on business levers. I utilize SHAP waterfall plots translated into plain English: 'Customer tenure contributed +15% to retention probability, while recent support tickets subtracted 8%'. By anchoring technical metrics to ROI, revenue, and customer outcomes, executives gain confidence in the algorithm's decisions.",
    improvementTips: "Emphasize empathy and aligning ML insights with business KPIs."
  },

  // --- PRODUCT MANAGER ---
  {
    id: "pm_tech_1",
    role: "product_manager",
    category: "technical",
    question: "How would you define the technical and product requirements for an AI search feature with sub-second latency constraints?",
    contextTip: "Discuss vector embeddings, caching, latency budgets, fallback mechanisms, and progressive streaming.",
    keywords: ["latency", "embeddings", "vector search", "caching", "streaming", "sla", "p95", "requirements"],
    idealAnswer: "I would establish clear P95 and P99 latency SLAs (<400ms). The technical architecture must incorporate client-side streaming, an approximate nearest neighbor (ANN) vector database, and semantic caching for frequent queries. Product requirements would specify graceful fallbacks to lexical keyword search if vector retrieval times out.",
    improvementTips: "Specify quantitative guardrails like response timeouts and partial rendering rules."
  },
  {
    id: "pm_apt_1",
    role: "product_manager",
    category: "aptitude",
    question: "Estimate the annual market size (in USD) for public electric vehicle fast-chargers in the United States.",
    contextTip: "Use structured Fermi estimation: population -> EV market share -> charger ratio -> hardware + electricity revenue.",
    keywords: ["estimation", "market size", "fermi", "assumptions", "vehicles", "revenue", "calculation", "tam"],
    idealAnswer: "Assuming ~330M US population with ~280M registered passenger vehicles. If EVs reach 4% (~11M cars), and each fast charger serves ~50 EVs per month, we need roughly 220,000 public chargers. With hardware and installation at $40,000 amortized over 5 years ($8k/yr) plus annual recurring charging revenue of $15k per stall, the market size is approximately $5 Billion annually.",
    improvementTips: "Be explicit about your assumptions and sanity-check your order of magnitude."
  },
  {
    id: "pm_hr_1",
    role: "product_manager",
    category: "hr",
    question: "How do you prioritize your product roadmap when engineering wants technical debt reduction, sales demands custom enterprise features, and the CEO wants a new AI pivot?",
    contextTip: "Show framework-based thinking (RICE, Cost of Delay) and transparent stakeholder communication.",
    keywords: ["prioritization", "rice framework", "tech debt", "alignment", "trade-offs", "strategy", "metrics"],
    idealAnswer: "I align all requests against the company's annual strategic North Star metric using a modified RICE framework. I negotiate a dedicated 20% engineering capacity allocation for technical debt each sprint to protect velocity, evaluate sales requests by ARR pipeline impact, and test the CEO's vision via quick user discovery prototypes before full development.",
    improvementTips: "Highlight saying 'not now' with clear data rather than a blunt 'no'."
  },

  // --- HR SPECIALIST / TALENT ---
  {
    id: "hr_tech_1",
    role: "hr_specialist",
    category: "technical",
    question: "How would you design a structured, bias-free interview rubrics system across technical and non-technical hiring pipelines?",
    contextTip: "Discuss standardized behavioral rubrics, blind resume screening, diverse interview loops, and objective calibration meetings.",
    keywords: ["structured interview", "rubrics", "bias", "calibration", "competencies", "blind screening", "standardization"],
    idealAnswer: "I create competency-based scoring matrices (1-5 scales) anchored in observable behaviors rather than gut feelings. Resumes are blinded of demographic details during first review. Every interviewer is assigned a distinct competency to evaluate, and cross-functional hiring committees review anonymized scorecards together to eliminate individual halo or affinity bias.",
    improvementTips: "Mention measuring hiring conversion rates and retention to iterate on rubric validity."
  },
  {
    id: "hr_apt_1",
    role: "hr_specialist",
    category: "aptitude",
    question: "Employee turnover in our customer support department jumped from 12% to 38% in two quarters. How do you analyze the root cause?",
    contextTip: "Discuss exit interviews, eNPS sentiment, manager 1:1 audits, workload metrics, and salary benchmark comparisons.",
    keywords: ["turnover", "retention", "exit interviews", "enps", "manager feedback", "compensation", "burnout"],
    idealAnswer: "I would triangulate quantitative and qualitative data: 1) Analyze exit interview records for recurring themes. 2) Review eNPS pulse survey trends across different team managers to check for localized leadership issues. 3) Compare compensation against current industry benchmarks. 4) Inspect ticket volume per agent to measure burnout or unrealistic SLA pressures.",
    improvementTips: "Separate voluntary from involuntary attrition in your initial diagnostic cut."
  },
  {
    id: "hr_hr_1",
    role: "hr_specialist",
    category: "hr",
    question: "How do you handle a sensitive workplace harassment complaint involving a top-performing executive?",
    contextTip: "Show strict confidentiality, impartial investigation, non-retaliation, adherence to labor law, and executive accountability.",
    keywords: ["investigation", "confidentiality", "compliance", "impartial", "safety", "accountability", "documentation"],
    idealAnswer: "Performance does not grant immunity. I first ensure the reporting employee feels safe and protected from retaliation. I document all statements, gather physical evidence (emails, chat logs), and conduct impartial interviews with witnesses. If substantiated, I partner with legal counsel to deliver appropriate corrective action or termination regardless of executive status.",
    improvementTips: "Emphasize company culture integrity over short-term revenue retention."
  }
];

// Fallback generator for custom roles / combinations (Guarantees zero repetition)
function getQuestionsForSession(role, categories, count = 3) {
  // Collect all questions asked in previous sessions
  const pastList = (typeof appState !== 'undefined' && typeof appState.getAllAskedQuestionTexts === 'function')
    ? appState.getAllAskedQuestionTexts()
    : [];
  const askedSignatures = (typeof llmService !== 'undefined' && llmService.askedQuestionSignatures)
    ? llmService.askedQuestionSignatures
    : [];
  const allBlacklist = new Set([...pastList, ...askedSignatures].map(q => q.toLowerCase().trim()));

  // Normalize role
  let matchedQuestions = QUESTION_BANK.filter(q => {
    const roleMatches = q.role === role || role === 'all';
    const categoryMatches = categories.length === 0 || categories.includes(q.category);
    const notAsked = !allBlacklist.has(q.question.toLowerCase().trim());
    return roleMatches && categoryMatches && notAsked;
  });

  // If not enough unasked questions in static bank, delegate to dynamic generator
  if (matchedQuestions.length < count) {
    if (typeof llmService !== 'undefined' && typeof llmService.generateSynthesizedQuestions === 'function') {
      const needed = count - matchedQuestions.length;
      const dynamicExtra = llmService.generateSynthesizedQuestions({
        role,
        roleName: role.replace(/_/g, ' '),
        difficulty: 'Mid-Level',
        categories,
        count: needed,
        resumeText: (typeof currentResumeText !== 'undefined' ? currentResumeText : '')
      }, Array.from(allBlacklist));
      matchedQuestions = [...matchedQuestions, ...dynamicExtra];
    }
  }

  // Shuffle and slice
  const shuffled = matchedQuestions.sort(() => 0.5 - Math.random());
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
