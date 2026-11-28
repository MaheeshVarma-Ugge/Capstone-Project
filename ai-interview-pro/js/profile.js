/* ==========================================================================
   AI INTERVIEW PRO - USER PROFILE CONTROLLER & EDITABLE AVATAR
   ========================================================================== */

// Preset modern tech avatars
const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=250',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=250',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=250',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=250'
];

// Populate the Profile page with latest user data
function populateProfileView() {
  const user = appState.user;

  // Header Elements
  const headerAvatar = document.getElementById('profile-page-avatar');
  if (headerAvatar) headerAvatar.src = user.avatar || PRESET_AVATARS[0];

  const displayName = document.getElementById('profile-display-name');
  if (displayName) displayName.textContent = user.name || 'Candidate Profile';

  const displayRole = document.getElementById('profile-display-role');
  if (displayRole) displayRole.textContent = `${user.role || 'Role Not Specified'} • ${user.expLevel || 'Mid-Level'}`;

  const displayMemberSince = document.getElementById('profile-member-since');
  if (displayMemberSince) displayMemberSince.textContent = user.joinedDate || 'Active Account';

  // Form Fields
  const nameInput = document.getElementById('profile-name-input');
  if (nameInput) nameInput.value = user.name || '';

  const emailInput = document.getElementById('profile-email-input');
  if (emailInput) emailInput.value = user.email || '';

  const phoneInput = document.getElementById('profile-phone-input');
  if (phoneInput) phoneInput.value = user.phone || '';

  const roleSelect = document.getElementById('profile-role-input');
  if (roleSelect) roleSelect.value = user.role || 'Software Engineer';

  const expSelect = document.getElementById('profile-exp-select');
  if (expSelect) expSelect.value = user.expLevel || 'Mid-Level (3-5 Years)';

  const bioInput = document.getElementById('profile-bio-input');
  if (bioInput) bioInput.value = user.bio || '';

  // Render Preset Avatar Picker
  renderPresetAvatars();

  // Render Skill Chips
  renderProfileSkills();
}

// Render preset avatars
function renderPresetAvatars() {
  const container = document.getElementById('preset-avatar-container');
  if (!container) return;

  container.innerHTML = PRESET_AVATARS.map((url, idx) => {
    const isSelected = appState.user.avatar === url;
    return `
      <button type="button" class="preset-avatar-btn ${isSelected ? 'selected' : ''}" data-avatar-url="${url}" title="Select preset avatar ${idx + 1}">
        <img src="${url}" alt="Preset ${idx + 1}" class="preset-avatar-img" />
      </button>
    `;
  }).join('');

  container.querySelectorAll('.preset-avatar-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const url = btn.getAttribute('data-avatar-url');
      if (url) {
        selectPresetAvatar(url);
      }
    });
  });
}

// Select a preset avatar
function selectPresetAvatar(url) {
  appState.updateAvatar(url);
  syncAllAvatars(url);
  renderPresetAvatars();
  showToast('Profile photo updated from presets!', 'success');
}

// Handle Custom Photo Upload from file input
function handleProfilePhotoUpload(file) {
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('Please upload a valid image file (.jpg, .png, .webp).', 'error');
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showToast('Image size exceeds 5MB limit. Please choose a smaller file.', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const dataUrl = e.target.result;
    appState.updateAvatar(dataUrl);
    syncAllAvatars(dataUrl);
    renderPresetAvatars();
    showToast('Profile photo updated successfully!', 'success');
  };
  reader.onerror = () => {
    showToast('Failed to read selected image file.', 'error');
  };
  reader.readAsDataURL(file);
}

// Synchronize all avatar elements across the application
function syncAllAvatars(newAvatarUrl) {
  const avatarIds = ['sidebar-avatar-img', 'topbar-avatar-img', 'profile-page-avatar'];
  avatarIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.src = newAvatarUrl;
  });
}

// Render Skills tags with remove buttons
function renderProfileSkills() {
  const container = document.getElementById('profile-skills-list');
  if (!container) return;

  const skills = appState.user.skills || [];
  if (skills.length === 0) {
    container.innerHTML = '<span style="font-size: 0.85rem; color: var(--text-muted);">No skills added yet. Type a skill below and click Add.</span>';
    return;
  }

  container.innerHTML = skills.map(skill => `
    <span class="tag-chip">
      ${escapeHtml(skill)}
      <span class="tag-chip-remove" data-skill="${escapeHtml(skill)}" title="Remove skill">&times;</span>
    </span>
  `).join('');

  container.querySelectorAll('.tag-chip-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      const skillToRemove = btn.getAttribute('data-skill');
      removeSkill(skillToRemove);
    });
  });
}

// Add new skill
function addSkill(skillName) {
  const clean = skillName.trim();
  if (!clean) return;

  const currentSkills = appState.user.skills || [];
  if (currentSkills.some(s => s.toLowerCase() === clean.toLowerCase())) {
    showToast('Skill already in list.', 'info');
    return;
  }

  const updated = [...currentSkills, clean];
  appState.updateProfile({ skills: updated });
  renderProfileSkills();
  showToast(`Added "${clean}" to skills.`, 'success');
}

// Remove skill
function removeSkill(skillName) {
  const currentSkills = appState.user.skills || [];
  const updated = currentSkills.filter(s => s !== skillName);
  appState.updateProfile({ skills: updated });
  renderProfileSkills();
}

// Save Profile form modifications
function saveProfileChanges(e) {
  if (e) e.preventDefault();

  const nameInput = document.getElementById('profile-name-input');
  const emailInput = document.getElementById('profile-email-input');
  const phoneInput = document.getElementById('profile-phone-input');
  const roleSelect = document.getElementById('profile-role-input');
  const expSelect = document.getElementById('profile-exp-select');
  const bioInput = document.getElementById('profile-bio-input');

  const name = nameInput ? nameInput.value.trim() : '';
  const email = emailInput ? emailInput.value.trim() : '';
  const phone = phoneInput ? phoneInput.value.trim() : '';
  const role = roleSelect ? roleSelect.value : 'Software Engineer';
  const expLevel = expSelect ? expSelect.value : 'Mid-Level (3-5 Years)';
  const bio = bioInput ? bioInput.value.trim() : '';

  if (!name) {
    showToast('Please enter your name.', 'error');
    return;
  }

  if (!email || !email.includes('@')) {
    showToast('Please enter a valid email address.', 'error');
    return;
  }

  // Update State
  appState.updateProfile({
    name,
    email,
    phone,
    role,
    expLevel,
    bio
  });

  // Re-sync UI
  syncProfileUI();
  showToast('Profile updated successfully!', 'success');
}

// Synchronize Sidebar & Topbar UI with state changes
function syncProfileUI() {
  const user = appState.user;

  const sidebarName = document.getElementById('sidebar-user-name');
  if (sidebarName) sidebarName.textContent = user.name || 'Set Up Profile';

  const sidebarRole = document.getElementById('sidebar-user-role');
  if (sidebarRole) sidebarRole.textContent = user.role || 'Candidate';

  const topbarName = document.getElementById('topbar-user-greeting');
  if (topbarName) {
    topbarName.textContent = user.name ? `Welcome back, ${user.name.split(' ')[0]}` : 'Welcome, Candidate';
  }

  const profileDisplayName = document.getElementById('profile-display-name');
  if (profileDisplayName) profileDisplayName.textContent = user.name || 'Candidate Profile';

  const profileDisplayRole = document.getElementById('profile-display-role');
  if (profileDisplayRole) profileDisplayRole.textContent = `${user.role || 'Candidate'} • ${user.expLevel || 'Mid-Level'}`;

  syncAllAvatars(user.avatar || PRESET_AVATARS[0]);
}
