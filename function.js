// Audio context for ambient sounds
let audioContext;
let soundSource;
let gainNode;

// Timer state
let timeLeft = 25 * 60;
let isRunning = false;
let timerInterval;
let isWorkSession = true;
let completedPomodoros = 0;
let sessionCount = 0;
// track if timer was running when opening confirmation modals
let _resetWasRunning = false;

// Data storage
let tasks = [];
let weeklyData = {};

// Initialize
function init() {
    loadData();
    updateDisplay();
    renderTasks();
    setupEventListeners();
}

function setupEventListeners() {
    const startBtn = document.getElementById('StartBtn');
    const pauseBtn = document.getElementById('PauseBtn');
    const resetBtn = document.getElementById('ResetBtn');
    
    if (startBtn) startBtn.addEventListener('click', startTimer);
    if (pauseBtn) pauseBtn.addEventListener('click', pauseTimer);
    if (resetBtn) resetBtn.addEventListener('click', resetTimer);

    // Duration settings: apply durations immediately (no reset confirmation)
    ['workDuration', 'breakDuration'].forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.addEventListener('change', () => {
                const workEl = document.getElementById('workDuration');
                const breakEl = document.getElementById('breakDuration');
                if (!workEl || !breakEl) return;

                let work = parseInt(workEl.value, 10);
                let brk = parseInt(breakEl.value, 10);
                if (isNaN(work) || work < 1) work = 25;
                if (isNaN(brk) || brk < 1) brk = 5;

                work = Math.min(Math.max(work, 1), 240);
                brk = Math.min(Math.max(brk, 1), 120);

                workEl.value = work;
                breakEl.value = brk;

                // apply to timer if not running
                if (!isRunning) {
                    if (isWorkSession) {
                        timeLeft = work * 60;
                    } else {
                        timeLeft = brk * 60;
                    }
                    updateDisplay();
                }

                saveData();
            });
        }
    });

    // Task button toggles task card visibility (target by id)
    const taskBtn = document.getElementById('Task-Click');
    const card = document.querySelector('.card');
    if (taskBtn && card) {
        taskBtn.addEventListener('click', () => {
            const isHidden = getComputedStyle(card).display === 'none';
            card.style.display = isHidden ? 'block' : 'none';
            if (isHidden) {
                const input = document.getElementById('taskInput');
                if (input) input.focus();
            }
        });
    }

    // Close/back button inside the card
    const closeBtn = document.getElementById('closeTaskBtn');
    if (closeBtn && card) {
        closeBtn.addEventListener('click', () => {
            card.style.display = 'none';
            const taskBtnEl = document.getElementById('Task-Click');
            if (taskBtnEl) taskBtnEl.focus();
        });
    }

    // Hook add task button and Enter key
    const addTaskBtn = document.getElementById('addTaskBtn');
    if (addTaskBtn) addTaskBtn.addEventListener('click', addTask);
    const taskInput = document.getElementById('taskInput');
    if (taskInput) {
        taskInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') addTask();
        });
    }

    // Settings toggle (open/close)
    const setBtn = document.getElementById('Set-Btn');
    const settingsPanel = document.querySelector('.settings');
    if (setBtn && settingsPanel) {
        setBtn.addEventListener('click', () => {
            const isVisible = settingsPanel.classList.contains('visible');
            if (isVisible) {
                settingsPanel.classList.remove('visible');
            } else {
                settingsPanel.classList.add('visible');
                const workEl = document.getElementById('workDuration');
                if (workEl) workEl.focus();
            }
        });
    }

    // Save settings button: validate, persist and apply
    const saveSettingsBtn = document.getElementById('saveSettingsBtn');
    if (saveSettingsBtn) {
        saveSettingsBtn.addEventListener('click', () => {
            const workEl = document.getElementById('workDuration');
            const breakEl = document.getElementById('breakDuration');
            if (!workEl || !breakEl) return;

            let work = parseInt(workEl.value, 10);
            let brk = parseInt(breakEl.value, 10);
            if (isNaN(work) || work < 1) work = 25;
            if (isNaN(brk) || brk < 1) brk = 5;

            // clamp to reasonable max
            work = Math.min(Math.max(work, 1), 240);
            brk = Math.min(Math.max(brk, 1), 120);

            workEl.value = work;
            breakEl.value = brk;

            // apply to timer if not running
            if (!isRunning) {
                if (isWorkSession) {
                    timeLeft = work * 60;
                } else {
                    timeLeft = brk * 60;
                }
                updateDisplay();
            }

            // persist durations
            saveData();

            // hide settings
            if (settingsPanel) settingsPanel.style.display = 'none';
        });
    }

    // Music button - show music modal
    const musicBtn = document.getElementById('Music-Set');
    if (musicBtn) {
        musicBtn.addEventListener('click', () => {
            showMusicModal();
        });
    }
}

function startTimer() {
    if (!isRunning) {
        isRunning = true;
        timerInterval = setInterval(() => {
            timeLeft--;
            updateDisplay();

            if (timeLeft <= 0) {
                completeSession();
            }
        }, 1000);
    }
}

function pauseTimer() {
    isRunning = false;
    clearInterval(timerInterval);
}

function resetTimer() {
    // remember whether timer was running so we can restore if user cancels
    _resetWasRunning = isRunning;
    pauseTimer();
    showResetModal();
}

function closeSettings() {
    const settingsPanel = document.querySelector('.settings');
    if (settingsPanel) settingsPanel.classList.remove('visible');
}

function closeTaskCard() {
    const card = document.querySelector('.card');
    if (card) card.style.display = 'none';
}

function showResetModal() {
    const modal = document.getElementById('resetModal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

function hideResetModal() {
    const modal = document.getElementById('resetModal');
    if (modal) {
        modal.style.display = 'none';
    }
    // if the timer was running before the confirmation, resume it
    if (_resetWasRunning) {
        _resetWasRunning = false;
        startTimer();
    }
}

function resetToWork() {
    const workDurationEl = document.getElementById('workDuration');
    const workDuration = workDurationEl ? parseInt(workDurationEl.value) : 25;
    timeLeft = workDuration * 60;
    isWorkSession = true;
    const timerLabel = document.getElementById('timerLabel');
    if (timerLabel) timerLabel.textContent = 'Work Session';
    updateDisplay();
    hideResetModal();
}

function resetToBreak() {
    const breakDurationEl = document.getElementById('breakDuration');
    const breakDuration = breakDurationEl ? parseInt(breakDurationEl.value) : 5;
    timeLeft = breakDuration * 60;
    isWorkSezssion = false;
    const timerLabel = document.getElementById('timerLabel');
    if (timerLabel) timerLabel.textContent = 'Break';
    updateDisplay();
    hideResetModal();
}

function showMusicModal() {
    const modal = document.getElementById('musicModal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

function hideMusicModal() {
    const modal = document.getElementById('musicModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function closeMusicModal() {
    hideMusicModal();
}

function selectSound(sound) {
    playAmbientSound(sound);
    hideMusicModal();
}

// Play bell sound notification
function playBellSound() {
    const bellSound = document.getElementById('bellSound');
    if (bellSound) {
        bellSound.currentTime = 0; // Reset to start
        bellSound.play().catch(err => console.log('Bell sound play error:', err));
    }
}

function completeSession() {
    pauseTimer();
    playBellSound();

    const timerLabel = document.getElementById('timerLabel');

    if (isWorkSession) {
        sessionCount++;
        completedPomodoros++;
        updateTodayCount();
        saveData();

        const breakDuration = parseInt(document.getElementById('breakDuration').value) || 5;
        timeLeft = breakDuration * 60;
        isWorkSession = false;
        if (timerLabel) timerLabel.textContent = 'Break';
        showSessionNotification('Break time — relax for a few minutes');
    } else {
        const workDuration = parseInt(document.getElementById('workDuration').value) || 25;
        timeLeft = workDuration * 60;
        isWorkSession = true;
        if (timerLabel) timerLabel.textContent = 'Work Session';
        showSessionNotification('Work time — focus!');
    }

    updateDisplay();
    // automatically start the next session
    startTimer();
}

// show a small in-page notice and attempt browser notification
function showSessionNotification(message) {
    // Try Web Notification API
    if (window.Notification) {
        if (Notification.permission === 'granted') {
            new Notification('Pomodoro', { body: message });
        } else if (Notification.permission !== 'denied') {
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    new Notification('Pomodoro', { body: message });
                }
            });
        }
    }

    // in-page fallback notice
    const existing = document.querySelector('.session-notice');
    if (existing) existing.remove();
    const notice = document.createElement('div');
    notice.className = 'session-notice';
    notice.textContent = message;
    document.body.appendChild(notice);
    setTimeout(() => { notice.classList.add('visible'); }, 20);
    setTimeout(() => { notice.classList.remove('visible'); setTimeout(()=>notice.remove(),300); }, 4200);
}

function updateDisplay() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const timerDisplay = document.getElementById('TimerDisplay');
    if (timerDisplay) {
        timerDisplay.textContent = 
            `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
}

function updateTodayCount() {
    const today = new Date().toDateString();
    if (!weeklyData[today]) {
        weeklyData[today] = 0;
    }
    weeklyData[today]++;
}

function addTask() {
    const input = document.getElementById('taskInput');
    if (!input) return;
    const text = input.value.trim();
    
    if (text) {
        tasks.push({ id: Date.now(), text, completed: false });
        input.value = '';
        saveData();
        renderTasks();
    }
}

function toggleTask(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        saveData();
        renderTasks();
    }
}

function deleteTask(id) {
    tasks = tasks.filter(t => t.id !== id);
    saveData();
    renderTasks();
}

function renderTasks() {
    const pendingTasksDiv = document.getElementById('pendingTasks');
    const completedTasksDiv = document.getElementById('completedTasks');
    
    if (!pendingTasksDiv || !completedTasksDiv) return;
    
    // Separate tasks into pending and completed
    const pendingTasks = tasks.filter(t => !t.completed);
    const completedTasks = tasks.filter(t => t.completed);
    
    // Render pending tasks
    pendingTasksDiv.innerHTML = pendingTasks.length === 0 ? 
        '<div class="no-tasks">No pending tasks</div>' :
        pendingTasks.map(task => `
            <div class="task-item" draggable="true" data-id="${task.id}" ondragstart="handleDragStart(event)" ondragend="handleDragEnd(event)" ondragover="handleDragOver(event)" ondrop="handleDrop(event)">
                <input type="checkbox" ${task.completed ? 'checked' : ''} 
                       onchange="toggleTask(${task.id})">
                <span>${task.text}</span>
                <button onclick="deleteTask(${task.id})">Delete</button>
            </div>
        `).join('');
    
    // Render completed tasks
    completedTasksDiv.innerHTML = completedTasks.length === 0 ? 
        '<div class="no-tasks">No completed tasks</div>' :
        completedTasks.map(task => `
            <div class="task-item completed" draggable="true" data-id="${task.id}" ondragstart="handleDragStart(event)" ondragend="handleDragEnd(event)" ondragover="handleDragOver(event)" ondrop="handleDrop(event)">
                <input type="checkbox" ${task.completed ? 'checked' : ''} 
                       onchange="toggleTask(${task.id})">
                <span>${task.text}</span>
                <button onclick="deleteTask(${task.id})">Delete</button>
            </div>
        `).join('');
}

// Drag & drop handlers for reordering tasks
let _dragSrcId = null;

function handleDragStart(e) {
    const el = e.currentTarget;
    _dragSrcId = el.dataset && el.dataset.id ? el.dataset.id : null;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', _dragSrcId); } catch (err) {}
    el.classList.add('dragging');
}

function handleDragEnd(e) {
    document.querySelectorAll('.task-item.dragging').forEach(el => el.classList.remove('dragging'));
    document.querySelectorAll('.task-item.drag-over').forEach(el => el.classList.remove('drag-over'));
}

function handleDragOver(e) {
    e.preventDefault();
    const target = e.currentTarget;
    target.classList.add('drag-over');
    e.dataTransfer.dropEffect = 'move';
}

function handleDrop(e) {
    e.preventDefault();
    const target = e.currentTarget;
    const targetId = target.dataset && target.dataset.id ? target.dataset.id : null;
    const draggedId = _dragSrcId || (e.dataTransfer.getData && e.dataTransfer.getData('text/plain'));
    if (!draggedId || !targetId || draggedId === targetId) return;

    const draggedIndex = tasks.findIndex(t => String(t.id) === String(draggedId));
    const targetIndex = tasks.findIndex(t => String(t.id) === String(targetId));
    if (draggedIndex === -1 || targetIndex === -1) return;

    const [moved] = tasks.splice(draggedIndex, 1);
    // recompute target index because array mutated if draggedIndex < targetIndex
    const newTargetIndex = tasks.findIndex(t => String(t.id) === String(targetId));
    tasks.splice(newTargetIndex, 0, moved);

    saveData();
    renderTasks();
}

function renderHeatmap() {
    const heatmapGrid = document.getElementById('heatmapGrid');
    if (!heatmapGrid) return;
    
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const today = new Date();
    
    heatmapGrid.innerHTML = '';
    
    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateStr = date.toDateString();
        const count = weeklyData[dateStr] || 0;
        
        const intensity = count === 0 ? 0 : Math.min(Math.ceil(count / 2), 5);
        
        const dayDiv = document.createElement('div');
        dayDiv.className = 'heatmap-day';
        dayDiv.setAttribute('data-intensity', intensity);
        dayDiv.innerHTML = `
            <div class="heatmap-day-label">${days[date.getDay()]}</div>
            <div class="heatmap-day-value">${count}</div>
        `;
        
        heatmapGrid.appendChild(dayDiv);
    }
}

function playAmbientSound(sound) {
    if (soundSource) {
        soundSource.stop();
        soundSource = null;
    }

    if (sound === 'none') return;

    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        gainNode = audioContext.createGain();
        gainNode.gain.value = 0.3;
        gainNode.connect(audioContext.destination);
    }

    // Create oscillators for different sounds
    if (sound === 'whitenoise') {
        const bufferSize = 2 * audioContext.sampleRate;
        const noiseBuffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        soundSource = audioContext.createBufferSource();
        soundSource.buffer = noiseBuffer;
        soundSource.loop = true;
        soundSource.connect(gainNode);
        soundSource.start();
    } else {
        // Simplified ambient sounds using oscillators
        soundSource = audioContext.createOscillator();
        const filter = audioContext.createBiquadFilter();
        
        if (sound === 'rain') {
            soundSource.type = 'sawtooth';
            soundSource.frequency.value = 100;
            filter.type = 'lowpass';
            filter.frequency.value = 800;
        } else if (sound === 'cafe') {
            soundSource.type = 'sine';
            soundSource.frequency.value = 200;
            filter.type = 'bandpass';
            filter.frequency.value = 1000;
        }
        
        soundSource.connect(filter);
        filter.connect(gainNode);
        soundSource.start();
    }
}

function loadData() {
    const saved = localStorage.getItem('pomodoroData');
    if (saved) {
        const data = JSON.parse(saved);
        tasks = data.tasks || [];
        weeklyData = data.weeklyData || {};
        completedPomodoros = data.totalPomodoros || 0;
        // restore durations if present
        const workEl = document.getElementById('workDuration');
        const breakEl = document.getElementById('breakDuration');
        const work = data.workDuration || null;
        const brk = data.breakDuration || null;
        if (workEl && work) workEl.value = work;
        if (breakEl && brk) breakEl.value = brk;
        // set initial timeLeft based on loaded work duration
        const initialWork = parseInt((workEl && workEl.value) || 25, 10) || 25;
        timeLeft = initialWork * 60;
    }
}

function saveData() {
    const workEl = document.getElementById('workDuration');
    const breakEl = document.getElementById('breakDuration');
    const work = workEl ? parseInt(workEl.value, 10) : 25;
    const brk = breakEl ? parseInt(breakEl.value, 10) : 5;
    localStorage.setItem('pomodoroData', JSON.stringify({
        tasks,
        weeklyData,
        totalPomodoros: completedPomodoros,
        workDuration: work,
        breakDuration: brk
    }));
}

// Start the app
init();
