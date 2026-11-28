/* ==========================================================================
   AI INTERVIEW PRO - SPA ROUTER & VIEW CONTROLLER
   ========================================================================== */

class AppRouter {
  constructor() {
    this.currentView = 'landing';
    this.views = [
      'landing',
      'auth',
      'dashboard',
      'setup',
      'simulator',
      'feedback',
      'profile',
      'analytics'
    ];
  }

  init() {
    // Listen for hash changes or navigation clicks
    window.addEventListener('hashchange', () => {
      const hash = window.location.hash.replace('#/', '').replace('#', '');
      if (this.views.includes(hash)) {
        this.navigateTo(hash, false);
      }
    });

    // Check initial route
    const initialHash = window.location.hash.replace('#/', '').replace('#', '');
    if (this.views.includes(initialHash)) {
      this.navigateTo(initialHash, false);
    } else {
      this.navigateTo('landing', false);
    }
  }

  navigateTo(viewName, updateHash = true) {
    if (!this.views.includes(viewName)) {
      console.warn(`View "${viewName}" not recognized.`);
      return;
    }

    this.currentView = viewName;

    // Hide all view sections
    document.querySelectorAll('.view-section').forEach(sec => {
      sec.classList.remove('active');
    });

    // Show active view section
    const targetSection = document.getElementById(`view-${viewName}`);
    if (targetSection) {
      targetSection.classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Toggle Landing vs App Shell layout
    const appContainer = document.getElementById('app-dashboard-container');
    const landingContainer = document.getElementById('landing-view-container');
    const authContainer = document.getElementById('auth-view-container');

    if (viewName === 'landing') {
      if (landingContainer) landingContainer.style.display = 'block';
      if (authContainer) authContainer.style.display = 'none';
      if (appContainer) appContainer.style.display = 'none';
    } else if (viewName === 'auth') {
      if (landingContainer) landingContainer.style.display = 'none';
      if (authContainer) authContainer.style.display = 'flex';
      if (appContainer) appContainer.style.display = 'none';
    } else {
      // Internal App views: dashboard, setup, simulator, feedback, profile, analytics
      if (landingContainer) landingContainer.style.display = 'none';
      if (authContainer) authContainer.style.display = 'none';
      if (appContainer) appContainer.style.display = 'flex';
    }

    // Update Sidebar active links
    document.querySelectorAll('.sidebar-nav-item').forEach(item => {
      const target = item.getAttribute('data-nav');
      if (target === viewName) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Update topbar title
    this.updateTopbarTitle(viewName);

    if (updateHash) {
      window.location.hash = `#/${viewName}`;
    }

    // Trigger view-specific render updates
    this.onViewActivated(viewName);

    // Stop speech recognition and synthesis if leaving the simulator view
    if (viewName !== 'simulator' && typeof interviewSimulator !== 'undefined' && interviewSimulator) {
      if (typeof interviewSimulator.stopVoiceDictation === 'function') {
        interviewSimulator.stopVoiceDictation();
      }
      if (interviewSimulator.isSpeaking) {
        window.speechSynthesis.cancel();
        interviewSimulator.setSpeakingState(false);
      }
    }
  }

  updateTopbarTitle(viewName) {
    const titleEl = document.getElementById('topbar-page-title');
    if (!titleEl) return;

    const titles = {
      dashboard: 'Dashboard Overview',
      setup: 'Configure Mock Interview',
      simulator: 'AI Mock Interview Simulator',
      feedback: 'Performance Scorecard & AI Insights',
      profile: 'User Profile & Settings',
      analytics: 'Interview History & Analytics'
    };

    titleEl.textContent = titles[viewName] || 'AI Interview Pro';
  }

  onViewActivated(viewName) {
    if (viewName === 'dashboard') {
      renderDashboard();
    } else if (viewName === 'profile') {
      populateProfileView();
    } else if (viewName === 'analytics') {
      renderAnalyticsView();
    }
  }
}

// Global router singleton
const router = new AppRouter();
