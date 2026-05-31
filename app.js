// AEON // Cosmic Pomodoro & Tasks Application Logic

// Initialize Lucide Icons
lucide.createIcons();

// --- STATE MANAGEMENT ---
let state = {
  timer: {
    minutes: 25,
    seconds: 0,
    totalSeconds: 1500,
    currentMode: 'pomodoro', // 'pomodoro', 'short', 'long'
    isRunning: false,
    intervalId: null
  },
  tasks: [],
  stats: {
    totalFocusedTime: 0, // in minutes
    completedTasks: 0,
    sessionsCompleted: 0,
    streak: 0,
    lastFocusDate: null
  },
  theme: 'space',
  sound: {
    humPlaying: false,
    audioCtx: null,
    humNode: null,
    volumeNode: null
  }
};

// Mode durations in minutes
const MODES_CONFIG = {
  pomodoro: 25,
  short: 5,
  long: 15
};

// Priority colors/labels
const PRIORITIES = {
  low: { label: 'Low', class: 'priority-low' },
  medium: { label: 'Medium', class: 'priority-medium' },
  high: { label: 'High', class: 'priority-high' }
};

// --- DOM ELEMENTS ---
const timerDisplay = document.getElementById('timer-display');
const timerStatus = document.getElementById('timer-status');
const timerPlayBtn = document.getElementById('timer-play-btn');
const playIcon = document.getElementById('play-icon');
const playText = document.getElementById('play-text');
const timerResetBtn = document.getElementById('timer-reset-btn');
const noiseToggleBtn = document.getElementById('noise-toggle-btn');
const spaceNoiseBtn = document.getElementById('space-noise-btn');
const timerModes = document.getElementById('timer-modes');
const themeSelector = document.getElementById('theme-selector');
const progressRing = document.getElementById('timer-progress-ring');

const taskForm = document.getElementById('task-form');
const taskTitleInput = document.getElementById('task-title-input');
const taskPomoInput = document.getElementById('task-pomo-input');
const taskPriorityInput = document.getElementById('task-priority-input');
const taskList = document.getElementById('task-list');
const taskEmptyState = document.getElementById('task-empty-state');
const taskCompletedRatio = document.getElementById('task-completed-ratio');

const statsTotalTime = document.getElementById('stats-total-time');
const statsCompletedTasks = document.getElementById('stats-completed-tasks');
const statsSessions = document.getElementById('stats-sessions');
const statsStreak = document.getElementById('stats-streak');

const toastContainer = document.getElementById('toast-container');

// --- THEME SELECTOR ---
themeSelector.addEventListener('click', (e) => {
  const btn = e.target.closest('.theme-btn');
  if (!btn) return;
  
  // Update UI active state
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  
  // Set theme data-attribute
  const theme = btn.dataset.themeName;
  document.documentElement.setAttribute('data-theme', theme);
  state.theme = theme;
  
  // Save preference
  localStorage.setItem('aeon-theme', theme);
  
  // Play subtle feedback sound
  playFeedbackTick(300, 0.05);
});

// --- AUDIO SYNTHESIS ENGINE (Web Audio API) ---
function initAudio() {
  if (!state.sound.audioCtx) {
    state.sound.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

// 1. Soft Button Click/Tick feedback sound
function playFeedbackTick(freq = 600, duration = 0.05) {
  try {
    initAudio();
    if (state.sound.audioCtx.state === 'suspended') {
      state.sound.audioCtx.resume();
    }
    
    const osc = state.sound.audioCtx.createOscillator();
    const gain = state.sound.audioCtx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, state.sound.audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, state.sound.audioCtx.currentTime + duration);
    
    gain.gain.setValueAtTime(0.08, state.sound.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, state.sound.audioCtx.currentTime + duration);
    
    osc.connect(gain);
    gain.connect(state.sound.audioCtx.destination);
    
    osc.start();
    osc.stop(state.sound.audioCtx.currentTime + duration);
  } catch (error) {
    console.warn('Audio feedback failed to play', error);
  }
}

// 2. Cosmic ambient focus hum generator
function toggleAmbientHum() {
  initAudio();
  
  if (state.sound.audioCtx.state === 'suspended') {
    state.sound.audioCtx.resume();
  }

  if (state.sound.humPlaying) {
    // Stop the hum
    stopAmbientHum();
  } else {
    // Start the hum
    startAmbientHum();
  }
}

function startAmbientHum() {
  try {
    const ctx = state.sound.audioCtx;
    
    // Create white/brownish noise buffer
    const bufferSize = ctx.sampleRate * 2; // 2 seconds
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    
    // Fill the buffer with Brownian noise
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Filter white noise to create brown noise (deeper rumble)
      output[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = output[i];
      output[i] *= 3.5; // Gain compensation
    }
    
    // Noise source
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;
    
    // Low pass filter to keep it extremely warm/low frequency
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 160; // Deep low frequency hum
    
    // Resonance modulation with LFO for oceanic "space waves"
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.15; // Slow LFO speed (1 cycle every 6-7 seconds)
    
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 50; // Modulate filter cutoff by +/- 50Hz
    
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    
    // Volume Control
    state.sound.volumeNode = ctx.createGain();
    state.sound.volumeNode.gain.setValueAtTime(0, ctx.currentTime);
    // Smooth ramp-in to avoid pop sounds
    state.sound.volumeNode.gain.linearRampToValueAtTime(0.7, ctx.currentTime + 1.5);
    
    // Connect node chain
    noiseSource.connect(filter);
    filter.connect(state.sound.volumeNode);
    state.sound.volumeNode.connect(ctx.destination);
    
    // Start audio sources
    noiseSource.start(0);
    lfo.start(0);
    
    // Keep reference to nodes
    state.sound.humNode = {
      source: noiseSource,
      filter: filter,
      lfo: lfo,
      lfoGain: lfoGain
    };
    state.sound.humPlaying = true;
    
    // Update button states
    spaceNoiseBtn.classList.add('playing');
    noiseToggleBtn.classList.add('active');
    
    // Swap icon in small toggle
    noiseToggleBtn.innerHTML = '<i data-lucide="volume-2"></i>';
    lucide.createIcons();
    
    showToast("Cosmic focus hum active", "sparkles");
  } catch (err) {
    console.error("Could not start ambient space noise", err);
  }
}

function stopAmbientHum() {
  if (state.sound.humNode) {
    try {
      const ctx = state.sound.audioCtx;
      const vol = state.sound.volumeNode;
      
      // Ramp out volume smoothly
      vol.gain.setValueAtTime(vol.gain.value, ctx.currentTime);
      vol.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
      
      const oldNodes = state.sound.humNode;
      setTimeout(() => {
        try {
          oldNodes.source.stop();
          oldNodes.lfo.stop();
          oldNodes.source.disconnect();
          oldNodes.lfo.disconnect();
          oldNodes.lfoGain.disconnect();
          oldNodes.filter.disconnect();
          vol.disconnect();
        } catch (e) {}
      }, 600);
      
    } catch (e) {
      console.warn("Error turning off sound nodes", e);
    }
    
    state.sound.humNode = null;
    state.sound.volumeNode = null;
  }
  
  state.sound.humPlaying = false;
  spaceNoiseBtn.classList.remove('playing');
  noiseToggleBtn.classList.remove('active');
  
  // Swap icon back
  noiseToggleBtn.innerHTML = '<i data-lucide="volume-x"></i>';
  lucide.createIcons();
}

// 3. Focus Session Finished Bell/Chime
function playCompletionChime() {
  try {
    initAudio();
    if (state.sound.audioCtx.state === 'suspended') {
      state.sound.audioCtx.resume();
    }
    
    const now = state.sound.audioCtx.currentTime;
    
    // Synthesize a spatial celestial chime (FM Synthesis)
    const carrier = state.sound.audioCtx.createOscillator();
    const modulator = state.sound.audioCtx.createOscillator();
    const modGain = state.sound.audioCtx.createGain();
    const mainGain = state.sound.audioCtx.createGain();
    
    // Bell tones
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(587.33, now); // D5 Note
    
    modulator.type = 'sine';
    modulator.frequency.setValueAtTime(1174.66, now); // Modulator frequency (octave)
    
    modGain.gain.setValueAtTime(600, now);
    modGain.gain.exponentialRampToValueAtTime(0.001, now + 3);
    
    mainGain.gain.setValueAtTime(0, now);
    mainGain.gain.linearRampToValueAtTime(0.3, now + 0.05); // Rapid attack
    mainGain.gain.exponentialRampToValueAtTime(0.001, now + 4); // Slow ring decay
    
    modulator.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(mainGain);
    mainGain.connect(state.sound.audioCtx.destination);
    
    // Start/Stop
    carrier.start(now);
    modulator.start(now);
    
    carrier.stop(now + 4);
    modulator.stop(now + 4);
    
    // Overlay a higher chime resonance
    const highChime = state.sound.audioCtx.createOscillator();
    const highGain = state.sound.audioCtx.createGain();
    
    highChime.type = 'sine';
    highChime.frequency.setValueAtTime(880, now + 0.1); // A5 note delayed slightly
    
    highGain.gain.setValueAtTime(0, now + 0.1);
    highGain.gain.linearRampToValueAtTime(0.15, now + 0.15);
    highGain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
    
    highChime.connect(highGain);
    highGain.connect(state.sound.audioCtx.destination);
    
    highChime.start(now + 0.1);
    highChime.stop(now + 2.5);
    
  } catch (error) {
    console.warn("Could not play completion chime", error);
  }
}

// Bind event listeners for sound toggling
noiseToggleBtn.addEventListener('click', () => {
  playFeedbackTick(400, 0.05);
  toggleAmbientHum();
});

spaceNoiseBtn.addEventListener('click', () => {
  playFeedbackTick(400, 0.05);
  toggleAmbientHum();
});


// --- TIMER ENGINE ---
const FULL_CIRCLE_DASH = 816.8;

function updateProgressRing() {
  const currentTotal = state.timer.totalSeconds;
  const currentRemaining = state.timer.minutes * 60 + state.timer.seconds;
  const progressRatio = currentRemaining / currentTotal;
  
  // Ring offset calculation
  const offset = FULL_CIRCLE_DASH * (1 - progressRatio);
  progressRing.style.strokeDashoffset = offset;
}

function updateTimerDisplay() {
  const minStr = String(state.timer.minutes).padStart(2, '0');
  const secStr = String(state.timer.seconds).padStart(2, '0');
  timerDisplay.textContent = `${minStr}:${secStr}`;
  
  // Document title updates to mirror timer progress
  const statusLabel = state.timer.currentMode === 'pomodoro' ? 'Focus' : 'Break';
  document.title = `[${minStr}:${secStr}] ${statusLabel} | AEON`;
  
  updateProgressRing();
}

function setTimerMode(mode) {
  // Clear any running interval
  if (state.timer.isRunning) {
    pauseTimer();
  }
  
  state.timer.currentMode = mode;
  state.timer.minutes = MODES_CONFIG[mode];
  state.timer.seconds = 0;
  state.timer.totalSeconds = MODES_CONFIG[mode] * 60;
  
  // Update state indicators
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
    btn.setAttribute('aria-selected', btn.dataset.mode === mode);
  });
  
  // Custom status label
  if (mode === 'pomodoro') {
    timerStatus.textContent = 'focusing';
    timerStatus.style.color = 'var(--text-secondary)';
  } else if (mode === 'short') {
    timerStatus.textContent = 'short break';
    timerStatus.style.color = 'var(--accent-success)';
  } else {
    timerStatus.textContent = 'long break';
    timerStatus.style.color = 'var(--accent-primary)';
  }
  
  updateTimerDisplay();
  playFeedbackTick(500, 0.08);
}

// Timer Mode Navigation Click handlers
timerModes.addEventListener('click', (e) => {
  const btn = e.target.closest('.mode-btn');
  if (!btn) return;
  setTimerMode(btn.dataset.mode);
});

function toggleTimer() {
  playFeedbackTick(600, 0.06);
  if (state.timer.isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
}

function startTimer() {
  state.timer.isRunning = true;
  
  // Update Play Button Style
  playIcon.setAttribute('data-lucide', 'pause');
  playText.textContent = 'PAUSE FOCUS';
  timerPlayBtn.style.background = 'linear-gradient(135deg, var(--accent-secondary), var(--accent-primary))';
  lucide.createIcons();
  
  state.timer.intervalId = setInterval(() => {
    if (state.timer.seconds > 0) {
      state.timer.seconds--;
    } else if (state.timer.minutes > 0) {
      state.timer.minutes--;
      state.timer.seconds = 59;
    } else {
      // Timer finished!
      timerFinished();
    }
    updateTimerDisplay();
  }, 1000);
}

function pauseTimer() {
  state.timer.isRunning = false;
  clearInterval(state.timer.intervalId);
  
  // Restore Play Button Style
  playIcon.setAttribute('data-lucide', 'play');
  playText.textContent = 'START FOCUS';
  timerPlayBtn.style.background = 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))';
  lucide.createIcons();
}

function resetTimer() {
  playFeedbackTick(350, 0.1);
  pauseTimer();
  setTimerMode(state.timer.currentMode);
}

function timerFinished() {
  pauseTimer();
  playCompletionChime();
  
  const finishedMode = state.timer.currentMode;
  
  if (finishedMode === 'pomodoro') {
    // 1. Update stats
    state.stats.totalFocusedTime += MODES_CONFIG.pomodoro;
    state.stats.sessionsCompleted += 1;
    
    // Check/increment streak
    updateStreak();
    
    // Check if there is an active task selected, increment its focus session count
    incrementActiveTaskPomo();
    
    showToast("Splendid focus session finished! Time for a short breather.", "check");
    setTimerMode('short');
  } else {
    showToast("Break is over. Back to the cosmic focus loop!", "zap");
    setTimerMode('pomodoro');
  }
  
  saveStats();
  renderStats();
}

timerPlayBtn.addEventListener('click', toggleTimer);
timerResetBtn.addEventListener('click', resetTimer);

// --- TASKS SYSTEM ---

function loadTasks() {
  const local = localStorage.getItem('aeon-tasks');
  state.tasks = local ? JSON.parse(local) : [];
  renderTasks();
}

function saveTasks() {
  localStorage.setItem('aeon-tasks', JSON.stringify(state.tasks));
  updateTaskMetrics();
}

function updateTaskMetrics() {
  const total = state.tasks.length;
  const completed = state.tasks.filter(t => t.completed).length;
  taskCompletedRatio.textContent = `${completed}/${total} completed`;
  
  // Toggle empty state
  taskEmptyState.style.display = total === 0 ? 'flex' : 'none';
}

function renderTasks() {
  taskList.innerHTML = '';
  
  state.tasks.forEach(task => {
    const li = document.createElement('li');
    li.className = `task-item ${task.completed ? 'completed' : ''}`;
    li.id = `task-${task.id}`;
    
    // Generate pomo indicators
    let pomoDots = '';
    for (let i = 0; i < task.estimatedPomos; i++) {
      const isFilled = i < task.completedPomos;
      pomoDots += `<span class="pomo-dot ${isFilled ? 'filled' : ''}"></span>`;
    }
    
    li.innerHTML = `
      <div class="task-item-left">
        <button class="checkbox-btn" aria-label="Toggle Complete Task" onclick="toggleTaskCompletion('${task.id}')">
          <i data-lucide="check"></i>
        </button>
        <div class="task-details">
          <span class="task-title">${escapeHTML(task.title)}</span>
          <div class="task-meta">
            <span class="priority-badge ${PRIORITIES[task.priority].class}">${PRIORITIES[task.priority].label}</span>
            <span class="task-est-pomo"><i data-lucide="orbit" style="width: 10px; height: 10px;"></i> ${task.completedPomos}/${task.estimatedPomos} pomos</span>
          </div>
        </div>
      </div>
      <div class="task-item-right">
        <div class="pomo-progress-dots">
          ${pomoDots}
        </div>
        <button class="btn-delete-task" aria-label="Delete Task" onclick="deleteTask('${task.id}')">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    `;
    
    taskList.appendChild(li);
  });
  
  lucide.createIcons();
  updateTaskMetrics();
}

function addTask(title, estimatedPomos, priority) {
  const newTask = {
    id: 'task_' + Date.now() + Math.random().toString(36).substr(2, 5),
    title,
    estimatedPomos: parseInt(estimatedPomos),
    completedPomos: 0,
    priority,
    completed: false,
    createdAt: new Date().toISOString()
  };
  
  state.tasks.unshift(newTask); // Add to beginning of array
  saveTasks();
  renderTasks();
  playFeedbackTick(700, 0.05);
  showToast("Task orbit updated: new task added.", "plus");
}

window.toggleTaskCompletion = function(id) {
  const task = state.tasks.find(t => t.id === id);
  if (task) {
    task.completed = !task.completed;
    
    // Play sound based on state
    if (task.completed) {
      playFeedbackTick(880, 0.12);
      state.stats.completedTasks += 1;
      showToast("Superb! Task completed.", "check-circle2");
    } else {
      playFeedbackTick(300, 0.08);
      if (state.stats.completedTasks > 0) {
        state.stats.completedTasks -= 1;
      }
    }
    
    saveTasks();
    renderTasks();
    saveStats();
    renderStats();
  }
};

window.deleteTask = function(id) {
  const task = state.tasks.find(t => t.id === id);
  if (task && task.completed) {
    // If it was completed, adjust count if needed
  }
  
  state.tasks = state.tasks.filter(t => t.id !== id);
  saveTasks();
  renderTasks();
  playFeedbackTick(200, 0.08);
  showToast("Task deleted from orbit.", "trash-2");
};

function incrementActiveTaskPomo() {
  // Find first active (uncompleted) task and increment its pomodoro progress
  const activeTask = state.tasks.find(t => !t.completed);
  if (activeTask) {
    activeTask.completedPomos += 1;
    if (activeTask.completedPomos >= activeTask.estimatedPomos) {
      activeTask.completed = true;
      state.stats.completedTasks += 1;
      showToast(`Est limit reached! Completed: ${activeTask.title}`, "award");
    }
    saveTasks();
    renderTasks();
  }
}

// Form Submission Hook
taskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = taskTitleInput.value.trim();
  const estPomos = taskPomoInput.value;
  const priority = taskPriorityInput.value;
  
  if (title) {
    addTask(title, estPomos, priority);
    taskTitleInput.value = '';
    taskPomoInput.selectedIndex = 0;
    taskPriorityInput.value = 'medium';
  }
});

// --- STATS SYSTEM ---
function loadStats() {
  const local = localStorage.getItem('aeon-stats');
  if (local) {
    state.stats = JSON.parse(local);
  } else {
    // Set initial values
    state.stats = {
      totalFocusedTime: 0,
      completedTasks: 0,
      sessionsCompleted: 0,
      streak: 0,
      lastFocusDate: null
    };
  }
  renderStats();
}

function saveStats() {
  localStorage.setItem('aeon-stats', JSON.stringify(state.stats));
}

function renderStats() {
  statsTotalTime.textContent = `${state.stats.totalFocusedTime}m`;
  statsCompletedTasks.textContent = state.stats.completedTasks;
  statsSessions.textContent = state.stats.sessionsCompleted;
  statsStreak.textContent = `${state.stats.streak}d`;
}

function updateStreak() {
  const todayStr = new Date().toDateString();
  const lastFocus = state.stats.lastFocusDate;
  
  if (!lastFocus) {
    state.stats.streak = 1;
  } else {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();
    
    if (lastFocus === yesterdayStr) {
      state.stats.streak += 1;
    } else if (lastFocus !== todayStr) {
      // Streak broken
      state.stats.streak = 1;
    }
  }
  
  state.stats.lastFocusDate = todayStr;
}

// --- UTILITIES ---
function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

function showToast(message, iconName = 'bell') {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <i data-lucide="${iconName}"></i>
    <span>${message}</span>
  `;
  
  toastContainer.appendChild(toast);
  lucide.createIcons();
  
  // Slide out after 3.5 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(20px)';
    toast.style.transition = 'all 0.5s ease-out';
    setTimeout(() => {
      toastContainer.removeChild(toast);
    }, 500);
  }, 3500);
}

// --- INITIALIZE APPLICATION ---
function init() {
  // Load saved theme if any
  const savedTheme = localStorage.getItem('aeon-theme');
  if (savedTheme) {
    state.theme = savedTheme;
    document.documentElement.setAttribute('data-theme', savedTheme);
    
    // Sync header button active state
    document.querySelectorAll('.theme-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.themeName === savedTheme);
    });
  }
  
  // Set initial timer display
  setTimerMode('pomodoro');
  
  // Load local databases
  loadTasks();
  loadStats();
}

// Bootstrap
window.addEventListener('DOMContentLoaded', init);
