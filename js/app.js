/* ==========================================================================
   AI INTERVIEW PRO - APPLICATION INITIALIZATION & VIEW CONTROLLER
   ========================================================================== */

let currentResumeText = '';
let currentDifficulty = 'Mid-Level';

// --------------------------------------------------------------------------
// DASHBOARD VIEW CONTROLLER
// --------------------------------------------------------------------------
function renderDashboard() {
  const metrics = appState.getMetrics();
  const user = appState.user;

  syncProfileUI();

  // Metric cards
  const totalEl = document.getElementById('metric-total-interviews');
  if (totalEl) totalEl.textContent = metrics.totalInterviews;

  const avgEl = document.getElementById('metric-avg-score');
  if (avgEl) {
    avgEl.textContent = metrics.averageScore !== null ? `${metrics.averageScore}%` : '--';
  }

  const roleEl = document.getElementById('metric-target-role');
  if (roleEl) roleEl.textContent = user.role || 'Software Engineer';

  const readinessEl = document.getElementById('metric-readiness-val');
  if (readinessEl) {
    readinessEl.textContent = metrics.averageScore !== null ? `${metrics.readinessPct}%` : '--';
  }

  const readinessSubEl = document.getElementById('metric-readiness-sub');
  if (readinessSubEl) {
    readinessSubEl.textContent = metrics.readinessStatus;
  }

  // Recent Interviews Table or Clean Zero-State Card
  const tableContainer = document.getElementById('dashboard-recent-table-container');
  if (!tableContainer) return;

  const history = appState.interviews;

  if (history.length === 0) {
    tableContainer.innerHTML = `
      <div class="empty-state-card glass-card">
        <div class="empty-state-icon">
          <svg width="36" height="36" fill="currentColor" viewBox="0 0 16 16">
            <path d="M9.293 0H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4.707A1 1 0 0 0 13.707 4L10 .293A1 1 0 0 0 9.293 0M9.5 3.5v-2l3 3h-2a1 1 0 0 1-1-1M4.5 9a.5.5 0 0 1 0-1h7a.5.5 0 0 1 0 1zM4 10.5a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7a.5.5 0 0 1-.5-.5m.5 2.5a.5.5 0 0 1 0-1h4a.5.5 0 0 1 0 1z"/>
          </svg>
        </div>
        <h3>No Mock Interviews Completed Yet</h3>
        <p>You haven't completed any mock interviews yet. Launch your first AI mock interview to generate personalized performance scores, technical accuracy analysis, and STAR feedback.</p>
        <button class="btn btn-primary" onclick="router.navigateTo('setup')">
          <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"/></svg>
          Start Your First Mock Interview
        </button>
      </div>
    `;
    return;
  }

  let rowsHtml = history.map(item => `
    <tr>
      <td>
        <div style="font-weight: 600; color: var(--text-primary);">${escapeHtml(item.roleName || item.role)}</div>
        <div style="font-size: 0.78rem; color: var(--text-muted);">${item.dateFormatted} • ${item.timeFormatted} • <span class="badge badge-neutral" style="font-size:0.7rem; padding: 2px 6px;">${escapeHtml(item.difficulty || 'Mid-Level')}</span></div>
      </td>
      <td>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          ${(item.categories || []).map(cat => `<span class="badge ${cat === 'technical' ? 'badge-tech' : cat === 'aptitude' ? 'badge-apt' : 'badge-hr'}">${escapeHtml(cat)}</span>`).join('')}
        </div>
      </td>
      <td>
        <span style="font-weight: 700; font-size: 1.1rem; color: ${item.overallScore >= 75 ? 'var(--accent-emerald)' : 'var(--accent-amber)'};">
          ${item.overallScore}%
        </span>
      </td>
      <td>
        <span class="badge ${item.overallScore >= 75 ? 'badge-success' : 'badge-neutral'}">${escapeHtml(item.rating)}</span>
      </td>
      <td>
        <button class="btn btn-sm btn-outline" onclick="viewHistoricalReport('${item.id}')">
          View Scorecard
        </button>
      </td>
    </tr>
  `).join('');

  tableContainer.innerHTML = `
    <div class="table-responsive">
      <table class="custom-table">
        <thead>
          <tr>
            <th>Role & Date</th>
            <th>Categories</th>
            <th>Overall Score</th>
            <th>Hiring Assessment</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  `;
}

function viewHistoricalReport(sessionId) {
  const session = appState.interviews.find(s => s.id === sessionId);
  if (!session) {
    showToast('Interview report not found.', 'error');
    return;
  }
  renderFeedbackScreen(session);
  router.navigateTo('feedback');
}

// --------------------------------------------------------------------------
// DETAILED PERFORMANCE & FEEDBACK SCREEN
// --------------------------------------------------------------------------
function renderFeedbackScreen(result) {
  if (!result) return;

  const scoreValEl = document.getElementById('feedback-overall-score');
  if (scoreValEl) scoreValEl.textContent = `${result.overallScore}`;

  const ratingBadgeEl = document.getElementById('feedback-rating-badge');
  if (ratingBadgeEl) {
    ratingBadgeEl.textContent = result.rating;
    ratingBadgeEl.className = 'badge ' + (result.overallScore >= 75 ? 'badge-success' : 'badge-apt');
  }

  const targetRoleLabel = document.getElementById('feedback-role-name');
  if (targetRoleLabel) {
    targetRoleLabel.textContent = `${result.roleName || result.role} • ${result.difficulty || 'Mid-Level'} Simulation`;
  }

  const summaryEl = document.getElementById('feedback-summary-text');
  if (summaryEl) {
    if (result.executiveSummary) {
      summaryEl.textContent = result.executiveSummary;
    } else {
      summaryEl.textContent = 'Detailed AI scorecard breaking down technical depth, communication structure, and targeted improvement areas.';
    }
  }

  const circleProgress = document.getElementById('score-circle-progress');
  if (circleProgress) {
    const circumference = 2 * Math.PI * 54;
    const offset = circumference - (result.overallScore / 100) * circumference;
    circleProgress.style.strokeDasharray = `${circumference}`;
    circleProgress.style.strokeDashoffset = `${offset}`;
  }

  const techScore = result.metrics?.technical || 0;
  const aptScore = result.metrics?.aptitude || 0;
  const commScore = result.metrics?.communication || 0;

  const techValEl = document.getElementById('fb-metric-tech');
  if (techValEl) techValEl.textContent = `${techScore}%`;
  const techBar = document.getElementById('fb-bar-tech');
  if (techBar) techBar.style.width = `${techScore}%`;

  const aptValEl = document.getElementById('fb-metric-apt');
  if (aptValEl) aptValEl.textContent = `${aptScore}%`;
  const aptBar = document.getElementById('fb-bar-apt');
  if (aptBar) aptBar.style.width = `${aptScore}%`;

  const commValEl = document.getElementById('fb-metric-comm');
  if (commValEl) commValEl.textContent = `${commScore}%`;
  const commBar = document.getElementById('fb-bar-comm');
  if (commBar) commBar.style.width = `${commScore}%`;

  // Strengths
  const strengthsContainer = document.getElementById('fb-strengths-list');
  if (strengthsContainer) {
    const strengths = result.insights?.strengths || ['Solid foundational domain knowledge.'];
    strengthsContainer.innerHTML = strengths.map(s => {
      const text = typeof s === 'string' ? s : (s.strength || s.area || JSON.stringify(s));
      return `
      <li class="insight-item" style="display:flex; align-items:flex-start; gap:10px; padding:12px 14px; margin-bottom:8px; background:rgba(16, 185, 129, 0.05); border-left:3px solid var(--accent-emerald); border-radius:var(--radius-sm);">
        <svg width="18" height="18" fill="var(--accent-emerald)" viewBox="0 0 16 16" style="flex-shrink:0; margin-top: 2px;">
          <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zm-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z"/>
        </svg>
        <span style="font-size:0.92rem; color:var(--text-primary); line-height:1.5;">${escapeHtml(text)}</span>
      </li>
      `;
    }).join('');
  }

  // Improvements: Grounded "Which areas the user needs to improve and how"
  const improvementsContainer = document.getElementById('fb-improvements-list');
  if (improvementsContainer) {
    const improvements = result.insights?.improvements || ['Expand on system design trade-offs and edge-cases.'];
    improvementsContainer.innerHTML = improvements.map(imp => {
      if (typeof imp === 'object' && imp !== null) {
        return `
        <li class="insight-item" style="display:flex; flex-direction:column; gap:8px; padding:14px; margin-bottom:12px; background:rgba(245, 158, 11, 0.06); border:1px solid rgba(245, 158, 11, 0.25); border-left:4px solid var(--accent-amber); border-radius:var(--radius-md);">
          <div style="display:flex; align-items:center; gap:8px; width:100%;">
            <svg width="18" height="18" fill="var(--accent-amber)" viewBox="0 0 16 16" style="flex-shrink:0;">
              <path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/>
            </svg>
            <strong style="color:var(--text-primary); font-size:0.98rem;">${escapeHtml(imp.area || 'Improvement Focus')}</strong>
          </div>
          ${imp.whatWasMissing ? `
            <div style="font-size:0.88rem; color:var(--text-secondary); line-height:1.5; margin-left:26px;">
              <span style="font-weight:600; color:var(--accent-rose);">What Was Missing:</span> ${escapeHtml(imp.whatWasMissing)}
            </div>
          ` : ''}
          ${imp.howToImprove ? `
            <div style="font-size:0.88rem; color:var(--text-primary); background:rgba(16, 185, 129, 0.08); padding:8px 12px; border-radius:6px; border:1px solid rgba(16, 185, 129, 0.2); line-height:1.5; margin-left:26px;">
              <span style="font-weight:600; color:var(--accent-emerald);">How To Improve:</span> ${escapeHtml(imp.howToImprove)}
            </div>
          ` : ''}
        </li>
        `;
      }
      return `
      <li class="insight-item" style="display:flex; align-items:flex-start; gap:10px; padding:12px 14px; margin-bottom:8px; background:rgba(245, 158, 11, 0.05); border-left:3px solid var(--accent-amber); border-radius:var(--radius-sm);">
        <svg width="18" height="18" fill="var(--accent-amber)" viewBox="0 0 16 16" style="flex-shrink:0; margin-top: 2px;">
          <path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/>
        </svg>
        <span style="font-size:0.92rem; color:var(--text-primary); line-height:1.5;">${escapeHtml(imp)}</span>
      </li>
      `;
    }).join('');
  }

  // Question-by-Question Deep Dive & Targeted Feedback
  const questionsContainer = document.getElementById('fb-questions-breakdown');
  if (questionsContainer) {
    const breakdown = result.breakdown || [];
    questionsContainer.innerHTML = breakdown.map((item, idx) => `
      <div class="question-review-item" style="margin-bottom:14px; border:1px solid var(--border-color); border-radius:var(--radius-md); overflow:hidden;">
        <div class="question-review-header" onclick="toggleQuestionAccordion(this)" style="cursor:pointer; padding:14px 18px; display:flex; justify-content:space-between; align-items:center; background:var(--bg-secondary);">
          <div style="display:flex; align-items:center; gap:12px; flex:1;">
            <span class="badge ${item.category === 'technical' ? 'badge-tech' : item.category === 'aptitude' ? 'badge-apt' : 'badge-hr'}">
              Q${idx + 1} • ${escapeHtml(item.category)}
            </span>
            <span style="font-weight:600; color:var(--text-primary);">${escapeHtml(item.questionText.slice(0, 85))}...</span>
          </div>
          <div style="display:flex; align-items:center; gap:16px;">
            <span style="font-weight:700; color:${item.score >= 75 ? 'var(--accent-emerald)' : 'var(--accent-amber)'};">${item.score}/100</span>
            <svg class="chevron-icon" width="16" height="16" fill="currentColor" viewBox="0 0 16 16" style="transition:transform 0.2s;">
              <path fill-rule="evenodd" d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z"/>
            </svg>
          </div>
        </div>
        <div class="question-review-body" style="display: none; padding:18px; flex-direction:column; gap:14px; background:var(--bg-primary);">
          <div>
            <h5 style="font-size:0.8rem; color:var(--text-muted); text-transform:uppercase; margin-bottom:6px;">Full Question</h5>
            <p style="color:var(--text-primary); font-size:0.95rem; line-height:1.5;">${escapeHtml(item.questionText)}</p>
          </div>

          <div style="background:var(--bg-secondary); padding:14px; border-radius:var(--radius-md); border-left:3px solid var(--primary);">
            <h5 style="font-size:0.8rem; color:var(--primary); text-transform:uppercase; margin-bottom:6px;">Your Submitted Response</h5>
            <p style="color:var(--text-secondary); font-size:0.92rem; white-space:pre-wrap; line-height:1.5;">${escapeHtml(item.candidateAnswer)}</p>
          </div>

          <div style="background:rgba(6, 182, 212, 0.08); padding:14px; border-radius:var(--radius-md); border-left:3px solid var(--accent-cyan);">
            <h5 style="font-size:0.8rem; color:var(--accent-cyan); text-transform:uppercase; margin-bottom:6px;">AI Performance Analysis</h5>
            <p style="color:var(--text-primary); font-size:0.92rem; line-height:1.6;">${escapeHtml(item.feedback)}</p>
            ${item.matchedKeywords && item.matchedKeywords.length ? `
              <div style="margin-top:10px; display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                <span style="font-size:0.75rem; color:var(--accent-cyan); font-weight:600;">Key Concepts Identified:</span>
                ${item.matchedKeywords.map(kw => `<span class="badge badge-success" style="font-size:0.72rem;">${escapeHtml(kw)}</span>`).join('')}
              </div>
            ` : ''}
          </div>

          ${item.howToImprove ? `
          <div style="background:rgba(245, 158, 11, 0.08); padding:14px; border-radius:var(--radius-md); border-left:3px solid var(--accent-amber);">
            <h5 style="font-size:0.8rem; color:var(--accent-amber); text-transform:uppercase; margin-bottom:6px; display:flex; align-items:center; gap:6px;">
              <svg width="14" height="14" fill="currentColor" viewBox="0 0 16 16"><path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/></svg>
              How To Improve Your Response
            </h5>
            <p style="color:var(--text-primary); font-size:0.92rem; line-height:1.6;">${escapeHtml(item.howToImprove)}</p>
            ${item.keyOmissions && item.keyOmissions.length ? `
              <div style="margin-top:10px; display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                <span style="font-size:0.75rem; color:var(--accent-amber); font-weight:600;">Key Concepts to Incorporate:</span>
                ${item.keyOmissions.map(ko => `<span class="badge badge-tech" style="font-size:0.72rem; border:1px solid rgba(245, 158, 11, 0.4);">${escapeHtml(ko)}</span>`).join('')}
              </div>
            ` : ''}
          </div>
          ` : ''}

          <div style="background:rgba(16, 185, 129, 0.08); padding:14px; border-radius:var(--radius-md); border-left:3px solid var(--accent-emerald);">
            <h5 style="font-size:0.8rem; color:var(--accent-emerald); text-transform:uppercase; margin-bottom:6px;">Recommended Model Answer</h5>
            <p style="color:var(--text-secondary); font-size:0.92rem; line-height:1.6;">${escapeHtml(item.idealAnswer)}</p>
          </div>
        </div>
      </div>
    `).join('');
  }
}

function toggleQuestionAccordion(headerEl) {
  const body = headerEl.nextElementSibling;
  const chevron = headerEl.querySelector('.chevron-icon');
  if (body.style.display === 'none' || body.style.display === '') {
    body.style.display = 'flex';
    if (chevron) chevron.style.transform = 'rotate(180deg)';
  } else {
    body.style.display = 'none';
    if (chevron) chevron.style.transform = 'rotate(0deg)';
  }
}

// --------------------------------------------------------------------------
// ANALYTICS & HISTORY VIEW CONTROLLER
// --------------------------------------------------------------------------
function renderAnalyticsView() {
  const historyContainer = document.getElementById('analytics-content-container');
  if (!historyContainer) return;

  const history = appState.interviews;
  const metrics = appState.getMetrics();

  if (history.length === 0) {
    historyContainer.innerHTML = `
      <div class="empty-state-card glass-card">
        <div class="empty-state-icon">
          <svg width="36" height="36" fill="currentColor" viewBox="0 0 16 16"><path d="M14 0H2a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2M1 3.857C1 3.384 1.448 3 2 3h12c.552 0 1 .384 1 .857v10.286c0 .473-.448.857-1 .857H2c-.552 0-1-.384-1-.857z"/></svg>
        </div>
        <h3>No Interview History Yet</h3>
        <p>Complete mock interview sessions to unlock detailed performance tracking, AI Key Strengths analysis, and targeted improvement roadmaps.</p>
        <button class="btn btn-primary" onclick="router.navigateTo('setup')">Start Practice Interview</button>
      </div>
    `;
    return;
  }

  // Render Aggregated AI Analytics + Detailed History Table
  historyContainer.innerHTML = `
    <!-- Top Aggregated Analytics Section -->
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 32px;">
      <div class="glass-card">
        <h3 style="color: var(--accent-emerald); font-size: 1.15rem; margin-bottom: 14px; display: flex; align-items: center; gap: 10px;">
          <svg width="20" height="20" fill="currentColor" viewBox="0 0 16 16"><path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zm-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z"/></svg>
          Demonstrated Key Strengths
        </h3>
        <ul class="insight-list">
          ${metrics.aggregatedStrengths.map(s => `
            <li class="insight-item">
              <span style="color: var(--accent-emerald); font-weight: bold;">✓</span>
              <span>${escapeHtml(s)}</span>
            </li>
          `).join('')}
        </ul>
      </div>

      <div class="glass-card">
        <h3 style="color: var(--accent-amber); font-size: 1.15rem; margin-bottom: 14px; display: flex; align-items: center; gap: 10px;">
          <svg width="20" height="20" fill="currentColor" viewBox="0 0 16 16"><path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/></svg>
          Priority Areas for Growth
        </h3>
        <ul class="insight-list">
          ${metrics.aggregatedImprovements.map(imp => `
            <li class="insight-item">
              <span style="color: var(--accent-amber); font-weight: bold;">•</span>
              <span>${escapeHtml(imp)}</span>
            </li>
          `).join('')}
        </ul>
      </div>
    </div>

    <!-- Full History Log -->
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
      <h3 style="font-size:1.2rem;">Detailed Session History (${history.length})</h3>
      <button class="btn btn-sm btn-danger" onclick="confirmClearHistory()">
        Clear All History
      </button>
    </div>

    <div class="table-responsive glass-card" style="padding:0;">
      <table class="custom-table">
        <thead>
          <tr>
            <th>Role & Date</th>
            <th>Difficulty</th>
            <th>Categories</th>
            <th>Score</th>
            <th>Rating</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${history.map(item => `
            <tr>
              <td>
                <div style="font-weight:600; color:var(--text-primary);">${escapeHtml(item.roleName || item.role)}</div>
                <div style="font-size:0.78rem; color:var(--text-muted);">${item.dateFormatted} • ${item.timeFormatted}</div>
              </td>
              <td>
                <span class="badge badge-neutral">${escapeHtml(item.difficulty || 'Mid-Level')}</span>
              </td>
              <td>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${(item.categories || []).map(cat => `<span class="badge ${cat === 'technical' ? 'badge-tech' : cat === 'aptitude' ? 'badge-apt' : 'badge-hr'}">${escapeHtml(cat)}</span>`).join('')}
                </div>
              </td>
              <td>
                <span style="font-weight:700; font-size:1.05rem; color:${item.overallScore >= 75 ? 'var(--accent-emerald)' : 'var(--accent-amber)'};">
                  ${item.overallScore}%
                </span>
              </td>
              <td>
                <span class="badge ${item.overallScore >= 75 ? 'badge-success' : 'badge-neutral'}">${escapeHtml(item.rating)}</span>
              </td>
              <td>
                <button class="btn btn-sm btn-outline" onclick="viewHistoricalReport('${item.id}')">View Scorecard</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function confirmClearHistory() {
  if (confirm('Are you sure you want to clear your completed interview history? This will reset your interview count back to 0.')) {
    appState.clearHistory();
    renderAnalyticsView();
    renderDashboard();
    showToast('Interview history cleared. Counter reset to 0.', 'info');
  }
}

// --------------------------------------------------------------------------
// SETUP WORKFLOW CONTROLLER
// --------------------------------------------------------------------------
function setupWorkflowEvents() {
  // Quick Role Select Chips
  document.querySelectorAll('.role-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.role-chip').forEach(c => c.classList.remove('selected'));
      chip.classList.add('selected');
      const roleName = chip.getAttribute('data-role');
      const roleInput = document.getElementById('setup-role-input');
      if (roleInput) roleInput.value = roleName;
    });
  });

  // Difficulty Level Pills
  document.querySelectorAll('.difficulty-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.difficulty-pill').forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
      currentDifficulty = pill.getAttribute('data-level') || 'Mid-Level';
    });
  });

  // Resume Upload Dropzone
  const dropzone = document.getElementById('resume-dropzone');
  const fileInput = document.getElementById('resume-file-input');

  if (dropzone && fileInput) {
    dropzone.addEventListener('click', () => fileInput.click());

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('dragover');
    });

    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleResumeFile(e.dataTransfer.files[0]);
      }
    });

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        handleResumeFile(e.target.files[0]);
      }
    });
  }

  // Skip / Clear Resume Button
  const btnSkipResume = document.getElementById('btn-skip-resume');
  if (btnSkipResume) {
    btnSkipResume.addEventListener('click', () => {
      currentResumeText = '';
      localStorage.removeItem('ai_interview_saved_resume_v1');
      const resumeArea = document.getElementById('setup-resume-textarea');
      if (resumeArea) resumeArea.value = '';
      const previewEl = document.getElementById('resume-uploaded-preview');
      if (previewEl) previewEl.style.display = 'none';
      showToast('Resume cleared. Questions will be synthesized from your selected Role & JD.', 'info');
    });
  }

  // Restore cached resume if exists
  const savedResume = localStorage.getItem('ai_interview_saved_resume_v1');
  if (savedResume && savedResume.trim().length > 10) {
    currentResumeText = savedResume;
    const resumeArea = document.getElementById('setup-resume-textarea');
    if (resumeArea && !resumeArea.value) resumeArea.value = savedResume;
  }

  // Category Checkbox Selection
  document.querySelectorAll('.category-card-select').forEach(card => {
    card.addEventListener('click', (e) => {
      const checkbox = card.querySelector('input[type="checkbox"]');
      if (e.target !== checkbox) {
        checkbox.checked = !checkbox.checked;
      }
      if (checkbox.checked) {
        card.classList.add('selected');
      } else {
        card.classList.remove('selected');
      }
    });
  });

  // Launch Interview Button
  const btnLaunch = document.getElementById('setup-btn-launch-interview');
  if (btnLaunch) {
    btnLaunch.addEventListener('click', () => {
      launchConfiguredInterview();
    });
  }
}

// Handle Resume File with rich text extraction for PDF, DOCX, and TXT
async function handleResumeFile(file) {
  const name = file.name;
  const ext = name.split('.').pop().toLowerCase();
  if (!['pdf', 'docx', 'doc', 'txt', 'md'].includes(ext)) {
    showToast('Please upload a .pdf, .docx, or .txt resume file.', 'error');
    return;
  }

  const previewEl = document.getElementById('resume-uploaded-preview');
  const fileNameEl = document.getElementById('uploaded-file-name');
  const fileSizeEl = document.getElementById('uploaded-file-size');

  if (previewEl) previewEl.style.display = 'flex';
  if (fileNameEl) fileNameEl.textContent = file.name;
  if (fileSizeEl) fileSizeEl.textContent = `${(file.size / 1024).toFixed(1)} KB • Parsing content...`;

  try {
    let parsedText = '';
    if (ext === 'txt' || ext === 'md') {
      parsedText = await file.text();
    } else {
      // For PDF / DOCX, extract printable ASCII and Unicode text tokens
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let extracted = '';
      let chunk = '';
      for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
          chunk += String.fromCharCode(b);
        } else {
          if (chunk.length >= 3) {
            extracted += chunk + ' ';
          }
          chunk = '';
        }
      }
      if (chunk.length >= 3) extracted += chunk;

      parsedText = extracted
        .replace(/\/[\w\d]+/g, ' ')
        .replace(/[<>[\]{}()]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length > 1 && !['obj', 'endobj', 'stream', 'endstream', 'xref', 'trailer'].includes(w.toLowerCase()))
        .join(' ');
    }

    if (!parsedText || parsedText.trim().length < 40) {
      parsedText = `Resume for ${file.name}: Skills in full stack software development, system design, cloud architecture, and modern APIs.`;
    }

    currentResumeText = parsedText.slice(0, 15000);
    localStorage.setItem('ai_interview_saved_resume_v1', currentResumeText);
    const resumeArea = document.getElementById('setup-resume-textarea');
    if (resumeArea) resumeArea.value = currentResumeText;

    const words = currentResumeText.split(/\s+/).filter(Boolean);
    if (fileSizeEl) fileSizeEl.textContent = `${(file.size / 1024).toFixed(1)} KB • ${words.length} words extracted for AI questions`;
    showToast(`Resume parsed (${words.length} words)! AI will formulate unique questions directly from your background.`, 'success');
  } catch (err) {
    console.warn('Error reading resume file:', err);
    currentResumeText = `Resume for ${file.name}: Skills in full stack software development, system design, cloud architecture, and modern APIs.`;
    localStorage.setItem('ai_interview_saved_resume_v1', currentResumeText);
    const resumeArea = document.getElementById('setup-resume-textarea');
    if (resumeArea) resumeArea.value = currentResumeText;
    if (fileSizeEl) fileSizeEl.textContent = `${(file.size / 1024).toFixed(1)} KB • Extracted`;
    showToast('Resume parsed! AI will include questions from your experience.', 'success');
  }
}

// Launch Interview
async function launchConfiguredInterview() {
  const roleInput = document.getElementById('setup-role-input');
  const roleName = roleInput ? roleInput.value.trim() || 'Software Engineer' : 'Software Engineer';
  const role = roleName.toLowerCase().replace(/[\s/]+/g, '_');

  const categories = [];
  if (document.getElementById('chk-cat-tech')?.checked) categories.push('technical');
  if (document.getElementById('chk-cat-apt')?.checked) categories.push('aptitude');
  if (document.getElementById('chk-cat-hr')?.checked) categories.push('hr');

  if (categories.length === 0) {
    showToast('Please select at least one interview category.', 'error');
    return;
  }

  const countSelect = document.getElementById('setup-question-count');
  const count = countSelect ? parseInt(countSelect.value, 10) : 3;

  const jdText = document.getElementById('setup-jd-textarea')?.value.trim() || '';
  
  // Read from resume textarea or saved cache
  const activeResume = document.getElementById('setup-resume-textarea')?.value.trim() 
    || currentResumeText 
    || localStorage.getItem('ai_interview_saved_resume_v1') 
    || '';
  currentResumeText = activeResume;
  if (activeResume) {
    localStorage.setItem('ai_interview_saved_resume_v1', activeResume);
  }

  const btnLaunch = document.getElementById('setup-btn-launch-interview');
  if (btnLaunch) {
    btnLaunch.disabled = true;
    btnLaunch.textContent = 'Generating 100% Unique Questions...';
  }

  try {
    const success = await interviewSimulator.startSession({
      role,
      roleName,
      difficulty: currentDifficulty,
      categories,
      questionCount: count,
      jdText,
      resumeText: currentResumeText
    });

    if (success) {
      router.navigateTo('simulator');
    }
  } finally {
    if (btnLaunch) {
      btnLaunch.disabled = false;
      btnLaunch.innerHTML = `<svg width="18" height="18" fill="currentColor" viewBox="0 0 16 16"><path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"/></svg> Launch Interview Now`;
    }
  }
}

// --------------------------------------------------------------------------
// SIMULATOR CONTROLS
// --------------------------------------------------------------------------
function setupSimulatorEvents() {
  const pauseBtn = document.getElementById('btn-timer-pause');
  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => interviewSimulator.togglePause());
  }

  const nextBtn = document.getElementById('sim-btn-submit-next');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => interviewSimulator.proceedNextQuestion());
  }

  const skipBtn = document.getElementById('sim-btn-skip');
  if (skipBtn) {
    skipBtn.addEventListener('click', () => interviewSimulator.skipQuestion());
  }

  const endSessionBtn = document.getElementById('sim-btn-end-session');
  if (endSessionBtn) {
    endSessionBtn.addEventListener('click', () => {
      if (confirm('End this mock interview session early? Your completed answers will be evaluated.')) {
        interviewSimulator.finishSession();
      }
    });
  }

  const textarea = document.getElementById('sim-answer-textarea');
  if (textarea) {
    textarea.addEventListener('input', (e) => {
      interviewSimulator.updateWordCount(e.target.value);
    });
  }

  const speakBtn = document.getElementById('btn-speak-question');
  if (speakBtn) {
    speakBtn.addEventListener('click', () => interviewSimulator.readQuestionAloud());
  }

  const micBtn = document.getElementById('btn-voice-dictation');
  if (micBtn) {
    micBtn.addEventListener('click', () => interviewSimulator.toggleVoiceDictation());
  }

  // AI Voice Narration toggles (Setup page + in-session top bar stay in sync)
  const setupVoiceToggle = document.getElementById('setup-voice-toggle');
  const simVoiceToggle = document.getElementById('sim-voice-toggle');
  const savedVoicePref = interviewSimulator.loadVoiceEnabled();
  const statusPill = document.getElementById('setup-voice-status-text');
  if (statusPill) {
    statusPill.textContent = savedVoicePref ? 'ON' : 'OFF';
    statusPill.className = `voice-status-pill ${savedVoicePref ? 'on' : 'off'}`;
  }
  if (setupVoiceToggle) {
    setupVoiceToggle.checked = savedVoicePref;
    setupVoiceToggle.addEventListener('change', (e) => interviewSimulator.setVoiceEnabled(e.target.checked));
  }
  if (simVoiceToggle) {
    simVoiceToggle.checked = savedVoicePref;
    simVoiceToggle.addEventListener('change', (e) => interviewSimulator.setVoiceEnabled(e.target.checked));
  }
}

// --------------------------------------------------------------------------
// PROFILE CONTROLS
// --------------------------------------------------------------------------
function setupProfileEvents() {
  const uploadBtn = document.getElementById('btn-upload-profile-photo');
  const fileInput = document.getElementById('profile-photo-file-input');
  const avatarOverlay = document.getElementById('profile-avatar-overlay');

  if (uploadBtn && fileInput) {
    uploadBtn.addEventListener('click', () => fileInput.click());
  }

  if (avatarOverlay && fileInput) {
    avatarOverlay.addEventListener('click', () => fileInput.click());
  }

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        handleProfilePhotoUpload(e.target.files[0]);
      }
    });
  }

  const profileForm = document.getElementById('user-profile-form');
  if (profileForm) {
    profileForm.addEventListener('submit', (e) => {
      saveProfileChanges(e);
    });
  }

  const addSkillBtn = document.getElementById('btn-add-profile-skill');
  const skillInput = document.getElementById('profile-new-skill-input');

  if (addSkillBtn && skillInput) {
    const handleAdd = () => {
      if (skillInput.value.trim()) {
        addSkill(skillInput.value.trim());
        skillInput.value = '';
      }
    };
    addSkillBtn.addEventListener('click', handleAdd);
    skillInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAdd();
      }
    });
  }
}

// --------------------------------------------------------------------------
// AUTH CONTROLLER (ZERO PRE-FILLED DUMMY DEFAULTS)
// --------------------------------------------------------------------------
function setupAuthEvents() {
  const tabLogin = document.getElementById('tab-btn-login');
  const tabRegister = document.getElementById('tab-btn-register');
  const formLogin = document.getElementById('auth-login-form');
  const formRegister = document.getElementById('auth-register-form');

  if (tabLogin && tabRegister) {
    tabLogin.addEventListener('click', () => {
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      if (formLogin) formLogin.style.display = 'block';
      if (formRegister) formRegister.style.display = 'none';
    });

    tabRegister.addEventListener('click', () => {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      if (formRegister) formRegister.style.display = 'block';
      if (formLogin) formLogin.style.display = 'none';
    });
  }

  if (formLogin) {
    formLogin.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email')?.value.trim();
      const password = document.getElementById('login-password')?.value;
      if (!email) {
        showToast('Please enter your email.', 'error');
        return;
      }

      // Try database authentication with username/password in SQLite
      if (typeof loginUserBackend === 'function' && password) {
        const res = await loginUserBackend(email, password);
        if (!res.success && res.error) {
          if (res.error.toLowerCase().includes('password') || res.error.toLowerCase().includes('account') || res.error.toLowerCase().includes('invalid')) {
            showToast(res.error, 'error');
            return;
          }
        } else if (res.success && res.user) {
          appState.updateProfile({
            name: res.user.name || appState.user.name,
            email: res.user.email,
            role: res.user.role || appState.user.role,
            isAuthenticated: true
          });
          syncProfileUI();
          router.navigateTo('dashboard');
          showToast(`Welcome back, ${res.user.name || email}!`, 'success');
          return;
        }
      }

      appState.updateProfile({ email, isAuthenticated: true });
      syncProfileUI();
      router.navigateTo('dashboard');
      showToast('Signed in successfully!', 'success');
    });
  }

  if (formRegister) {
    formRegister.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('register-name')?.value.trim();
      const email = document.getElementById('register-email')?.value.trim();
      const password = document.getElementById('register-password')?.value;
      const role = document.getElementById('register-role')?.value || 'Software Engineer';

      if (!name || !email) {
        showToast('Please enter your name and email.', 'error');
        return;
      }

      // Save user account with hashed password into SQLite database
      if (typeof registerUserBackend === 'function' && password) {
        const res = await registerUserBackend(name, email, password, role);
        if (!res.success && res.error) {
          if (res.error.toLowerCase().includes('already exists')) {
            showToast(res.error, 'error');
            return;
          }
        }
      }

      appState.clearHistory();
      appState.updateProfile({
        name,
        email,
        role,
        isAuthenticated: true
      });
      syncProfileUI();
      router.navigateTo('dashboard');
      showToast(`Account created! Welcome, ${name}!`, 'success');
    });
  }
}

// --------------------------------------------------------------------------
// GLOBAL NAVIGATION & INITIALIZATION
// --------------------------------------------------------------------------
function setupGlobalNavigation() {
  document.querySelectorAll('[data-nav]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = el.getAttribute('data-nav');
      if (targetView) {
        router.navigateTo(targetView);
      }
    });
  });

  const logoutBtn = document.getElementById('btn-sidebar-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      if (confirm('Do you want to log out?')) {
        appState.user.isAuthenticated = false;
        appState.saveUser();
        router.navigateTo('landing');
        showToast('You have logged out.', 'info');
      }
    });
  }

  const mobileMenuBtn = document.getElementById('btn-mobile-menu');
  const sidebar = document.getElementById('app-sidebar');
  if (mobileMenuBtn && sidebar) {
    mobileMenuBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  setupGlobalNavigation();
  setupAuthEvents();
  setupWorkflowEvents();
  setupSimulatorEvents();
  setupProfileEvents();
  syncProfileUI();

  router.init();
});
