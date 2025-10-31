// PWA - Service Worker Registration
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        registerServiceWorker();
        setupPWAInstallPrompt();
        checkForUpdates();
    });
}

// Register Service Worker
async function registerServiceWorker() {
    try {
        const registration = await navigator.serviceWorker.register('/service-worker.js', {
            scope: '/'
        });
        
        console.log('[PWA] Service Worker registered:', registration.scope);
        
        // Check for updates
        registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            console.log('[PWA] New Service Worker found');
            
            newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    // New version available
                    showUpdateNotification();
                }
            });
        });
        
        // Listen for messages from service worker
        navigator.serviceWorker.addEventListener('message', (event) => {
            handleServiceWorkerMessage(event.data);
        });
        
    } catch (error) {
        console.error('[PWA] Service Worker registration failed:', error);
    }
}

// Handle service worker messages
function handleServiceWorkerMessage(data) {
    console.log('[PWA] Message from SW:', data);
    
    if (data.type === 'SYNC_TASKS') {
        toast.success('📡 Tasks synced successfully!');
    }
    
    if (data.type === 'SYNC_COURSES') {
        toast.success('📡 Courses synced successfully!');
    }
    
    if (data.type === 'SYNC_SCHEDULE') {
        toast.success('📡 Schedule synced successfully!');
    }
    
    // Handle notification actions
    if (data.type === 'COMPLETE_TASK' && data.taskId) {
        toggleTask(data.taskId);
        toast.success('✅ Task marked as complete from notification!');
        // Stop repeating sound
        if (typeof notificationManager !== 'undefined') {
            notificationManager.stopAllRepeatingSounds();
        }
    }
    
    if (data.type === 'SNOOZE_NOTIFICATION' && data.taskId) {
        if (typeof notificationManager !== 'undefined') {
            notificationManager.snoozeNotification(data.taskId, data.minutes || 15);
            // Stop repeating sound
            notificationManager.stopAllRepeatingSounds();
        }
    }
    
    if (data.type === 'FOCUS_TASK' && data.taskId) {
        // Stop repeating sound
        if (typeof notificationManager !== 'undefined') {
            notificationManager.stopAllRepeatingSounds();
        }
        // Scroll to and highlight the task
        const taskElement = document.querySelector(`[data-task-id="${data.taskId}"]`);
        if (taskElement) {
            taskElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
            taskElement.style.animation = 'highlight 2s ease-in-out';
            setTimeout(() => {
                taskElement.style.animation = '';
            }, 2000);
        }
    }
    
    // Stop sound when notification is dismissed
    if (data.type === 'NOTIFICATION_DISMISSED') {
        if (typeof notificationManager !== 'undefined') {
            notificationManager.stopAllRepeatingSounds();
        }
    }
}

// Show update notification
function showUpdateNotification() {
    const updateBanner = document.createElement('div');
    updateBanner.className = 'update-banner';
    updateBanner.innerHTML = `
        <div class="update-content">
            <span class="update-icon">🚀</span>
            <div class="update-text">
                <strong>New version available!</strong>
                <p>Click to update and get the latest features</p>
            </div>
            <button class="btn-update" onclick="updateApp()">Update Now</button>
            <button class="btn-dismiss" onclick="this.parentElement.parentElement.remove()">×</button>
        </div>
    `;
    document.body.appendChild(updateBanner);
}

// Update app
function updateApp() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then((registration) => {
            if (registration && registration.waiting) {
                registration.waiting.postMessage({ type: 'SKIP_WAITING' });
                window.location.reload();
            }
        });
    }
}

// ========================
// Profile Picture Functions
// ========================

/**
 * Get the saved profile picture URL
 */
function getProfilePicture() {
    let profilePhoto = localStorage.getItem('profilePhoto');
    
    // Sync: If profilePhoto doesn't exist, check studentPlannerUser
    if (!profilePhoto) {
        const userData = localStorage.getItem('studentPlannerUser');
        if (userData) {
            const parsedUserData = JSON.parse(userData);
            if (parsedUserData.photoData) {
                profilePhoto = parsedUserData.photoData;
                // Sync it to profilePhoto for consistency
                localStorage.setItem('profilePhoto', profilePhoto);
            }
        }
    }
    
    return profilePhoto || null;
}

/**
 * Save profile picture to localStorage
 */
function saveProfilePicture(imageData) {
    localStorage.setItem('profilePhoto', imageData);
    
    // Also sync to studentPlannerUser for consistency
    const userData = localStorage.getItem('studentPlannerUser');
    if (userData) {
        const parsedUserData = JSON.parse(userData);
        parsedUserData.photoData = imageData;
        localStorage.setItem('studentPlannerUser', JSON.stringify(parsedUserData));
    }
    
    window.dispatchEvent(new Event('profilePhotoUpdated'));
}

/**
 * Remove profile picture
 */
function removeProfilePicture() {
    localStorage.removeItem('profilePhoto');
    
    // Also remove from studentPlannerUser
    const userData = localStorage.getItem('studentPlannerUser');
    if (userData) {
        const parsedUserData = JSON.parse(userData);
        parsedUserData.photoData = null;
        localStorage.setItem('studentPlannerUser', JSON.stringify(parsedUserData));
    }
    
    window.dispatchEvent(new Event('profilePhotoUpdated'));
}

/**
 * Display profile picture in any element
 * @param {string} elementId - ID of the element to display photo in
 * @param {object} options - Display options (size, borderRadius, etc.)
 */
function displayProfilePicture(elementId, options = {}) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const profilePhoto = getProfilePicture();
    const size = options.size || '40px';
    const borderRadius = options.borderRadius || '50%';
    const defaultBg = options.defaultBg || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
    const defaultIcon = options.defaultIcon || '👤';
    
    if (profilePhoto) {
        element.innerHTML = `<img src="${profilePhoto}" alt="Profile" style="width: ${size}; height: ${size}; object-fit: cover; border-radius: ${borderRadius}; border: 2px solid rgba(255,255,255,0.1);">`;
    } else {
        element.innerHTML = `<div style="width: ${size}; height: ${size}; background: ${defaultBg}; border-radius: ${borderRadius}; display: flex; align-items: center; justify-content: center; font-size: calc(${size} * 0.5); border: 2px solid rgba(255,255,255,0.1);">${defaultIcon}</div>`;
    }
}

// ========================
// End Profile Picture Functions
// ========================

// Check for updates periodically
function checkForUpdates() {
    if ('serviceWorker' in navigator) {
        setInterval(() => {
            navigator.serviceWorker.getRegistration().then((registration) => {
                if (registration) {
                    registration.update();
                }
            });
        }, 60000 * 60); // Check every hour
    }
}

// PWA Install Prompt
let deferredPrompt;
let installPromptShown = false;

function setupPWAInstallPrompt() {
    // Check if already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
        console.log('[PWA] App is running in standalone mode');
        hideInstallPrompt();
        return;
    }
    
    // Listen for beforeinstallprompt event
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        
        // Show install prompt after 30 seconds (if not shown before)
        const installPromptDismissed = localStorage.getItem('pwaInstallPromptDismissed');
        if (!installPromptDismissed && !installPromptShown) {
            setTimeout(() => {
                showInstallPrompt();
            }, 30000);
        }
    });
    
    // Listen for app installed event
    window.addEventListener('appinstalled', () => {
        console.log('[PWA] App installed successfully');
        toast.success('🎉 App installed! You can now use it offline.');
        hideInstallPrompt();
        deferredPrompt = null;
    });
}

// Show install prompt
function showInstallPrompt() {
    if (!deferredPrompt || installPromptShown) return;
    
    installPromptShown = true;
    
    const installBanner = document.createElement('div');
    installBanner.id = 'pwaInstallBanner';
    installBanner.className = 'pwa-install-banner';
    installBanner.innerHTML = `
        <div class="install-content">
            <div class="install-icon">📱</div>
            <div class="install-text">
                <strong>Install Daylist</strong>
                <p>Get quick access and work offline!</p>
            </div>
            <div class="install-actions">
                <button class="btn-install" onclick="installPWA()">Install</button>
                <button class="btn-dismiss-install" onclick="dismissInstallPrompt()">Not Now</button>
            </div>
        </div>
    `;
    document.body.appendChild(installBanner);
    
    // Animate in
    setTimeout(() => {
        installBanner.classList.add('show');
    }, 100);
}

// Install PWA
async function installPWA() {
    if (!deferredPrompt) return;
    
    // Show the install prompt
    deferredPrompt.prompt();
    
    // Wait for the user to respond
    const { outcome } = await deferredPrompt.userChoice;
    console.log('[PWA] User response:', outcome);
    
    if (outcome === 'accepted') {
        toast.success('🎉 Thanks for installing!');
    }
    
    hideInstallPrompt();
    deferredPrompt = null;
}

// Dismiss install prompt
function dismissInstallPrompt() {
    localStorage.setItem('pwaInstallPromptDismissed', 'true');
    hideInstallPrompt();
}

// Hide install prompt
function hideInstallPrompt() {
    const banner = document.getElementById('pwaInstallBanner');
    if (banner) {
        banner.classList.remove('show');
        setTimeout(() => banner.remove(), 300);
    }
}

// Background Sync - Register sync when offline changes are made
function registerBackgroundSync(tag) {
    if ('serviceWorker' in navigator && 'sync' in ServiceWorkerRegistration.prototype) {
        navigator.serviceWorker.ready.then((registration) => {
            return registration.sync.register(tag);
        }).then(() => {
            console.log('[PWA] Background sync registered:', tag);
        }).catch((error) => {
            console.error('[PWA] Background sync registration failed:', error);
        });
    }
}

// Connection status
let isOnline = navigator.onLine;

window.addEventListener('online', () => {
    isOnline = true;
    console.log('[PWA] Connection restored');
    toast.success('📡 You\'re back online!');
    
    // Trigger background sync
    registerBackgroundSync('sync-tasks');
    registerBackgroundSync('sync-courses');
    registerBackgroundSync('sync-schedule');
});

window.addEventListener('offline', () => {
    isOnline = false;
    console.log('[PWA] Connection lost');
    toast.warning('📡 You\'re offline. Changes will sync when reconnected.');
});

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeUser();
    initializeApp();
    startRealtimeClock(); // Start the real-time clock
});

// User Management
function initializeUser() {
    const userData = getUserData();
    
    // Check if user exists, if not show onboarding
    if (!userData.name || !userData.onboardingComplete) {
        showOnboardingModal();
    } else {
        updateUserDisplay();
        loadUserPhoto();
    }
}

function getUserData() {
    const userData = localStorage.getItem('studentPlannerUser');
    return userData ? JSON.parse(userData) : { name: '', idNo: '2024', photoData: null, onboardingComplete: false };
}

function saveUserData(name, idNo, photoData = null) {
    const userData = {
        name: name,
        idNo: idNo || '2024',
        photoData: photoData,
        onboardingComplete: true,
        createdAt: new Date().toISOString()
    };
    localStorage.setItem('studentPlannerUser', JSON.stringify(userData));
    
    // Sync profile picture to settings
    if (photoData) {
        saveProfilePicture(photoData);
    }
    
    updateUserDisplay();
    loadUserPhoto();
}

function showOnboardingModal() {
    const modal = document.getElementById('onboardingModal');
    if (!modal) return;
    
    modal.classList.add('active');
    modal.style.display = 'flex';
    
    // Setup photo upload
    setupPhotoUpload();
    
    // Setup validation error modal
    const validationErrorModal = document.getElementById('validationErrorModal');
    const closeValidationErrorBtn = document.getElementById('closeValidationErrorBtn');
    
    if (closeValidationErrorBtn) {
        closeValidationErrorBtn.addEventListener('click', () => {
            validationErrorModal.style.display = 'none';
        });
    }
    
    if (validationErrorModal) {
        validationErrorModal.addEventListener('click', (e) => {
            if (e.target === validationErrorModal) {
                validationErrorModal.style.display = 'none';
            }
        });
    }
    
    // Function to show validation error
    function showValidationError(message) {
        const errorMessage = document.getElementById('validationErrorMessage');
        if (errorMessage) {
            errorMessage.textContent = message;
        }
        if (validationErrorModal) {
            validationErrorModal.style.display = 'flex';
        }
    }
    
    // Function to validate student ID
    function isValidStudentId(id) {
        // Count hyphens
        const hyphenCount = (id.match(/-/g) || []).length;
        
        // Check if hyphen count is valid (must be 0 or exactly 2)
        if (hyphenCount !== 0 && hyphenCount !== 2) {
            return { valid: false, message: 'Student ID must be either numbers only, or numbers with exactly 2 hyphens (-).' };
        }
        
        // Check if contains only numbers and hyphens
        const validPattern = /^[0-9-]+$/;
        if (!validPattern.test(id)) {
            return { valid: false, message: 'Student ID can only contain numbers (0-9) and hyphens (-).' };
        }
        
        return { valid: true };
    }
    
    // Setup get started button
    const btnGetStarted = document.getElementById('btnGetStarted');
    const nameInput = document.getElementById('onboardingName');
    
    if (btnGetStarted) {
        btnGetStarted.addEventListener('click', () => {
            const name = nameInput.value.trim();
            
            if (!name) {
                toast.error('Please enter your name');
                nameInput.focus();
                return;
            }
            
            // Get photo data if uploaded
            const photoPreview = document.getElementById('photoPreviewImg');
            const photoData = photoPreview.style.display !== 'none' ? photoPreview.src : null;
            
            // Save user data (without ID)
            saveUserData(name, '', photoData);
            console.log('User data saved:', name); // Debug log
            
            // Close modal
            modal.classList.remove('active');
            modal.style.display = 'none';
            
            // Show welcome toast
            setTimeout(() => {
                toast.success(`Welcome, ${name}! Your planner is ready! 🎉`, {
                    title: 'Setup Complete',
                    duration: 4000
                });
            }, 300);
        });
    }
    
    // Allow Enter key to submit
    if (nameInput) {
        nameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                btnGetStarted.click();
            }
        });
    }
}

function setupPhotoUpload() {
    const uploadArea = document.getElementById('photoUploadArea');
    const fileInput = document.getElementById('userPhoto');
    const photoPreview = document.getElementById('photoPreviewImg');
    const photoPlaceholder = document.getElementById('photoPlaceholder');
    const changePhotoBtn = document.getElementById('changePhotoBtn');
    
    if (!uploadArea || !fileInput) return;
    
    // Click to upload
    uploadArea.addEventListener('click', () => {
        fileInput.click();
    });
    
    // Change photo button
    if (changePhotoBtn) {
        changePhotoBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            fileInput.click();
        });
    }
    
    // Handle file selection
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            handlePhotoUpload(file, photoPreview, photoPlaceholder, changePhotoBtn);
        }
    });
    
    // Drag and drop
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.style.transform = 'scale(1.05)';
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.style.transform = 'scale(1)';
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.style.transform = 'scale(1)';
        
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            handlePhotoUpload(file, photoPreview, photoPlaceholder, changePhotoBtn);
        } else {
            toast.error('Please upload an image file');
        }
    });
}

function handlePhotoUpload(file, previewImg, placeholder, changeBtn) {
    // Check file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be less than 5MB');
        return;
    }
    
    // Check file type or extension
    // Allow any image MIME or common image file extension
    const validExtensions = ['jpg','jpeg','png','gif','bmp','webp','svg','heic'];
    const extension = file.name.split('.').pop().toLowerCase();
    if (!file.type.startsWith('image/') && !validExtensions.includes(extension)) {
        toast.error('Please upload a valid image file (JPG, PNG, GIF, BMP, WEBP, SVG, or HEIC)');
        return;
    }
    
    // Read and display image
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImg.src = e.target.result;
        previewImg.style.display = 'block';
        placeholder.style.display = 'none';
        if (changeBtn) changeBtn.style.display = 'block';
        
        toast.success('Photo uploaded successfully! 📷');
    };
    reader.readAsDataURL(file);
}

function handleEditPhotoUpload(file, previewContainer) {
    // Check file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be less than 5MB');
        return;
    }
    
    // Check file type
    // Allow any image MIME or common image file extension
    const validExts = ['jpg','jpeg','png','gif','bmp','webp','svg','heic'];
    const ext = file.name.split('.').pop().toLowerCase();
    if (!file.type.startsWith('image/') && !validExts.includes(ext)) {
        toast.error('Please upload a valid image file (JPG, PNG, GIF, BMP, WEBP, SVG, or HEIC)');
        return;
    }
    
    // Read and display image
    const reader = new FileReader();
    reader.onload = (e) => {
        previewContainer.innerHTML = `<img src="${e.target.result}" style="width: 100%; height: 100%; object-fit: cover;">`;
        previewContainer.style.display = 'block';
        toast.success('Photo updated! 📷');
    };
    reader.readAsDataURL(file);
}

function loadUserPhoto() {
    const userData = getUserData();
    const cardPhoto = document.getElementById('cardPhoto');
    
    // Sync: If profilePhoto exists but userData doesn't have it, update userData
    const profilePhoto = localStorage.getItem('profilePhoto');
    if (profilePhoto && (!userData.photoData || userData.photoData !== profilePhoto)) {
        userData.photoData = profilePhoto;
        localStorage.setItem('studentPlannerUser', JSON.stringify(userData));
        console.log('🔄 Synced profilePhoto to studentPlannerUser');
    }
    
    if (cardPhoto) {
        if (userData.photoData) {
            cardPhoto.src = userData.photoData;
            cardPhoto.style.display = 'block';
        } else {
            // Show placeholder when no photo
            cardPhoto.src = '';
            cardPhoto.alt = 'No photo uploaded';
        }
    }
}

function updateUserDisplay() {
    const userData = getUserData();
    const userName = userData.name || 'Student';
    
    // Update greeting
    const greeting = document.getElementById('userGreeting');
    if (greeting) {
        greeting.textContent = `Hello, ${userName}`;
    }
    
    // Update ID card
    const cardName = document.getElementById('cardName');
    const cardSignature = document.getElementById('cardSignature');
    
    if (cardName) cardName.textContent = userName.toUpperCase();
    if (cardSignature) cardSignature.textContent = userName;
    
    // Update streak counter
    const streakElement = document.getElementById('homeStreakCounter');
    if (streakElement) {
        displayStreakCounter('homeStreakCounter');
    }
}

function startRealtimeClock() {
    function updateClock() {
        const now = new Date();
        
        // Format date and time
        const options = {
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        };
        const dateStr = now.toLocaleDateString('en-US', options);
        const timeStr = now.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
        
        const dateTimeStr = `${dateStr} ${timeStr}`;
        
        // Update card date/time
        const cardDateTime = document.getElementById('cardDateTime');
        if (cardDateTime) {
            cardDateTime.textContent = dateTimeStr;
        }
        
        // Update current date
        const currentDate = document.getElementById('currentDate');
        if (currentDate) {
            currentDate.textContent = dateStr;
        }
    }
    
    // Update immediately and then every second
    updateClock();
    setInterval(updateClock, 1000);
}

function initializeApp() {
    // Determine current page and ensure .html extension for Netlify pretty URLs
    let currentPage = window.location.pathname.split('/').pop() || 'index.html';
    if (!currentPage.includes('.html')) {
        currentPage = currentPage ? `${currentPage}.html` : 'index.html';
    }
    
    // Initialize based on current page
    if (currentPage === 'index.html' || currentPage === '') {
        initializeTodoPage();
    } else if (currentPage === 'courses.html') {
        initializeCoursesPage();
    } else if (currentPage === 'calendar.html') {
        initializeCalendarPage();
    } else if (currentPage === 'schedule.html') {
        initializeSchedulePage();
    } else if (currentPage === 'statistics.html') {
        initializeStatisticsPage();
    } else if (currentPage === 'settings.html') {
        initializeSettingsPage();
    }
    
    // Initialize global keyboard shortcuts
    initializeKeyboardShortcuts();
}

function initializeKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        // ESC to close modals
        if (e.key === 'Escape') {
            // Task modal
            const taskModal = document.getElementById('taskModal');
            if (taskModal && taskModal.classList.contains('active')) {
                const cancelBtn = document.getElementById('cancelBtn');
                if (cancelBtn) {
                    cancelBtn.click();
                    toast.info('Task modal closed', { duration: 1500 });
                }
                return;
            }
            
            // Event modal
            const eventModal = document.getElementById('eventModal');
            if (eventModal && (eventModal.classList.contains('active') || eventModal.style.display === 'flex')) {
                const cancelEventBtn = document.getElementById('cancelEventBtn');
                if (cancelEventBtn) {
                    cancelEventBtn.click();
                    toast.info('Event modal closed', { duration: 1500 });
                }
                return;
            }
            
            // Course modal
            const courseModal = document.getElementById('courseModal');
            if (courseModal && courseModal.style.display === 'flex') {
                const closeCourseModal = document.getElementById('closeCourseModal');
                if (closeCourseModal) {
                    closeCourseModal.click();
                    toast.info('Course modal closed', { duration: 1500 });
                }
                return;
            }
            
            // Class modal
            const addClassModal = document.getElementById('addClassModal');
            if (addClassModal && addClassModal.style.display === 'flex') {
                const closeClassModal = document.getElementById('closeClassModal');
                if (closeClassModal) {
                    closeClassModal.click();
                    toast.info('Class modal closed', { duration: 1500 });
                }
                return;
            }
            
            // Profile modal
            const profileModal = document.getElementById('profileModal');
            if (profileModal && profileModal.classList.contains('active')) {
                const cancelProfileBtn = document.getElementById('cancelProfileBtn');
                if (cancelProfileBtn) {
                    cancelProfileBtn.click();
                    toast.info('Profile modal closed', { duration: 1500 });
                }
                return;
            }
        }
        
        // Ctrl/Cmd + N - New Task (on home page)
        if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
            e.preventDefault();
            const addTaskBtn = document.getElementById('addTaskBtn');
            if (addTaskBtn) {
                addTaskBtn.click();
                toast.info('New task shortcut activated', { duration: 1500 });
            }
        }
        
        // Ctrl/Cmd + K - Toggle Dark Mode
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            if (window.darkMode) {
                darkMode.toggle();
                const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                toast.info(`${isDark ? 'Dark' : 'Light'} mode activated`, { duration: 1500 });
            }
        }
        
        // Ctrl/Cmd + / - Show keyboard shortcuts help
        if ((e.ctrlKey || e.metaKey) && e.key === '/') {
            e.preventDefault();
            showKeyboardShortcutsHelp();
        }
    });
}

function showKeyboardShortcutsHelp() {
    const shortcuts = `
        <div style="text-align: left; padding: 10px;">
            <h3 style="margin-bottom: 15px; color: var(--text-primary);">⌨️ Keyboard Shortcuts</h3>
            <div style="display: grid; gap: 10px; font-size: 14px;">
                <div><kbd style="background: var(--bg-tertiary); padding: 3px 8px; border-radius: 4px; font-family: monospace;">ESC</kbd> - Close modal</div>
                <div><kbd style="background: var(--bg-tertiary); padding: 3px 8px; border-radius: 4px; font-family: monospace;">Ctrl+N</kbd> - New task</div>
                <div><kbd style="background: var(--bg-tertiary); padding: 3px 8px; border-radius: 4px; font-family: monospace;">Ctrl+K</kbd> - Toggle dark mode</div>
                <div><kbd style="background: var(--bg-tertiary); padding: 3px 8px; border-radius: 4px; font-family: monospace;">Ctrl+/</kbd> - Show shortcuts</div>
                <div><kbd style="background: var(--bg-tertiary); padding: 3px 8px; border-radius: 4px; font-family: monospace;">Enter</kbd> - Submit form</div>
            </div>
            <p style="margin-top: 15px; font-size: 12px; color: var(--text-secondary);">💡 Use Cmd instead of Ctrl on Mac</p>
        </div>
    `;
    
    toast.info(shortcuts, {
        title: '',
        duration: 8000
    });
}

// ==================== TO-DO PAGE ====================
function initializeTodoPage() {
    const addTaskBtn = document.getElementById('addTaskBtn');
    const taskModal = document.getElementById('taskModal');
    const cancelBtn = document.getElementById('cancelBtn');
    const confirmAddBtn = document.getElementById('confirmAddBtn');
    const taskInput = document.getElementById('taskInput');
    const taskDate = document.getElementById('taskDate');
    const taskTime = document.getElementById('taskTime');
    const taskCourse = document.getElementById('taskCourse');
    const taskPriority = document.getElementById('taskPriority');
    const taskNotes = document.getElementById('taskNotes');
    const notesCharCount = document.getElementById('notesCharCount');
    const todoList = document.getElementById('todoList');
    const statusFilter = document.getElementById('status-filter');
    const editProfileBtn = document.getElementById('editProfileBtn');
    const profileModal = document.getElementById('profileModal');
    const cancelProfileBtn = document.getElementById('cancelProfileBtn');
    const confirmProfileBtn = document.getElementById('confirmProfileBtn');
    const taskSearch = document.getElementById('taskSearch');
    
    // Initialize Universal Time Picker
    initUniversalTimePicker();
    
    console.log('Task inputs initialized');
    const searchClear = document.getElementById('searchClear');
    
    if (!addTaskBtn) return;
    
    // Load courses into dropdown
    loadCoursesIntoDropdown();
    
    // Load tasks from localStorage
    loadTasks();
    
    // Set default date to today
    const today = new Date().toISOString().split('T')[0];
    if (taskDate) taskDate.value = today;
    
    // Character counter for notes
    if (taskNotes && notesCharCount) {
        taskNotes.addEventListener('input', () => {
            const count = taskNotes.value.length;
            notesCharCount.textContent = count;
            notesCharCount.parentElement.classList.toggle('limit-reached', count >= 500);
        });
    }
    
    // Search functionality
    if (taskSearch) {
        taskSearch.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase();
            searchClear.style.display = searchTerm ? 'block' : 'none';
            filterTasks();
        });
    }
    
    if (searchClear) {
        searchClear.addEventListener('click', () => {
            taskSearch.value = '';
            searchClear.style.display = 'none';
            filterTasks();
        });
    }
    
    // Priority filter buttons
    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            filterTasks();
        });
    });
    
    // Edit profile button
    if (editProfileBtn) {
        editProfileBtn.addEventListener('click', () => {
            const userData = getUserData();
            document.getElementById('userName').value = userData.name || '';
            
            // Setup photo edit
            const userPhotoEdit = document.getElementById('userPhotoEdit');
            const editPhotoPreview = document.getElementById('editPhotoPreview');
            
            // Clear previous photo and reset file input
            if (userPhotoEdit) {
                userPhotoEdit.value = '';
            }
            
            if (editPhotoPreview) {
                if (userData.photoData) {
                    editPhotoPreview.innerHTML = `<img src="${userData.photoData}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 8px;">`;
                    editPhotoPreview.style.display = 'block';
                } else {
                    editPhotoPreview.innerHTML = '';
                    editPhotoPreview.style.display = 'none';
                }
            }
            
            // Remove any existing event listeners by cloning and replacing
            if (userPhotoEdit) {
                const newPhotoEdit = userPhotoEdit.cloneNode(true);
                userPhotoEdit.parentNode.replaceChild(newPhotoEdit, userPhotoEdit);
                
                // Add fresh event listener
                newPhotoEdit.addEventListener('change', (e) => {
                    const file = e.target.files[0];
                    if (file) {
                        handleEditPhotoUpload(file, editPhotoPreview);
                    }
                });
            }
            
            profileModal.classList.add('active');
        });
    }
    
    // Profile modal buttons
    if (cancelProfileBtn) {
        cancelProfileBtn.addEventListener('click', () => {
            profileModal.classList.remove('active');
        });
    }
    
    if (confirmProfileBtn) {
        confirmProfileBtn.addEventListener('click', () => {
            const name = document.getElementById('userName').value.trim();
            const editPhotoPreview = document.getElementById('editPhotoPreview');
            
            if (name) {
                // Get photo data if changed
                const photoData = editPhotoPreview && editPhotoPreview.querySelector('img') 
                    ? editPhotoPreview.querySelector('img').src 
                    : getUserData().photoData;
                
                saveUserData(name, '', photoData);
                profileModal.classList.remove('active');
                toast.success('Profile updated successfully!');
            } else {
                toast.error('Please enter your name');
            }
        });
    }

function handleEditPhotoUpload(file, previewContainer) {
    // Check file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be less than 5MB');
        return;
    }
    
    // Check file type
    // Allow any image MIME or common image file extension
    const validExts = ['jpg','jpeg','png','gif','bmp','webp','svg','heic'];
    const ext = file.name.split('.').pop().toLowerCase();
    if (!file.type.startsWith('image/') && !validExts.includes(ext)) {
        toast.error('Please upload a valid image file (JPG, PNG, GIF, BMP, WEBP, SVG, or HEIC)');
        return;
    }
    
    // Read and display image
    const reader = new FileReader();
    reader.onload = (e) => {
        previewContainer.innerHTML = `<img src="${e.target.result}" style="width: 100%; height: 100%; object-fit: cover;">`;
        previewContainer.style.display = 'block';
        toast.success('Photo updated! 📷');
    };
    reader.readAsDataURL(file);
}
    
    // Add task button
    addTaskBtn.addEventListener('click', () => {
        // Reset edit mode
        delete taskModal.dataset.editingTaskId;
        
        // Reset modal title and button
        const modalTitle = taskModal.querySelector('h2');
        const submitButton = taskModal.querySelector('button[type="submit"]');
        if (modalTitle) modalTitle.textContent = 'Add New Task';
        if (submitButton) submitButton.textContent = 'Add Task';
        
        taskModal.classList.add('active');
        taskInput.focus();
        // Reset form
        const today = new Date().toISOString().split('T')[0];
        if (taskDate) taskDate.value = today;
        if (taskPriority) taskPriority.value = 'none';
        if (taskNotes) {
            taskNotes.value = '';
            notesCharCount.textContent = '0';
        }
    });
    
    // Cancel button
    cancelBtn.addEventListener('click', () => {
        // Reset edit mode
        delete taskModal.dataset.editingTaskId;
        
        // Reset modal title and button
        const modalTitle = taskModal.querySelector('h2');
        const submitButton = taskModal.querySelector('button[type="submit"]');
        if (modalTitle) modalTitle.textContent = 'Add New Task';
        if (submitButton) submitButton.textContent = 'Add Task';
        
        taskModal.classList.remove('active');
        taskInput.value = '';
        taskDate.value = '';
        taskTime.value = '';
        if (taskCourse) taskCourse.value = '';
        if (taskPriority) taskPriority.value = 'none';
        if (taskNotes) taskNotes.value = '';
    });
    
    // Confirm add button
    confirmAddBtn.addEventListener('click', () => {
        const text = taskInput.value.trim();
        const date = taskDate.value;
        const time = taskTime.value;
        const course = taskCourse.value;
        const priority = taskPriority ? taskPriority.value : 'none';
        const notes = taskNotes ? taskNotes.value.trim() : '';
        
        if (text && date) {
            addTask(text, date, time, course, priority, notes);
            
            // Reset form and close modal
            taskInput.value = '';
            taskDate.value = '';
            taskTime.value = '';
            if (taskCourse) taskCourse.value = '';
            if (taskPriority) taskPriority.value = 'none';
            if (taskNotes) taskNotes.value = '';
            
            // Reset modal title and button
            const modalTitle = taskModal.querySelector('h2');
            const submitButton = taskModal.querySelector('button[type="submit"]');
            if (modalTitle) modalTitle.textContent = 'Add New Task';
            if (submitButton) submitButton.textContent = 'Add Task';
            
            // Clear edit mode
            delete taskModal.dataset.editingTaskId;
            
            taskModal.classList.remove('active');
        } else if (!text) {
            toast.error('Please enter a task description');
        } else if (!date) {
            toast.error('Please select a date');
        }
    });
    
    // Enter key to add task
    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            confirmAddBtn.click();
        }
    });
    
    // Status filter
    if (statusFilter) {
        statusFilter.addEventListener('change', () => {
            loadTasks();
        });
    }
    
    // Close modal on background click
    taskModal.addEventListener('click', (e) => {
        if (e.target === taskModal) {
            cancelBtn.click();
        }
    });
    
    if (profileModal) {
        profileModal.addEventListener('click', (e) => {
            if (e.target === profileModal) {
                cancelProfileBtn.click();
            }
        });
    }
}

function loadCoursesIntoDropdown() {
    const taskCourse = document.getElementById('taskCourse');
    if (!taskCourse) return;
    
    const courses = getCourses();
    
    // Clear existing options except first
    taskCourse.innerHTML = '<option value="">No course</option>';
    
    // Add courses
    courses.forEach(course => {
        const option = document.createElement('option');
        option.value = course.id;
        option.textContent = course.name;
        taskCourse.appendChild(option);
    });
}

function updateCourseDropdown() {
    // Alias for loadCoursesIntoDropdown
    loadCoursesIntoDropdown();
}

function addTask(text, date, time, courseId, priority, notes) {
    const tasks = getTasks();
    const course = courseId ? getCourses().find(c => c.id == courseId) : null;
    
    // Check if we're in edit mode
    const taskModal = document.getElementById('taskModal');
    const editingTaskId = taskModal?.dataset.editingTaskId;
    
    if (editingTaskId) {
        // Edit existing task
        const taskIndex = tasks.findIndex(t => t.id == editingTaskId);
        if (taskIndex !== -1) {
            tasks[taskIndex] = {
                ...tasks[taskIndex],
                text: text,
                date: date,
                time: time || '',
                courseId: courseId || '',
                courseName: course ? course.name : '',
                courseColor: course ? course.color : '',
                priority: priority || 'none',
                notes: notes || '',
                updatedAt: new Date().toISOString()
            };
            saveTasks(tasks);
            loadTasks();
            
            // Clear edit mode
            delete taskModal.dataset.editingTaskId;
            
            toast.success('Task updated successfully! 🎉', {
                duration: 3000
            });
        }
    } else {
        // Add new task
        tasks.push({
            id: Date.now(),
            text: text,
            date: date,
            time: time || '',
            courseId: courseId || '',
            courseName: course ? course.name : '',
            courseColor: course ? course.color : '',
            priority: priority || 'none',
            notes: notes || '',
            completed: false,
            createdAt: new Date().toISOString(),
            order: tasks.length
        });
        saveTasks(tasks);
        loadTasks();
        
        toast.success('Task added successfully! 🎉', {
            duration: 3000
        });
    }
}

// Helper function to escape HTML to prevent XSS and syntax errors
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getTasks() {
    const tasks = localStorage.getItem('studentPlannerTasks');
    return tasks ? JSON.parse(tasks) : [];
}

function saveTasks(tasks) {
    localStorage.setItem('studentPlannerTasks', JSON.stringify(tasks));
}

function loadTasks() {
    const todoList = document.getElementById('todoList');
    const statusFilter = document.getElementById('status-filter');
    if (!todoList) return;
    
    let tasks = getTasks();
    const filterValue = statusFilter ? statusFilter.value : 'ongoing';
    
    // Apply status filter
    let filteredTasks = tasks;
    if (filterValue === 'ongoing') {
        filteredTasks = tasks.filter(task => !task.completed);
    } else if (filterValue === 'completed') {
        filteredTasks = tasks.filter(task => task.completed);
    }
    
    // Apply search and priority filter
    filteredTasks = applyCurrentFilters(filteredTasks);
    
    // Sort by priority first, then by date and time
    filteredTasks.sort((a, b) => {
        // Priority order
        const priorityOrder = { high: 0, medium: 1, low: 2, none: 3 };
        const priorityDiff = priorityOrder[a.priority || 'none'] - priorityOrder[b.priority || 'none'];
        if (priorityDiff !== 0) return priorityDiff;
        
        // Then by date and time
        const dateA = new Date(a.date + ' ' + (a.time || '00:00'));
        const dateB = new Date(b.date + ' ' + (b.time || '00:00'));
        return dateA - dateB;
    });
    
    if (filteredTasks.length === 0) {
        todoList.innerHTML = `
            <div class="empty-state">
                <div class="clipboard-icon">📋</div>
                <p>No tasks to accomplish.</p>
            </div>
        `;
    } else {
        todoList.innerHTML = filteredTasks.map(task => {
            const taskDate = new Date(task.date);
            const formattedDate = taskDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            const formattedTime = task.time ? formatTime(task.time) : '';
            const priority = task.priority || 'none';
            const notes = task.notes || '';
            
            return `
                <div class="task-item ${task.completed ? 'completed' : ''}" data-task-id="${task.id}" draggable="true">
                    <span class="drag-handle">⋮⋮</span>
                    <div class="task-header">
                        <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} 
                               onchange="toggleTask('${task.id}')">
                        ${priority !== 'none' ? `<span class="priority-badge ${priority}"><span class="priority-indicator ${priority}"></span>${priority.toUpperCase()}</span>` : ''}
                        <div class="task-main-content">
                            <div class="task-title-row">
                                <span class="task-text" style="${task.completed ? 'text-decoration: line-through; color: #999;' : ''}">${escapeHtml(task.text)}</span>
                            </div>
                            <div class="task-meta">
                                <div class="task-datetime-display">
                                    <span>📅 ${formattedDate}</span>${formattedTime ? `<span> • 🕒 <strong>${formattedTime}</strong></span>` : ''}
                                </div>
                                ${task.courseName ? `<span class="task-course-badge" style="background-color: ${getCourseColorHex(task.courseColor)};">${escapeHtml(task.courseName)}</span>` : ''}
                            </div>
                        </div>
                    </div>
                    ${notes ? `
                        <div class="task-details">
                            <div class="task-notes">${escapeHtml(notes)}</div>
                            <div class="task-actions-expanded">
                                <button class="task-action-btn" onclick="editTask('${task.id}')">✏️ Edit</button>
                            </div>
                        </div>
                    ` : ''}
                    <button class="expand-toggle" onclick="toggleTaskExpand('${task.id}', event)">▼</button>
                    <button class="task-edit" onclick="editTask('${task.id}')">Edit</button>
                    <button class="task-delete" onclick="deleteTask('${task.id}')">Delete</button>
                </div>
            `;
        }).join('');
        
        // Add fade-in animation
        setTimeout(() => {
            const items = todoList.querySelectorAll('.task-item');
            items.forEach((item, index) => {
                item.style.animation = 'fadeInUp 0.4s ease-out';
                item.style.animationDelay = `${index * 0.05}s`;
                item.style.animationFillMode = 'both';
            });
        }, 10);
    }
}

function applyCurrentFilters(tasks) {
    const searchInput = document.getElementById('taskSearch');
    const activeFilterBtn = document.querySelector('.filter-btn.active');
    
    let filtered = tasks;
    
    // Search filter
    if (searchInput && searchInput.value.trim()) {
        const searchTerm = searchInput.value.toLowerCase().trim();
        filtered = filtered.filter(task => 
            task.text.toLowerCase().includes(searchTerm) ||
            (task.notes && task.notes.toLowerCase().includes(searchTerm)) ||
            (task.courseName && task.courseName.toLowerCase().includes(searchTerm))
        );
    }
    
    // Priority filter
    if (activeFilterBtn) {
        const priorityFilter = activeFilterBtn.dataset.filter;
        if (priorityFilter !== 'all') {
            filtered = filtered.filter(task => task.priority === priorityFilter);
        }
    }
    
    return filtered;
}

function filterTasks() {
    loadTasks();
}

function toggleTaskExpand(taskId, event) {
    event.stopPropagation();
    const taskItem = document.querySelector(`[data-task-id="${taskId}"]`);
    if (taskItem) {
        taskItem.classList.toggle('expanded');
    }
}

function editTask(taskId) {
    const tasks = getTasks(); // Use getTasks() function instead of direct localStorage access
    // Convert taskId to string for comparison since IDs might be stored as strings
    const taskIdStr = String(taskId);
    const task = tasks.find(t => String(t.id) === taskIdStr);
    
    if (!task) {
        console.error('Task not found. Looking for ID:', taskId, 'Type:', typeof taskId, 'Available tasks:', tasks);
        toast.error('Task not found!');
        return;
    }
    
    // Populate the modal with existing task data
    document.getElementById('taskInput').value = task.text;
    document.getElementById('taskDate').value = task.date;
    document.getElementById('taskTime').value = task.time || '';
    document.getElementById('taskCourse').value = task.courseId || '';
    document.getElementById('taskPriority').value = task.priority || 'none';
    document.getElementById('taskNotes').value = task.notes || '';
    
    // Update character counter for notes
    const charCount = document.getElementById('notesCharCount');
    if (charCount) {
        charCount.textContent = (task.notes || '').length;
    }
    
    // Change modal title and button text
    const modalTitle = document.querySelector('#taskModal h2');
    const addButton = document.querySelector('#taskModal button[type="submit"]');
    
    if (modalTitle) modalTitle.textContent = 'Edit Task';
    if (addButton) addButton.textContent = 'Update Task';
    
    // Store the task ID being edited
    document.getElementById('taskModal').dataset.editingTaskId = taskId;
    
    // Show the modal using classList (consistent with add task)
    const taskModal = document.getElementById('taskModal');
    taskModal.classList.add('active');
    
    // Focus on the task input
    const taskInput = document.getElementById('taskInput');
    if (taskInput) taskInput.focus();
    
    toast.info('Edit mode activated', {
        duration: 2000
    });
}

function formatTime(timeStr) {
    if (!timeStr) return '';
    
    // Check if it's a time range (e.g., "06:00-07:00")
    if (timeStr.includes('-')) {
        const [startTime, endTime] = timeStr.split('-');
        const formattedStart = formatSingleTime(startTime);
        const formattedEnd = formatSingleTime(endTime);
        
        // If both are AM or both are PM, only show AM/PM on the end time
        const startAMPM = formattedStart.endsWith('AM') ? 'AM' : 'PM';
        const endAMPM = formattedEnd.endsWith('AM') ? 'AM' : 'PM';
        
        if (startAMPM === endAMPM) {
            // Same period - show "6:00 - 7:00am"
            const startWithoutAMPM = formattedStart.replace(/\s*(AM|PM)/, '');
            return `${startWithoutAMPM} - ${formattedEnd.toLowerCase()}`;
        } else {
            // Different periods - show "11:00am - 1:00pm"
            return `${formattedStart.toLowerCase()} - ${formattedEnd.toLowerCase()}`;
        }
    }
    
    // Single time
    return formatSingleTime(timeStr);
}

function formatSingleTime(timeStr) {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.trim().split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes}${ampm}`;
}

function getCourseColorHex(colorName) {
    const colorMap = {
        'purple': '#e1d5e7',
        'pink': '#ffd1dc',
        'light-pink': '#ffb6c1',
        'orange': '#ffd580',
        'blue': '#add8e6',
        'teal': '#b0e0e6',
        'green': '#c1f0c1',
        'yellow': '#fff4a3',
        'gray': '#d3d3d3',
        'light-gray': '#e8e8e8',
        'lavender': '#dcd0ff'
    };
    return colorMap[colorName] || '#e0e0e0';
}

function toggleTask(taskId) {
    const tasks = getTasks();
    const task = tasks.find(t => String(t.id) === String(taskId));
    if (task) {
        const wasCompleted = task.completed;
        task.completed = !task.completed;
        
        // Add or update completion timestamp
        if (task.completed) {
            task.completedDate = new Date().toISOString();
            
            // Update streak in real-time
            const streakData = updateStreakOnTaskComplete();
            
            // Show completion message with streak only on first task of the day
            if (streakData.isFirstTaskToday && streakData.currentStreak > 0) {
                toast.success(`Task completed! 🎉 (${streakData.currentStreak} day streak 🔥)`, {
                    duration: 3000
                });
            } else {
                toast.success('Task completed! 🎉', {
                    duration: 2000
                });
            }
            
            // Update streak display if on home page
            displayStreakCounter('homeStreakCounter');
        } else {
            // Task uncompleted - check streak
            task.completedDate = null;
            checkStreakOnUncomplete();
            
            toast.info('Task marked as ongoing');
            displayStreakCounter('homeStreakCounter');
        }
        
        saveTasks(tasks);
        loadTasks();
    }
}

function deleteTask(taskId) {
    const tasks = getTasks();
    const task = tasks.find(t => String(t.id) === String(taskId));
    if (!task) return;
    
    const filteredTasks = tasks.filter(t => String(t.id) !== String(taskId));
    saveTasks(filteredTasks);
    loadTasks();
    
    // Show toast with undo
    toast.warning('Task deleted', {
        action: 'Undo',
        duration: 5000,
        onAction: () => {
            const currentTasks = getTasks();
            currentTasks.push(task);
            saveTasks(currentTasks);
            loadTasks();
            toast.success('Task restored!');
        }
    });
}

// ==================== COURSES PAGE ====================
function initializeCoursesPage() {
    console.log('Initializing Courses Page');
    const addCourseBtn = document.getElementById('addCourseBtn');
    const courseModal = document.getElementById('courseModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const confirmAddCourseBtn = document.getElementById('confirmAddCourseBtn');
    const courseInput = document.getElementById('courseInput');
    const courseSearch = document.getElementById('courseSearch');
    const coursesGrid = document.getElementById('coursesGrid');
    
    console.log('Add Course Button:', addCourseBtn);
    console.log('Course Modal:', courseModal);
    
    if (!addCourseBtn) return;
    
    let selectedColor = '#FFE37D';
    let startPeriod = 'AM';
    let endPeriod = 'AM';
    
    // Load saved courses
    loadCourses();
    
    // Tab switching
    const tabBtns = document.querySelectorAll('.tab-btn');
    const courseTab = document.getElementById('courseTab');
    const eventTab = document.getElementById('eventTab');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            if (btn.dataset.tab === 'course') {
                courseTab.style.display = 'block';
                eventTab.style.display = 'none';
            } else {
                courseTab.style.display = 'none';
                eventTab.style.display = 'block';
            }
        });
    });
    
    // Color picker
    const colorPickerBtn = document.getElementById('colorPickerBtn');
    const colorPickerDropdown = document.getElementById('colorPickerDropdown');
    const colorPreview = document.getElementById('colorPreview');
    const colorHex = document.getElementById('colorHex');
    const colorOptions = document.querySelectorAll('.color-picker-dropdown .color-option');
    
    if (!colorPickerBtn || !colorPickerDropdown || !colorPreview || !colorHex) {
        console.error('Color picker elements not found');
        return;
    }
    
    // Set initial color
    colorPreview.style.backgroundColor = selectedColor;
    colorHex.textContent = selectedColor;
    
    colorPickerBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        colorPickerDropdown.classList.toggle('active');
    });
    
    colorOptions.forEach(option => {
        option.addEventListener('click', () => {
            colorOptions.forEach(opt => opt.classList.remove('selected'));
            option.classList.add('selected');
            selectedColor = option.dataset.color;
            colorPreview.style.backgroundColor = selectedColor;
            colorHex.textContent = selectedColor;
            colorPickerDropdown.classList.remove('active');
        });
    });
    
    // Close color picker when clicking outside
    document.addEventListener('click', (e) => {
        if (!colorPickerBtn.contains(e.target) && !colorPickerDropdown.contains(e.target)) {
            colorPickerDropdown.classList.remove('active');
        }
    });
    
    // AM/PM button handlers
    const amPmBtns = document.querySelectorAll('.am-pm-btn');
    amPmBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const parent = btn.closest('.time-picker');
            const siblings = parent.querySelectorAll('.am-pm-btn');
            siblings.forEach(s => s.classList.remove('active'));
            btn.classList.add('active');
            
            // Track period
            const isStart = parent.closest('.time-input-group').querySelector('label').textContent.includes('Start');
            if (isStart) {
                startPeriod = btn.dataset.period;
            } else {
                endPeriod = btn.dataset.period;
            }
        });
    });
    
    // Number input validation for time inputs (now text type)
    const timeInputs = document.querySelectorAll('.time-input');
    timeInputs.forEach(input => {
        // Only allow numbers
        input.addEventListener('input', (e) => {
            let value = input.value.replace(/[^0-9]/g, '');
            
            // Validation based on input id
            if (input.id.includes('Hour')) {
                // Hours: 1-12
                if (value && parseInt(value) > 12) value = '12';
                if (value && parseInt(value) < 1) value = '1';
            } else if (input.id.includes('Minute')) {
                // Minutes: 0-59
                if (value && parseInt(value) > 59) value = '59';
            }
            
            input.value = value;
        });
        
        // Pad minutes with zero when user leaves the field
        input.addEventListener('blur', () => {
            if (input.id.includes('Minute') && input.value.length === 1) {
                input.value = input.value.padStart(2, '0');
            }
        });
    });

    // Add Another Meeting Time functionality
    let meetingTimeCount = 1;
    const addAnotherMeetingBtn = document.getElementById('addAnotherMeetingBtn');
    const meetingTimesContainer = document.getElementById('meetingTimesContainer');
    
    if (addAnotherMeetingBtn && meetingTimesContainer) {
        addAnotherMeetingBtn.addEventListener('click', () => {
            meetingTimeCount++;
            
            const newMeetingSection = document.createElement('div');
            newMeetingSection.className = 'meeting-section';
            newMeetingSection.innerHTML = `
                <div class="meeting-header">
                    Meeting Time ${meetingTimeCount}
                    <button type="button" class="remove-meeting-btn" onclick="this.closest('.meeting-section').remove()">✕</button>
                </div>
                
                <div class="days-selector">
                    <label class="day-checkbox">
                        <input type="checkbox" value="Mon">
                        <span>Mon</span>
                    </label>
                    <label class="day-checkbox">
                        <input type="checkbox" value="Tue">
                        <span>Tue</span>
                    </label>
                    <label class="day-checkbox">
                        <input type="checkbox" value="Wed">
                        <span>Wed</span>
                    </label>
                    <label class="day-checkbox">
                        <input type="checkbox" value="Thu">
                        <span>Thu</span>
                    </label>
                    <label class="day-checkbox">
                        <input type="checkbox" value="Fri">
                        <span>Fri</span>
                    </label>
                    <label class="day-checkbox">
                        <input type="checkbox" value="Sat">
                        <span>Sat</span>
                    </label>
                    <label class="day-checkbox">
                        <input type="checkbox" value="Sun">
                        <span>Sun</span>
                    </label>
                </div>
                
                <div class="time-inputs">
                    <div class="time-input-group">
                        <label>Start Time</label>
                        <div class="time-picker">
                            <input type="number" min="1" max="12" value="12" class="time-input">
                            <span>:</span>
                            <input type="number" min="0" max="59" value="00" class="time-input">
                            <button class="am-pm-btn active" data-period="AM">AM</button>
                            <button class="am-pm-btn" data-period="PM">PM</button>
                        </div>
                    </div>
                    
                    <div class="time-input-group">
                        <label>End Time</label>
                        <div class="time-picker">
                            <input type="number" min="1" max="12" value="12" class="time-input">
                            <span>:</span>
                            <input type="number" min="0" max="59" value="00" class="time-input">
                            <button class="am-pm-btn active" data-period="AM">AM</button>
                            <button class="am-pm-btn" data-period="PM">PM</button>
                        </div>
                    </div>
                </div>
            `;
            
            meetingTimesContainer.appendChild(newMeetingSection);
            
            // Add event listeners for the new AM/PM buttons
            const newAmPmBtns = newMeetingSection.querySelectorAll('.am-pm-btn');
            newAmPmBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    const parent = btn.closest('.time-picker');
                    const siblings = parent.querySelectorAll('.am-pm-btn');
                    siblings.forEach(s => s.classList.remove('active'));
                    btn.classList.add('active');
                });
            });
            
            // Add input validation for new time inputs
            const newTimeInputs = newMeetingSection.querySelectorAll('.time-input');
            newTimeInputs.forEach(input => {
                input.addEventListener('input', () => {
                    const max = parseInt(input.max);
                    const min = parseInt(input.min);
                    let value = parseInt(input.value);
                    
                    if (value > max) input.value = max;
                    if (value < min) input.value = min;
                });
            });
            
            toast.success('Meeting time added');
        });
    }
    
    // Add course button
    addCourseBtn.addEventListener('click', () => {
        console.log('Add course button clicked');
        console.log('Course modal:', courseModal);
        
        // Ensure modal is in "add" mode
        delete courseModal.dataset.editingCourseId;
        document.querySelector('.modal-header h2').textContent = 'Add Item';
        confirmAddCourseBtn.textContent = 'Add Course';
        
        courseModal.classList.add('active');
        courseInput.focus();
    });
    
    // Close modal button
    closeModalBtn.addEventListener('click', () => {
        closeCourseModal();
    });
    
    // Confirm add button
    confirmAddCourseBtn.addEventListener('click', () => {
        const courseName = courseInput.value.trim();
        if (!courseName) {
            toast.error('Please enter a course title');
            return;
        }
        
        // Get custom image if uploaded
        const customImage = typeof window.getCourseImageData === 'function' ? window.getCourseImageData() : null;
        
        // Get selected days
        const selectedDays = Array.from(document.querySelectorAll('.day-checkbox input:checked'))
            .map(cb => cb.value);
        
        // Get times and pad with zeros (only if values exist)
        const startHour = document.getElementById('startHour').value.trim();
        const startMinute = document.getElementById('startMinute').value.trim();
        const endHour = document.getElementById('endHour').value.trim();
        const endMinute = document.getElementById('endMinute').value.trim();
        
        // Only create time strings if hours are provided
        let startTime = '';
        let endTime = '';
        
        if (startHour) {
            // Ensure minute is properly formatted (pad if single digit, default to 00 if empty)
            let formattedStartMinute = startMinute || '00';
            if (formattedStartMinute.length === 1) {
                formattedStartMinute = formattedStartMinute.padStart(2, '0');
            }
            startTime = `${startHour}:${formattedStartMinute} ${startPeriod}`;
        }
        
        if (endHour) {
            // Ensure minute is properly formatted (pad if single digit, default to 00 if empty)
            let formattedEndMinute = endMinute || '00';
            if (formattedEndMinute.length === 1) {
                formattedEndMinute = formattedEndMinute.padStart(2, '0');
            }
            endTime = `${endHour}:${formattedEndMinute} ${endPeriod}`;
        }
        
        // Get optional fields
        const courseType = document.getElementById('courseType').value.trim();
        const instructor = document.getElementById('instructor').value.trim();
        const location = document.getElementById('location').value.trim();
        
        // Check if we're editing or adding new
        const editingCourseId = courseModal.dataset.editingCourseId;
        
        if (editingCourseId) {
            // Update existing course
            updateCourse(editingCourseId, courseName, selectedColor, {
                days: selectedDays,
                startTime: startTime,
                endTime: endTime,
                courseType: courseType,
                instructor: instructor,
                location: location,
                customImage: customImage
            });
            toast.success('Course updated successfully!');
        } else {
            // Add new course
            saveCourse(courseName, selectedColor, {
                days: selectedDays,
                startTime: startTime,
                endTime: endTime,
                courseType: courseType,
                instructor: instructor,
                location: location,
                customImage: customImage
            });
            toast.success('Course added successfully!');
        }
        
        closeCourseModal();
        loadCourses();
    });
    
    // Enter key to add course
    courseInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            confirmAddCourseBtn.click();
        }
    });
    
    // Search functionality
    if (courseSearch) {
        courseSearch.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase();
            const folders = document.querySelectorAll('.course-folder');
            let visibleCount = 0;
            
            folders.forEach(folder => {
                const label = folder.querySelector('.folder-label').textContent.toLowerCase();
                if (label.includes(searchTerm)) {
                    folder.style.display = 'flex';
                    visibleCount++;
                } else {
                    folder.style.display = 'none';
                }
            });
            
            const emptyState = document.querySelector('.empty-courses-state');
            if (emptyState) {
                emptyState.style.display = visibleCount === 0 && searchTerm ? 'block' : 'none';
            }
        });
    }
    
    // Close modal on background click
    courseModal.addEventListener('click', (e) => {
        if (e.target === courseModal) {
            closeCourseModal();
        }
    });
    
    function closeCourseModal() {
        courseModal.classList.remove('active');
        courseInput.value = '';
        document.getElementById('courseType').value = '';
        document.getElementById('instructor').value = '';
        document.getElementById('location').value = '';
        document.querySelectorAll('.day-checkbox input').forEach(cb => cb.checked = false);
        document.getElementById('startHour').value = '';
        document.getElementById('startMinute').value = '';
        document.getElementById('endHour').value = '';
        document.getElementById('endMinute').value = '';
        colorPickerDropdown.classList.remove('active');
        
        // Clear course image
        if (typeof window.clearCourseImageData === 'function') {
            window.clearCourseImageData();
        }
        
        // Reset modal to "add" mode
        delete courseModal.dataset.editingCourseId;
        document.querySelector('.modal-header h2').textContent = 'Add Item';
        confirmAddCourseBtn.textContent = 'Add Course';
        
        // Reset AM/PM buttons to default
        document.querySelectorAll('.period-btn').forEach(btn => {
            if (btn.textContent === 'AM') {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        startPeriod = 'AM';
        endPeriod = 'AM';
    }
}

function getCourses() {
    const courses = localStorage.getItem('studentPlannerCourses');
    return courses ? JSON.parse(courses) : [];
}

function saveCourse(name, color, details = {}) {
    const courses = getCourses();
    
    // Generate random book emoji and color if no custom image
    const bookEmojis = ['📕', '📗', '📘', '📙', '📔', '📓', '📒'];
    const randomBook = bookEmojis[Math.floor(Math.random() * bookEmojis.length)];
    
    courses.push({
        id: Date.now(),
        name: name,
        color: color,
        emoji: randomBook,
        customImage: details.customImage || null,
        details: details,
        createdAt: new Date().toISOString()
    });
    localStorage.setItem('studentPlannerCourses', JSON.stringify(courses));
    
    // Update task dropdown if on home page
    if (document.getElementById('taskCourse')) {
        loadCoursesIntoDropdown();
    }
}

function updateCourse(id, name, color, details = {}) {
    const courses = getCourses();
    const courseIndex = courses.findIndex(course => String(course.id) === String(id));
    
    if (courseIndex === -1) {
        console.error('Course not found:', id);
        return false;
    }
    
    // Update the course while preserving createdAt and emoji
    courses[courseIndex] = {
        ...courses[courseIndex],
        name: name,
        color: color,
        customImage: details.customImage !== undefined ? details.customImage : courses[courseIndex].customImage,
        details: details,
        updatedAt: new Date().toISOString()
    };
    
    localStorage.setItem('studentPlannerCourses', JSON.stringify(courses));
    
    // Update task dropdown if on home page
    if (document.getElementById('taskCourse')) {
        loadCoursesIntoDropdown();
    }
    
    return true;
}

function loadCourses() {
    const coursesGrid = document.getElementById('coursesGrid');
    if (!coursesGrid) return;
    
    const courses = getCourses();
    
    if (courses.length === 0) {
        coursesGrid.innerHTML = `
            <div class="empty-courses-state">
                <div class="empty-icon">📚</div>
                <p>No courses yet. Click + to add your first course!</p>
            </div>
        `;
    } else {
        coursesGrid.innerHTML = courses.map(course => {
            const displayContent = course.customImage 
                ? `<img src="${escapeHtml(course.customImage)}" alt="${escapeHtml(course.name)}" style="width: 100%; height: 100%; object-fit: contain; border-radius: 12px;">`
                : `<div class="folder-emoji" style="font-size: 48px; margin-bottom: 10px;">${course.emoji || '📕'}</div>`;
            
            return `
                <div class="course-folder" data-course-id="${course.id}" style="background-color: ${course.color}">
                    <div class="folder-content">
                        ${displayContent}
                    </div>
                    <div class="folder-label">${escapeHtml(course.name).toUpperCase()}</div>
                    <button class="delete-course-btn" onclick="deleteCourse('${course.id}')" title="Delete course">×</button>
                </div>
            `;
        }).join('');
        
        // Add click events to folders
        document.querySelectorAll('.course-folder').forEach(folder => {
            folder.addEventListener('click', (e) => {
                if (!e.target.classList.contains('delete-course-btn')) {
                    const courseId = folder.dataset.courseId;
                    const course = courses.find(c => c.id == courseId);
                    if (course) {
                        showCourseDetails(course);
                    }
                }
            });
        });
    }
    
    // Update task dropdown if on home page
    updateCourseDropdown();
}

function showCourseDetails(course) {
    const modal = document.getElementById('courseDetailsModal');
    const courseName = document.getElementById('detailsCourseName');
    const courseNameValue = document.getElementById('detailsCourseNameValue');
    const meetingTimes = document.getElementById('detailsMeetingTimes');
    const courseType = document.getElementById('detailsCourseType');
    const instructor = document.getElementById('detailsInstructor');
    const location = document.getElementById('detailsLocation');
    const colorPreview = document.getElementById('detailsColorPreview');
    const colorHex = document.getElementById('detailsColorHex');
    
    if (!modal) return;
    
    // Set course name
    courseName.textContent = course.name;
    courseNameValue.textContent = course.name;
    
    // Set meeting times
    const hasDays = course.details?.days && course.details.days.length > 0;
    const hasTime = course.details?.startTime || course.details?.endTime;
    
    if (hasDays || hasTime) {
        let timesHTML = '<div class="meeting-times-list">';
        timesHTML += '<div class="meeting-time-detail">';
        
        if (hasDays) {
            timesHTML += `<div class="days-list">${course.details.days.join(', ')}</div>`;
        }
        
        if (hasTime) {
            timesHTML += `<div class="time-range">${course.details.startTime || 'N/A'} - ${course.details.endTime || 'N/A'}</div>`;
        }
        
        timesHTML += '</div></div>';
        meetingTimes.innerHTML = timesHTML;
    } else {
        meetingTimes.innerHTML = '<span class="not-set">Not set</span>';
    }
    
    // Set course type
    courseType.textContent = course.details?.courseType || 'Not specified';
    
    // Set instructor
    instructor.textContent = course.details?.instructor || 'Not specified';
    
    // Set location
    location.textContent = course.details?.location || 'Not specified';
    
    // Set color
    colorPreview.style.backgroundColor = course.color || '#FFE37D';
    colorHex.textContent = course.color || '#FFE37D';
    
    // Store current course ID for edit/delete
    modal.dataset.courseId = course.id;
    
    // Show modal
    modal.style.display = 'flex';
    modal.classList.add('active');
}

// Close course details modal
const closeCourseDetailsBtn = document.getElementById('closeCourseDetailsBtn');
if (closeCourseDetailsBtn) {
    closeCourseDetailsBtn.addEventListener('click', () => {
        const modal = document.getElementById('courseDetailsModal');
        modal.style.display = 'none';
        modal.classList.remove('active');
    });
}

// Edit course button
const editCourseBtn = document.getElementById('editCourseBtn');
if (editCourseBtn) {
    editCourseBtn.addEventListener('click', () => {
        const detailsModal = document.getElementById('courseDetailsModal');
        const courseId = detailsModal.dataset.courseId;
        const courses = getCourses();
        const course = courses.find(c => String(c.id) === String(courseId));
        
        if (course) {
            // Close details modal
            detailsModal.style.display = 'none';
            detailsModal.classList.remove('active');
            
            // Open edit modal with course data
            openEditCourseModal(course);
        }
    });
}

function openEditCourseModal(course) {
    const courseModal = document.getElementById('courseModal');
    const courseInput = document.getElementById('courseInput');
    const modalTitle = courseModal.querySelector('.modal-header h3');
    const confirmBtn = document.getElementById('confirmAddCourseBtn');
    
    // Change modal title and button text
    modalTitle.textContent = 'Edit Course';
    confirmBtn.textContent = 'Update Course';
    
    // Set course name
    courseInput.value = course.name;
    
    // Set color
    selectedColor = course.color || '#FFE37D';
    const colorPreview = document.getElementById('colorPreview');
    const colorHex = document.getElementById('colorHex');
    if (colorPreview && colorHex) {
        colorPreview.style.backgroundColor = selectedColor;
        colorHex.textContent = selectedColor;
    }
    
    // Select color option
    document.querySelectorAll('.color-picker-dropdown .color-option').forEach(opt => {
        if (opt.dataset.color === selectedColor) {
            opt.classList.add('selected');
        } else {
            opt.classList.remove('selected');
        }
    });
    
    // Set days
    document.querySelectorAll('.day-checkbox input[type="checkbox"]').forEach(cb => {
        cb.checked = course.details?.days?.includes(cb.value) || false;
    });
    
    // Set times
    if (course.details?.startTime) {
        const [startTime, startPeriodValue] = course.details.startTime.split(' ');
        const [startHour, startMinute] = startTime.split(':');
        document.getElementById('startHour').value = parseInt(startHour);
        document.getElementById('startMinute').value = parseInt(startMinute);
        
        // Update global startPeriod variable
        startPeriod = startPeriodValue;
        
        // Set AM/PM buttons for start time
        const startTimePicker = document.getElementById('startHour').closest('.time-picker');
        startTimePicker.querySelectorAll('.am-pm-btn').forEach(btn => {
            if (btn.dataset.period === startPeriodValue) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }
    
    if (course.details?.endTime) {
        const [endTime, endPeriodValue] = course.details.endTime.split(' ');
        const [endHour, endMinute] = endTime.split(':');
        document.getElementById('endHour').value = parseInt(endHour);
        document.getElementById('endMinute').value = parseInt(endMinute);
        
        // Update global endPeriod variable
        endPeriod = endPeriodValue;
        
        // Set AM/PM buttons for end time
        const endTimePicker = document.getElementById('endHour').closest('.time-picker');
        endTimePicker.querySelectorAll('.am-pm-btn').forEach(btn => {
            if (btn.dataset.period === endPeriodValue) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }
    
    // Set optional fields
    document.getElementById('courseType').value = course.details?.courseType || '';
    document.getElementById('instructor').value = course.details?.instructor || '';
    document.getElementById('location').value = course.details?.location || '';
    
    // Store editing course ID
    courseModal.dataset.editingCourseId = course.id;
    
    // Open modal
    courseModal.classList.add('active');
    courseInput.focus();
}

// Delete course button from details modal - opens confirmation modal
const deleteCourseBtn = document.getElementById('deleteCourseBtn');
const deleteCourseModal = document.getElementById('deleteCourseModal');
const deleteCourseNameText = document.getElementById('deleteCourseNameText');
const closeDeleteCourseModalBtn = document.getElementById('closeDeleteCourseModalBtn');
const cancelDeleteCourseBtn = document.getElementById('cancelDeleteCourseBtn');
const confirmDeleteCourseBtn = document.getElementById('confirmDeleteCourseBtn');

if (deleteCourseBtn && deleteCourseModal) {
    deleteCourseBtn.addEventListener('click', () => {
        const detailsModal = document.getElementById('courseDetailsModal');
        const courseId = detailsModal.dataset.courseId;
        const courses = getCourses();
        const course = courses.find(c => String(c.id) === String(courseId));
        
        if (course) {
            // Show course name in confirmation modal
            deleteCourseNameText.textContent = course.name;
            
            // Store course ID in delete modal
            deleteCourseModal.dataset.courseId = courseId;
            
            // Show delete confirmation modal
            deleteCourseModal.style.display = 'flex';
            deleteCourseModal.classList.add('active');
        }
    });
}

// Close delete confirmation modal
if (closeDeleteCourseModalBtn) {
    closeDeleteCourseModalBtn.addEventListener('click', () => {
        deleteCourseModal.style.display = 'none';
        deleteCourseModal.classList.remove('active');
    });
}

if (cancelDeleteCourseBtn) {
    cancelDeleteCourseBtn.addEventListener('click', () => {
        deleteCourseModal.style.display = 'none';
        deleteCourseModal.classList.remove('active');
    });
}

// Confirm delete course
if (confirmDeleteCourseBtn) {
    confirmDeleteCourseBtn.addEventListener('click', () => {
        const courseId = deleteCourseModal.dataset.courseId;
        
        // Close both modals
        deleteCourseModal.style.display = 'none';
        deleteCourseModal.classList.remove('active');
        
        const detailsModal = document.getElementById('courseDetailsModal');
        detailsModal.style.display = 'none';
        detailsModal.classList.remove('active');
        
        // Delete the course
        deleteCourse(courseId);
    });
}

function deleteCourse(courseId) {
    const courses = getCourses();
    const course = courses.find(c => String(c.id) === String(courseId));
    if (!course) return;
    
    const filteredCourses = courses.filter(c => String(c.id) !== String(courseId));
    localStorage.setItem('studentPlannerCourses', JSON.stringify(filteredCourses));
    loadCourses();
    
    // Update task dropdown if on home page
    if (document.getElementById('taskCourse')) {
        loadCoursesIntoDropdown();
    }
    
    // Show toast with undo
    toast.warning('Course deleted', {
        action: 'Undo',
        duration: 5000,
        onAction: () => {
            const currentCourses = getCourses();
            currentCourses.push(course);
            localStorage.setItem('studentPlannerCourses', JSON.stringify(currentCourses));
            loadCourses();
            if (document.getElementById('taskCourse')) {
                loadCoursesIntoDropdown();
            }
            toast.success('Course restored!');
        }
    });
}

function addCourse(name, color) {
    saveCourse(name, color);
    loadCourses();
}

// ==================== CALENDAR PAGE ====================
function initializeCalendarPage() {
    const calendarGrid = document.getElementById('calendarGrid');
    const calendarMonth = document.getElementById('calendarMonth');
    const calendarYear = document.getElementById('calendarYear');
    const prevMonth = document.getElementById('prevMonth');
    const nextMonth = document.getElementById('nextMonth');
    const addEventBtn = document.getElementById('addEventBtn');
    
    if (!calendarGrid) return;
    
    let currentDate = new Date(); // Use actual current date
    
    function renderCalendar() {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        
        // Update header
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                           'July', 'August', 'September', 'October', 'November', 'December'];
        calendarMonth.textContent = monthNames[month];
        calendarYear.textContent = year;
        
        // Get first day of month and total days
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const daysInPrevMonth = new Date(year, month, 0).getDate();
        
        // Get today's date
        const today = new Date();
        const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
        const todayDate = today.getDate();
        
        // Get tasks for this month
        const tasks = getTasks();
        const tasksThisMonth = tasks.filter(task => {
            const taskDate = new Date(task.date);
            return taskDate.getFullYear() === year && taskDate.getMonth() === month;
        });
        
        // Adjust first day (Monday = 0)
        const adjustedFirstDay = firstDay === 0 ? 6 : firstDay - 1;
        
        let html = '';
        
        // Previous month days
        for (let i = adjustedFirstDay - 1; i >= 0; i--) {
            html += `<div class="calendar-day other-month">${daysInPrevMonth - i}</div>`;
        }
        
        // Current month days
        for (let day = 1; day <= daysInMonth; day++) {
            let classes = 'calendar-day';
            if (isCurrentMonth && day === todayDate) {
                classes += ' today';
            }
            
            // Check if this day has tasks or events
            const dayHasTasks = tasksThisMonth.some(task => {
                const taskDate = new Date(task.date);
                return taskDate.getDate() === day;
            });
            
            // Check for events
            const events = getEvents();
            const eventsThisMonth = events.filter(event => {
                const eventDate = new Date(event.date);
                return eventDate.getMonth() === month && eventDate.getFullYear() === year;
            });
            
            const dayHasEvents = eventsThisMonth.some(event => {
                const eventDate = new Date(event.date);
                return eventDate.getDate() === day;
            });
            
            if (dayHasTasks || dayHasEvents) {
                classes += ' has-events';
            }
            
            html += `<div class="${classes}" data-day="${day}" data-month="${month}" data-year="${year}">
                ${day}
            </div>`;
        }
        
        // Next month days
        const totalCells = adjustedFirstDay + daysInMonth;
        const remainingCells = Math.ceil(totalCells / 7) * 7 - totalCells;
        for (let day = 1; day <= remainingCells; day++) {
            html += `<div class="calendar-day other-month">${day}</div>`;
        }
        
        calendarGrid.innerHTML = html;
        
        // Add click events to days
        document.querySelectorAll('.calendar-day').forEach(day => {
            day.addEventListener('click', () => {
                if (!day.classList.contains('other-month')) {
                    // Remove previous selection
                    document.querySelectorAll('.calendar-day').forEach(d => d.classList.remove('selected'));
                    day.classList.add('selected');
                    
                    const selectedDay = day.dataset.day;
                    const selectedMonth = day.dataset.month;
                    const selectedYear = day.dataset.year;
                    
                    // Show tasks for this date
                    showTasksForDate(selectedYear, selectedMonth, selectedDay);
                }
            });
        });
    }
    
    // Navigation buttons
    if (prevMonth) {
        prevMonth.addEventListener('click', () => {
            currentDate.setMonth(currentDate.getMonth() - 1);
            renderCalendar();
        });
    }
    
    if (nextMonth) {
        nextMonth.addEventListener('click', () => {
            currentDate.setMonth(currentDate.getMonth() + 1);
            renderCalendar();
        });
    }
    
    // Add event button
    if (addEventBtn) {
        addEventBtn.addEventListener('click', () => {
            const eventModal = document.getElementById('eventModal');
            const eventDate = document.getElementById('eventDate');
            const eventDescCharCount = document.getElementById('eventDescCharCount');
            const eventDescription = document.getElementById('eventDescription');
            
            // Set default date to today
            const today = new Date().toISOString().split('T')[0];
            if (eventDate) eventDate.value = today;
            
            // Reset character counter
            if (eventDescCharCount) eventDescCharCount.textContent = '0';
            if (eventDescription) eventDescription.value = '';
            
            // Load courses into dropdown
            loadCoursesIntoEventDropdown();
            
            // Show modal
            if (eventModal) {
                eventModal.classList.add('active');
                eventModal.style.display = 'flex';
            }
        });
    }
    
    renderCalendar();
    
    // Make renderCalendar globally accessible so it can be called from other functions
    window.renderCalendar = renderCalendar;
    
    // Date Jump Modal functionality
    const dateJumpBtn = document.getElementById('dateJumpBtn');
    const dateJumpModal = document.getElementById('dateJumpModal');
    const cancelDateJumpBtn = document.getElementById('cancelDateJumpBtn');
    const confirmDateJumpBtn = document.getElementById('confirmDateJumpBtn');
    const jumpYear = document.getElementById('jumpYear');
    const jumpMonth = document.getElementById('jumpMonth');
    const jumpDay = document.getElementById('jumpDay');
    const jumpToday = document.getElementById('jumpToday');
    const jumpNextMonth = document.getElementById('jumpNextMonth');
    const jumpPrevMonth = document.getElementById('jumpPrevMonth');
    
    // Populate year dropdown (from 1900 to 2100)
    if (jumpYear) {
        const currentYear = new Date().getFullYear();
        for (let year = currentYear - 50; year <= currentYear + 50; year++) {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = year;
            if (year === currentYear) option.selected = true;
            jumpYear.appendChild(option);
        }
    }
    
    // Populate day dropdown (1-31)
    function populateDays(selectedMonth, selectedYear) {
        if (!jumpDay) return;
        const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
        const currentDay = jumpDay.value || 1;
        
        jumpDay.innerHTML = '';
        for (let day = 1; day <= daysInMonth; day++) {
            const option = document.createElement('option');
            option.value = day;
            option.textContent = day;
            if (day == currentDay && day <= daysInMonth) option.selected = true;
            jumpDay.appendChild(option);
        }
    }
    
    // Update days when month/year changes
    if (jumpMonth && jumpYear) {
        jumpMonth.addEventListener('change', () => {
            populateDays(parseInt(jumpMonth.value), parseInt(jumpYear.value));
        });
        jumpYear.addEventListener('change', () => {
            populateDays(parseInt(jumpMonth.value), parseInt(jumpYear.value));
        });
    }
    
    // Open date jump modal
    if (dateJumpBtn && dateJumpModal) {
        dateJumpBtn.addEventListener('click', () => {
            // Set current calendar date in dropdowns
            jumpYear.value = currentDate.getFullYear();
            jumpMonth.value = currentDate.getMonth();
            populateDays(currentDate.getMonth(), currentDate.getFullYear());
            jumpDay.value = currentDate.getDate();
            
            dateJumpModal.classList.add('active');
            dateJumpModal.style.display = 'flex';
        });
    }
    
    // Cancel date jump
    if (cancelDateJumpBtn && dateJumpModal) {
        cancelDateJumpBtn.addEventListener('click', () => {
            dateJumpModal.classList.remove('active');
            dateJumpModal.style.display = 'none';
        });
    }
    
    // Confirm date jump
    if (confirmDateJumpBtn && dateJumpModal) {
        confirmDateJumpBtn.addEventListener('click', () => {
            const year = parseInt(jumpYear.value);
            const month = parseInt(jumpMonth.value);
            const day = parseInt(jumpDay.value);
            
            currentDate = new Date(year, month, day);
            renderCalendar();
            
            dateJumpModal.classList.remove('active');
            dateJumpModal.style.display = 'none';
            
            toast.success(`Jumped to ${monthNames[month]} ${day}, ${year}`);
        });
        
        // Add monthNames array for toast message
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                           'July', 'August', 'September', 'October', 'November', 'December'];
    }
    
    // Quick jump buttons
    if (jumpToday) {
        jumpToday.addEventListener('click', () => {
            const today = new Date();
            currentDate = new Date(today);
            renderCalendar();
            dateJumpModal.classList.remove('active');
            dateJumpModal.style.display = 'none';
            toast.success('Jumped to today! 📍');
        });
    }
    
    if (jumpNextMonth) {
        jumpNextMonth.addEventListener('click', () => {
            currentDate.setMonth(currentDate.getMonth() + 1);
            renderCalendar();
            dateJumpModal.classList.remove('active');
            dateJumpModal.style.display = 'none';
            toast.success('Jumped to next month! ⏭️');
        });
    }
    
    if (jumpPrevMonth) {
        jumpPrevMonth.addEventListener('click', () => {
            currentDate.setMonth(currentDate.getMonth() - 1);
            renderCalendar();
            dateJumpModal.classList.remove('active');
            dateJumpModal.style.display = 'none';
            toast.success('Jumped to previous month! ⏮️');
        });
    }
    
    // Close modal on background click
    if (dateJumpModal) {
        dateJumpModal.addEventListener('click', (e) => {
            if (e.target === dateJumpModal) {
                cancelDateJumpBtn.click();
            }
        });
    }
    
    // Event modal handlers
    const eventModal = document.getElementById('eventModal');
    const cancelEventBtn = document.getElementById('cancelEventBtn');
    const confirmEventBtn = document.getElementById('confirmEventBtn');
    const eventDescription = document.getElementById('eventDescription');
    const eventDescCharCount = document.getElementById('eventDescCharCount');
    
    // Character counter for event description
    if (eventDescription && eventDescCharCount) {
        eventDescription.addEventListener('input', () => {
            eventDescCharCount.textContent = eventDescription.value.length;
        });
    }
    
    // Cancel event button
    if (cancelEventBtn && eventModal) {
        cancelEventBtn.addEventListener('click', () => {
            const modalTitle = eventModal.querySelector('h2');
            const wasEditingFromActivities = modalTitle ? modalTitle.getAttribute('data-editing-from-activities') : null;
            const wasEditingFromDate = modalTitle ? modalTitle.getAttribute('data-editing-from-date') : null;
            
            eventModal.classList.remove('active');
            eventModal.style.display = 'none';
            
            // Reset modal title
            if (modalTitle) {
                modalTitle.textContent = 'Add New Event';
                modalTitle.removeAttribute('data-editing');
                modalTitle.removeAttribute('data-editing-from-activities');
                modalTitle.removeAttribute('data-editing-from-date');
            }
            
            // Reset form
            document.getElementById('eventTitle').value = '';
            document.getElementById('eventDate').value = '';
            document.getElementById('eventTime').value = '';
            document.getElementById('eventType').value = 'assignment';
            document.getElementById('eventCourse').value = '';
            if (eventDescription) eventDescription.value = '';
            if (eventDescCharCount) eventDescCharCount.textContent = '0';
            
            // If editing from "View All Activities", go back to activities list
            if (wasEditingFromActivities && allActivitiesModal && selectedYear !== null && selectedMonth !== null) {
                allActivitiesModal.style.display = 'flex';
                showActivitiesForMonth(selectedYear, selectedMonth);
            }
            // If editing from date view, stay on the same date
            else if (wasEditingFromDate) {
                const selectedDateTasks = document.getElementById('selectedDateTasks');
                if (selectedDateTasks) {
                    selectedDateTasks.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }
        });
    }
    
    // Confirm event button
    if (confirmEventBtn && eventModal) {
        confirmEventBtn.addEventListener('click', () => {
            const title = document.getElementById('eventTitle').value.trim();
            const date = document.getElementById('eventDate').value;
            const time = document.getElementById('eventTime').value;
            const type = document.getElementById('eventType').value;
            const courseId = document.getElementById('eventCourse').value;
            const description = eventDescription ? eventDescription.value.trim() : '';
            const modalTitle = eventModal.querySelector('h2');
            const editingEventId = modalTitle ? modalTitle.getAttribute('data-editing') : null;
            const wasEditingFromActivities = modalTitle ? modalTitle.getAttribute('data-editing-from-activities') : null;
            const wasEditingFromDate = modalTitle ? modalTitle.getAttribute('data-editing-from-date') : null;
            
            if (title && date) {
                if (editingEventId) {
                    // Update existing event
                    updateEvent(editingEventId, title, date, time, type, courseId, description);
                    toast.success('Event updated successfully');
                    
                    // Reset modal title
                    if (modalTitle) {
                        modalTitle.textContent = 'Add New Event';
                        modalTitle.removeAttribute('data-editing');
                        modalTitle.removeAttribute('data-editing-from-activities');
                        modalTitle.removeAttribute('data-editing-from-date');
                    }
                } else {
                    // Add new event
                    addEvent(title, date, time, type, courseId, description);
                }
                
                // Reset form
                document.getElementById('eventTitle').value = '';
                document.getElementById('eventDate').value = '';
                document.getElementById('eventTime').value = '';
                document.getElementById('eventType').value = 'assignment';
                document.getElementById('eventCourse').value = '';
                if (eventDescription) eventDescription.value = '';
                if (eventDescCharCount) eventDescCharCount.textContent = '0';
                
                eventModal.classList.remove('active');
                eventModal.style.display = 'none';
                
                renderCalendar();
                
                // If editing from "View All Activities", go back to activities list
                if (wasEditingFromActivities && allActivitiesModal && selectedYear !== null && selectedMonth !== null) {
                    allActivitiesModal.style.display = 'flex';
                    showActivitiesForMonth(selectedYear, selectedMonth);
                }
                // If editing from date view, refresh the date view and stay on the same date
                else if (wasEditingFromDate) {
                    const dateObj = new Date(wasEditingFromDate);
                    const year = dateObj.getFullYear();
                    const month = dateObj.getMonth();
                    const day = dateObj.getDate();
                    showTasksForDate(year, month, day);
                }
            } else if (!title) {
                toast.error('Please enter an event title');
            } else if (!date) {
                toast.error('Please select a date');
            }
        });
    }
    
    // Close modal on background click
    if (eventModal) {
        eventModal.addEventListener('click', (e) => {
            if (e.target === eventModal) {
                cancelEventBtn.click();
            }
        });
    }
    
    // All Activities Modal functionality
    const viewAllActivitiesBtn = document.getElementById('viewAllActivitiesBtn');
    const allActivitiesModal = document.getElementById('allActivitiesModal');
    const yearMonthSelection = document.getElementById('yearMonthSelection');
    const activitiesList = document.getElementById('activitiesList');
    const activitiesYear = document.getElementById('activitiesYear');
    const closeAllActivitiesBtn = document.getElementById('closeAllActivitiesBtn');
    const closeActivitiesListBtn = document.getElementById('closeActivitiesListBtn');
    const backToSelectionBtn = document.getElementById('backToSelectionBtn');
    const activitiesContent = document.getElementById('activitiesContent');
    const activitiesTitle = document.getElementById('activitiesTitle');
    
    let selectedMonth = null;
    let selectedYear = null;
    
    // Populate year dropdown (1975 to 2075 - same as jump to date)
    if (activitiesYear) {
        const currentYear = new Date().getFullYear();
        activitiesYear.innerHTML = '';
        for (let year = 1975; year <= 2075; year++) {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = year;
            if (year === currentYear) option.selected = true;
            activitiesYear.appendChild(option);
        }
    }
    
    // Open all activities modal
    if (viewAllActivitiesBtn) {
        viewAllActivitiesBtn.addEventListener('click', () => {
            if (allActivitiesModal) {
                allActivitiesModal.style.display = 'flex';
                yearMonthSelection.style.display = 'block';
                activitiesList.style.display = 'none';
                selectedMonth = null;
                
                // Reset month selection
                document.querySelectorAll('.month-btn').forEach(btn => {
                    btn.classList.remove('selected');
                });
            }
        });
    }
    
    // Close modal buttons
    if (closeAllActivitiesBtn) {
        closeAllActivitiesBtn.addEventListener('click', () => {
            if (allActivitiesModal) {
                allActivitiesModal.style.display = 'none';
            }
        });
    }
    
    if (closeActivitiesListBtn) {
        closeActivitiesListBtn.addEventListener('click', () => {
            if (allActivitiesModal) {
                allActivitiesModal.style.display = 'none';
            }
        });
    }
    
    // Month selection buttons
    document.querySelectorAll('.month-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const month = parseInt(btn.dataset.month);
            selectedMonth = month;
            selectedYear = parseInt(activitiesYear.value);
            
            // Mark as selected
            document.querySelectorAll('.month-btn').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            
            // Show activities for selected month/year
            showActivitiesForMonth(selectedYear, selectedMonth);
        });
    });
    
    // Back button
    if (backToSelectionBtn) {
        backToSelectionBtn.addEventListener('click', () => {
            yearMonthSelection.style.display = 'block';
            activitiesList.style.display = 'none';
        });
    }
    
    // Close modal on background click
    if (allActivitiesModal) {
        allActivitiesModal.addEventListener('click', (e) => {
            if (e.target === allActivitiesModal) {
                allActivitiesModal.style.display = 'none';
            }
        });
    }
    
    function showActivitiesForMonth(year, month) {
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                           'July', 'August', 'September', 'October', 'November', 'December'];
        
        // Update title
        if (activitiesTitle) {
            activitiesTitle.textContent = `${monthNames[month]} ${year}`;
        }
        
        // Get all events for this month
        const events = getEvents();
        const eventsThisMonth = events.filter(event => {
            const eventDate = new Date(event.date);
            return eventDate.getFullYear() === year && eventDate.getMonth() === month;
        });
        
        // Sort events by date and time
        eventsThisMonth.sort((a, b) => {
            const dateA = new Date(a.date + (a.time ? 'T' + a.time : ''));
            const dateB = new Date(b.date + (b.time ? 'T' + b.time : ''));
            return dateA - dateB;
        });
        
        // Group events by day
        const eventsByDay = {};
        eventsThisMonth.forEach(event => {
            const eventDate = new Date(event.date);
            const day = eventDate.getDate();
            if (!eventsByDay[day]) {
                eventsByDay[day] = [];
            }
            eventsByDay[day].push(event);
        });
        
        // Get number of days in month
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        
        // Display activities in day grid format
        if (eventsThisMonth.length === 0) {
            activitiesContent.innerHTML = '<div class="no-activities">No activities found for this month</div>';
        } else {
            let html = '<div class="activities-day-grid">';
            
            // Create day cards only for days that have events
            for (let day = 1; day <= daysInMonth; day++) {
                const dayEvents = eventsByDay[day];
                
                // Skip days without events
                if (!dayEvents || dayEvents.length === 0) {
                    continue;
                }
                
                const dayDate = new Date(year, month, day);
                const dayName = dayDate.toLocaleDateString('en-US', { weekday: 'short' });
                
                html += `
                    <div class="activity-day-card has-activities" 
                         data-day="${day}" 
                         onclick="showDayActivities(${year}, ${month}, ${day})">
                        <h3>${dayName}<br>${day}</h3>
                        <span class="activity-day-card-count">${dayEvents.length} ${dayEvents.length === 1 ? 'event' : 'events'}</span>
                    </div>
                `;
            }
            
            html += '</div>';
            html += '<div id="dayActivitiesContainer" style="display: none; margin-top: 20px;"></div>';
            
            activitiesContent.innerHTML = html;
        }
        
        // Switch to activities list view
        yearMonthSelection.style.display = 'none';
        activitiesList.style.display = 'block';
    }
    
    // Function to show activities for a specific day
    window.showDayActivities = function(year, month, day) {
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                           'July', 'August', 'September', 'October', 'November', 'December'];
        
        const events = getEvents();
        const dayEvents = events.filter(event => {
            const eventDate = new Date(event.date);
            return eventDate.getFullYear() === year && 
                   eventDate.getMonth() === month && 
                   eventDate.getDate() === day;
        });
        
        // Sort by time
        dayEvents.sort((a, b) => {
            const timeA = a.time || '00:00';
            const timeB = b.time || '00:00';
            return timeA.localeCompare(timeB);
        });
        
        const dayDate = new Date(year, month, day);
        const dayName = dayDate.toLocaleDateString('en-US', { weekday: 'long' });
        
        const typeIcons = {
            'assignment': '📝',
            'exam': '📚',
            'project': '💼',
            'meeting': '👥',
            'deadline': '⏰',
            'other': '📌'
        };
        
        let html = `
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
                <h3 style="margin: 0; color: #667eea;">${dayName}, ${monthNames[month]} ${day}, ${year}</h3>
                <button onclick="hideDayActivities()" 
                        style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                               color: white; 
                               border: none; 
                               padding: 8px 16px; 
                               border-radius: 8px; 
                               cursor: pointer; 
                               font-size: 14px; 
                               font-weight: 600;
                               display: flex;
                               align-items: center;
                               gap: 8px;">
                    ◀ Back to Calendar
                </button>
            </div>
            <div class="day-activities-vertical">
        `;
        
        dayEvents.forEach(event => {
            const icon = typeIcons[event.type] || '📌';
            const time = event.time ? event.time : 'All day';
            const isGoogleEvent = event.googleEventId || event.source === 'google';
            
            html += `
                <div class="activity-card-horizontal" data-event-id="${event.id}">
                    <div class="activity-card-h-header">
                        <h4>${icon} ${event.title}${isGoogleEvent ? ' <span style="font-size: 10px; color: #4285f4; background: rgba(66, 133, 244, 0.1); padding: 2px 6px; border-radius: 4px;">📅 Google</span>' : ''}</h4>
                        ${!isGoogleEvent ? `
                        <div class="activity-card-h-actions">
                            <button class="edit-activity-btn" data-event-id="${event.id}" 
                                    style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                                           color: white; 
                                           border: none; 
                                           padding: 6px 12px; 
                                           border-radius: 6px; 
                                           cursor: pointer; 
                                           font-size: 12px; 
                                           font-weight: 600; 
                                           display: flex; 
                                           align-items: center; 
                                           gap: 4px;">
                                ✏️ Edit
                            </button>
                            <button class="delete-activity-btn" data-event-id="${event.id}" 
                                    style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); 
                                           color: white; 
                                           border: none; 
                                           padding: 6px 12px; 
                                           border-radius: 6px; 
                                           cursor: pointer; 
                                           font-size: 12px; 
                                           font-weight: 600; 
                                           display: flex; 
                                           align-items: center; 
                                           gap: 4px;">
                                🗑️ Delete
                            </button>
                        </div>
                        ` : ''}
                    </div>
                    <div class="activity-card-h-body">
                        <p class="activity-time">🕐 ${time}</p>
                        ${event.description ? `<p>${event.description}</p>` : ''}
                        <span class="activity-type">${event.type.charAt(0).toUpperCase() + event.type.slice(1)}</span>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        
        const container = document.getElementById('dayActivitiesContainer');
        container.innerHTML = html;
        container.style.display = 'block';
        
        // Hide day grid
        document.querySelector('.activities-day-grid').style.display = 'none';
        
        // Add click event listeners to edit buttons
        document.querySelectorAll('.edit-activity-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const eventId = btn.dataset.eventId;
                openEditEventModal(eventId);
            });
        });
        
        // Add click event listeners to delete buttons
        document.querySelectorAll('.delete-activity-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const eventId = btn.dataset.eventId;
                deleteEvent(eventId, 'activities');
            });
        });
        
        // Smooth scroll to show activities
        container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    
    // Function to hide day activities and return to day grid
    window.hideDayActivities = function() {
        const container = document.getElementById('dayActivitiesContainer');
        container.style.display = 'none';
        container.innerHTML = '';
        
        // Show day grid again
        const dayGrid = document.querySelector('.activities-day-grid');
        if (dayGrid) {
            dayGrid.style.display = 'grid';
        }
    };
    
    function openEditEventModal(eventId) {
        const events = getEvents();
        const event = events.find(e => e.id == eventId);
        
        if (!event) {
            toast.error('Event not found');
            return;
        }
        
        const eventModal = document.getElementById('eventModal');
        const eventTitle = document.getElementById('eventTitle');
        const eventDate = document.getElementById('eventDate');
        const eventTime = document.getElementById('eventTime');
        const eventType = document.getElementById('eventType');
        const eventCourse = document.getElementById('eventCourse');
        const eventDescription = document.getElementById('eventDescription');
        const eventDescCharCount = document.getElementById('eventDescCharCount');
        const confirmEventBtn = document.getElementById('confirmEventBtn');
        
        // Populate form with existing event data
        if (eventTitle) eventTitle.value = event.title;
        if (eventDate) eventDate.value = event.date;
        if (eventTime) eventTime.value = event.time || '';
        if (eventType) eventType.value = event.type;
        if (eventCourse) eventCourse.value = event.courseId || '';
        if (eventDescription) {
            eventDescription.value = event.description || '';
            if (eventDescCharCount) {
                eventDescCharCount.textContent = (event.description || '').length;
            }
        }
        
        // Load courses into dropdown
        loadCoursesIntoEventDropdown();
        
        // Change modal title to indicate editing
        const modalTitle = eventModal.querySelector('h2');
        if (modalTitle) {
            modalTitle.textContent = 'Edit Event';
            modalTitle.setAttribute('data-editing', eventId);
            modalTitle.setAttribute('data-editing-from-activities', 'true');
        }
        
        // Show modal
        if (eventModal) {
            eventModal.classList.add('active');
            eventModal.style.display = 'flex';
        }
        
        // Close the all activities modal
        if (allActivitiesModal) {
            allActivitiesModal.style.display = 'none';
        }
    }
}

function showTasksForDate(year, month, day) {
    const tasks = getTasks();
    const events = getEvents();
    const dateStr = `${year}-${String(parseInt(month) + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    const tasksForDate = tasks.filter(task => task.date === dateStr);
    const eventsForDate = events.filter(event => event.date === dateStr);
    
    const selectedDateTasks = document.getElementById('selectedDateTasks');
    const selectedDateTitle = document.getElementById('selectedDateTitle');
    const selectedDateTasksList = document.getElementById('selectedDateTasksList');
    
    if (!selectedDateTasks) return;
    
    const date = new Date(dateStr);
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                       'July', 'August', 'September', 'October', 'November', 'December'];
    const formattedDate = `${monthNames[date.getMonth()]} ${day}, ${year}`;
    
    selectedDateTitle.textContent = `Schedule for ${formattedDate}`;
    selectedDateTasks.style.display = 'block';
    
    let html = '';
    
    // Show events first
    if (eventsForDate.length > 0) {
        html += '<h4 style="margin: 15px 0 10px; color: var(--text-primary); font-size: 16px;">📅 Events</h4>';
        html += eventsForDate.map(event => {
            // Debug logging
            console.log('📅 Displaying event:', {
                title: event.title,
                time: event.time,
                formattedTime: event.time ? formatTime(event.time) : 'All day'
            });
            
            const formattedTime = event.time ? formatTime(event.time) : 'All day';
            const eventIcon = event.typeIcon || '📌';
            const eventTitle = event.title || 'Untitled Event';
            const eventDescription = event.description || '';
            const courseColor = event.courseColor ? getCourseColorHex(event.courseColor) : '#667eea';
            
            // Check if event is from Google Calendar
            const isGoogleEvent = event.googleEventId || event.source === 'google' || event.syncedWithGoogle;
            
            return `
                <div class="task-item fade-in-up" style="border-left: 3px solid ${courseColor}; padding: 12px; position: relative;">
                    <div class="task-header" style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px;">
                        <div style="display: flex; align-items: center; gap: 10px; flex: 1;">
                            <span class="task-icon" style="font-size: 20px;">${eventIcon}</span>
                            <span class="task-text" style="font-size: 15px; font-weight: 500; color: var(--text-primary);">${eventTitle}</span>
                        </div>
                        ${!isGoogleEvent ? `
                        <div style="display: flex; gap: 8px; flex-shrink: 0;">
                            <button class="edit-date-event-btn" data-event-id="${event.id}" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: 600; display: flex; align-items: center; gap: 4px;">
                                ✏️ Edit
                            </button>
                            <button class="delete-date-event-btn" data-event-id="${event.id}" data-date="${dateStr}" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: 600; display: flex; align-items: center; gap: 4px;">
                                🗑️ Delete
                            </button>
                        </div>
                        ` : ''}
                    </div>
                    <div class="event-details-visible" style="padding-left: 32px; max-height: none; overflow: visible;">
                        <div style="display: flex; align-items: center; gap: 8px; color: var(--text-secondary); font-size: 14px; margin-bottom: 6px;">
                            <span style="font-weight: 500;">⏰ ${formattedTime}</span>
                            ${event.courseName ? `<span style="color: ${courseColor};">• ${event.courseName}</span>` : ''}
                        </div>
                        ${eventDescription ? `<div style="margin-top: 6px; color: var(--text-secondary); font-size: 13px; line-height: 1.4;">${eventDescription}</div>` : ''}
                        ${isGoogleEvent ? '<div style="margin-top: 6px; color: #4CAF50; font-size: 12px; font-weight: 500;">☁️ Synced with Google Calendar</div>' : ''}
                    </div>
                </div>
            `;
        }).join('');
    }
    
    // If no tasks or events
    if (tasksForDate.length === 0 && eventsForDate.length === 0) {
        html = '<div class="empty-state"><p>No tasks or events for this date</p></div>';
    }
    
    selectedDateTasksList.innerHTML = html;
    
    // Add click event listeners to edit buttons
    document.querySelectorAll('.edit-date-event-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const eventId = btn.dataset.eventId;
            openEditEventModalFromDate(eventId, dateStr);
        });
    });
    
    // Add click event listeners to delete buttons
    document.querySelectorAll('.delete-date-event-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const eventId = btn.dataset.eventId;
            const dateStr = btn.dataset.date;
            
            // Delete event and refresh the date view
            const events = getEvents();
            const eventIndex = events.findIndex(ev => ev.id == eventId);
            
            if (eventIndex === -1) {
                toast.error('Event not found');
                return;
            }
            
            const event = events[eventIndex];
            
            // Check if it's a Google Calendar event
            const isGoogleEvent = event.googleEventId || event.source === 'google' || event.syncedWithGoogle;
            
            if (isGoogleEvent) {
                toast.error('Cannot delete synced Google Calendar events');
                return;
            }
            
            // Show custom confirmation modal
            showDeleteConfirmModal(event.title, () => {
                // Remove event
                events.splice(eventIndex, 1);
                saveEvents(events);
                
                toast.success('Event deleted successfully');
                
                // Parse the date string to refresh the view
                const dateParts = dateStr.split('-');
                const year = parseInt(dateParts[0]);
                const month = parseInt(dateParts[1]) - 1;
                const day = parseInt(dateParts[2]);
                
                // Refresh the date view and calendar
                showTasksForDate(year, month, day);
                renderCalendar();
            });
        });
    });
    
    // Scroll to the tasks section
    selectedDateTasks.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function openEditEventModalFromDate(eventId, dateStr) {
    const events = getEvents();
    const event = events.find(e => e.id == eventId);
    
    if (!event) {
        toast.error('Event not found');
        return;
    }
    
    const eventModal = document.getElementById('eventModal');
    const eventTitle = document.getElementById('eventTitle');
    const eventDate = document.getElementById('eventDate');
    const eventTime = document.getElementById('eventTime');
    const eventType = document.getElementById('eventType');
    const eventCourse = document.getElementById('eventCourse');
    const eventDescription = document.getElementById('eventDescription');
    const eventDescCharCount = document.getElementById('eventDescCharCount');
    
    // Populate form with existing event data
    if (eventTitle) eventTitle.value = event.title;
    if (eventDate) eventDate.value = event.date;
    if (eventTime) eventTime.value = event.time || '';
    if (eventType) eventType.value = event.type;
    if (eventCourse) eventCourse.value = event.courseId || '';
    if (eventDescription) {
        eventDescription.value = event.description || '';
        if (eventDescCharCount) {
            eventDescCharCount.textContent = (event.description || '').length;
        }
    }
    
    // Load courses into dropdown
    loadCoursesIntoEventDropdown();
    
    // Change modal title to indicate editing from date view
    const modalTitle = eventModal.querySelector('h2');
    if (modalTitle) {
        modalTitle.textContent = 'Edit Event';
        modalTitle.setAttribute('data-editing', eventId);
        modalTitle.setAttribute('data-editing-from-date', dateStr);
    }
    
    // Show modal
    if (eventModal) {
        eventModal.classList.add('active');
        eventModal.style.display = 'flex';
    }
}

function loadCoursesIntoEventDropdown() {
    const eventCourse = document.getElementById('eventCourse');
    if (!eventCourse) return;
    
    const courses = getCourses();
    
    // Clear existing options except first
    eventCourse.innerHTML = '<option value="">No course</option>';
    
    // Add courses
    courses.forEach(course => {
        const option = document.createElement('option');
        option.value = course.id;
        option.textContent = course.name;
        eventCourse.appendChild(option);
    });
}

function showDeleteConfirmModal(eventTitle, onConfirm) {
    const modal = document.getElementById('deleteConfirmModal');
    const message = document.getElementById('deleteConfirmMessage');
    const cancelBtn = document.getElementById('deleteConfirmCancelBtn');
    const okBtn = document.getElementById('deleteConfirmOkBtn');
    
    if (!modal || !message || !cancelBtn || !okBtn) return;
    
    // Set message
    message.innerHTML = `Are you sure you want to delete "<strong style="color: #f5576c;">${eventTitle}</strong>"?`;
    
    // Show modal
    modal.style.display = 'flex';
    modal.classList.add('active');
    
    // Remove old event listeners
    const newCancelBtn = cancelBtn.cloneNode(true);
    const newOkBtn = okBtn.cloneNode(true);
    cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
    okBtn.parentNode.replaceChild(newOkBtn, okBtn);
    
    // Cancel button
    newCancelBtn.addEventListener('click', () => {
        modal.style.display = 'none';
        modal.classList.remove('active');
    });
    
    // OK button
    newOkBtn.addEventListener('click', () => {
        modal.style.display = 'none';
        modal.classList.remove('active');
        onConfirm();
    });
    
    // Close on background click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
            modal.classList.remove('active');
        }
    });
}

function deleteEvent(eventId, fromContext = 'activities') {
    const events = getEvents();
    const eventIndex = events.findIndex(e => e.id == eventId);
    
    if (eventIndex === -1) {
        toast.error('Event not found');
        return;
    }
    
    const event = events[eventIndex];
    
    // Check if it's a Google Calendar event
    const isGoogleEvent = event.googleEventId || event.source === 'google' || event.syncedWithGoogle;
    
    if (isGoogleEvent) {
        toast.error('Cannot delete synced Google Calendar events');
        return;
    }
    
    // Show custom confirmation modal
    showDeleteConfirmModal(event.title, () => {
        // Remove event
        events.splice(eventIndex, 1);
        saveEvents(events);
        
        toast.success('Event deleted successfully');
        
        // Refresh the view based on context
        if (fromContext === 'activities') {
            // Get current year and month from activities title
            const activitiesTitle = document.getElementById('activitiesTitle');
            if (activitiesTitle) {
                const titleText = activitiesTitle.textContent;
                const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                                   'July', 'August', 'September', 'October', 'November', 'December'];
                const parts = titleText.split(' ');
                const monthName = parts[0];
                const year = parseInt(parts[1]);
                const month = monthNames.indexOf(monthName);
                
                if (month !== -1) {
                    showActivitiesForMonth(year, month);
                }
            }
        } else if (fromContext === 'date') {
            // Re-render calendar to update the date view
            renderCalendar();
        }
    });
}

function addEvent(title, date, time, type, courseId, description) {
    const events = getEvents();
    const course = courseId ? getCourses().find(c => c.id == courseId) : null;
    
    const typeIcons = {
        'assignment': '📝',
        'exam': '📚',
        'project': '💼',
        'meeting': '👥',
        'deadline': '⏰',
        'other': '📌'
    };
    
    events.push({
        id: Date.now(),
        title: title,
        date: date,
        time: time || '',
        type: type,
        typeIcon: typeIcons[type] || '📌',
        courseId: courseId || '',
        courseName: course ? course.name : '',
        courseColor: course ? course.color : '',
        description: description || '',
        createdAt: new Date().toISOString()
    });
    
    saveEvents(events);
    
    toast.success(`Event "${title}" added successfully! 🎉`, {
        duration: 3000
    });
}

function updateEvent(eventId, title, date, time, type, courseId, description) {
    const events = getEvents();
    const eventIndex = events.findIndex(e => e.id == eventId);
    
    if (eventIndex === -1) {
        toast.error('Event not found');
        return;
    }
    
    const course = courseId ? getCourses().find(c => c.id == courseId) : null;
    
    const typeIcons = {
        'assignment': '📝',
        'exam': '📚',
        'project': '💼',
        'meeting': '👥',
        'deadline': '⏰',
        'other': '📌'
    };
    
    // Update the event
    events[eventIndex] = {
        ...events[eventIndex],
        title: title,
        date: date,
        time: time || '',
        type: type,
        typeIcon: typeIcons[type] || '📌',
        courseId: courseId || '',
        courseName: course ? course.name : '',
        courseColor: course ? course.color : '',
        description: description || '',
        updatedAt: new Date().toISOString()
    };
    
    saveEvents(events);
}

function getEvents() {
    // Get locally created events
    const localEvents = JSON.parse(localStorage.getItem('events')) || [];
    // Get Google Calendar synced events (if any)
    const syncedEvents = JSON.parse(localStorage.getItem('calendarEvents')) || [];
    // Merge both arrays
    return [...localEvents, ...syncedEvents];
}

function saveEvents(events) {
    // Separate local events from Google Calendar events
    const localEvents = events.filter(e => {
        const isGoogleEvent = e.googleEventId || e.source === 'google' || e.syncedWithGoogle;
        return !isGoogleEvent;
    });
    const googleEvents = events.filter(e => {
        const isGoogleEvent = e.googleEventId || e.source === 'google' || e.syncedWithGoogle;
        return isGoogleEvent;
    });
    
    // Save to respective localStorage keys
    localStorage.setItem('events', JSON.stringify(localEvents));
    localStorage.setItem('calendarEvents', JSON.stringify(googleEvents));
}

// ==================== SCHEDULE PAGE ====================
function initializeSchedulePage() {
    console.log('Initializing Schedule Page');
    const addClassBtn = document.getElementById('addClassBtn');
    const addClassModal = document.getElementById('addClassModal');
    const closeClassModal = document.getElementById('closeClassModal');
    const cancelClassBtn = document.getElementById('cancelClassBtn');
    const addClassForm = document.getElementById('addClassForm');
    const gecUnitsInput = document.getElementById('gecUnits');
    const lecUnitsInput = document.getElementById('lecUnits');
    const labUnitsInput = document.getElementById('labUnits');
    const totalUnitsInput = document.getElementById('totalUnits');
    
    // Class details modal elements
    const classDetailsModal = document.getElementById('classDetailsModal');
    const closeDetailsModal = document.getElementById('closeDetailsModal');
    const closeDetailsBtn = document.getElementById('closeDetailsBtn');
    const deleteClassBtn = document.getElementById('deleteClassBtn');
    
    console.log('Add Class Button:', addClassBtn);
    console.log('Add Class Modal:', addClassModal);
    
    if (!addClassBtn) return;
    
    // View toggle functionality
    const viewToggleBtns = document.querySelectorAll('.view-toggle-btn');
    const gridView = document.getElementById('gridView');
    const listView = document.getElementById('listView');
    
    viewToggleBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            viewToggleBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            if (view === 'grid') {
                gridView.style.display = 'block';
                listView.style.display = 'none';
            } else {
                gridView.style.display = 'none';
                listView.style.display = 'block';
            }
        });
    });
    
    // Open modal
    addClassBtn.addEventListener('click', () => {
        console.log('Add class button clicked');
        console.log('Add class modal:', addClassModal);
        
        // Reset form for adding new class
        delete addClassForm.dataset.editingId;
        document.querySelector('#addClassModal .class-modal-header h2').textContent = 'Add New Class';
        document.querySelector('#addClassModal .btn-submit').textContent = 'Add Class';
        
        addClassModal.classList.add('active');
        addClassForm.reset();
        calculateTotalUnits();
    });
    
    // Close modal
    const closeModal = () => {
        addClassModal.classList.remove('active');
        addClassForm.reset();
        delete addClassForm.dataset.editingId;
        document.querySelector('#addClassModal .class-modal-header h2').textContent = 'Add New Class';
        document.querySelector('#addClassModal .btn-submit').textContent = 'Add Class';
    };
    
    closeClassModal.addEventListener('click', closeModal);
    cancelClassBtn.addEventListener('click', closeModal);
    
    // Close modal when clicking outside
    addClassModal.addEventListener('click', (e) => {
        if (e.target === addClassModal) {
            closeModal();
        }
    });
    
    // Class details modal functionality
    const closeDetailsModalFunc = () => {
        classDetailsModal.classList.remove('active');
    };
    
    if (closeDetailsModal) {
        closeDetailsModal.addEventListener('click', closeDetailsModalFunc);
    }
    
    if (closeDetailsBtn) {
        closeDetailsBtn.addEventListener('click', closeDetailsModalFunc);
    }
    
    if (deleteClassBtn) {
        deleteClassBtn.addEventListener('click', () => {
            const classId = classDetailsModal.dataset.classId;
            if (classId) {
                deleteClass(classId);
                closeDetailsModalFunc();
            }
        });
    }
    
    // Edit class button
    const editClassBtn = document.getElementById('editClassBtn');
    if (editClassBtn) {
        editClassBtn.addEventListener('click', () => {
            const classId = classDetailsModal.dataset.classId;
            console.log('Edit button clicked, classId:', classId);
            if (classId) {
                // Get the class data
                const classes = getScheduleClasses();
                console.log('All classes:', classes);
                const classItem = classes.find(c => String(c.id) === String(classId));
                console.log('Found class item:', classItem);
                
                if (classItem) {
                    // Populate the form with existing data
                    document.getElementById('subjectCode').value = classItem.subjectCode;
                    document.getElementById('subjectName').value = classItem.subjectName;
                    document.getElementById('classType').value = classItem.classType;
                    document.getElementById('scheduleDay').value = classItem.scheduleDay;
                    document.getElementById('startTime').value = classItem.startTime;
                    document.getElementById('endTime').value = classItem.endTime;
                    document.getElementById('sectionRoom').value = classItem.sectionRoom;
                    gecUnitsInput.value = classItem.gecUnits || 0;
                    lecUnitsInput.value = classItem.lecUnits || 0;
                    labUnitsInput.value = classItem.labUnits || 0;
                    calculateTotalUnits();
                    
                    // Store the class ID in the form for editing
                    addClassForm.dataset.editingId = classId;
                    console.log('Set editingId in form:', addClassForm.dataset.editingId);
                    
                    // Change modal title and button text
                    document.querySelector('#addClassModal .class-modal-header h2').textContent = 'Edit Class';
                    document.querySelector('#addClassModal .btn-submit').textContent = 'Update Class';
                    
                    // Close details modal and open edit modal
                    closeDetailsModalFunc();
                    addClassModal.classList.add('active');
                } else {
                    console.error('Class item not found for ID:', classId);
                }
            } else {
                console.error('No classId in modal dataset');
            }
        });
    }
    
    // Close details modal when clicking outside
    if (classDetailsModal) {
        classDetailsModal.addEventListener('click', (e) => {
            if (e.target === classDetailsModal) {
                closeDetailsModalFunc();
            }
        });
    }
    
    // Auto-calculate total units
    const calculateTotalUnits = () => {
        const gecUnits = parseFloat(gecUnitsInput.value) || 0;
        const lecUnits = parseFloat(lecUnitsInput.value) || 0;
        const labUnits = parseFloat(labUnitsInput.value) || 0;
        const total = gecUnits + lecUnits + labUnits;
        totalUnitsInput.value = total.toFixed(1);
    };
    
    gecUnitsInput.addEventListener('input', calculateTotalUnits);
    lecUnitsInput.addEventListener('input', calculateTotalUnits);
    labUnitsInput.addEventListener('input', calculateTotalUnits);
    
    // Handle form submission
    addClassForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        // Collect form data
        const classData = {
            subjectCode: document.getElementById('subjectCode').value,
            subjectName: document.getElementById('subjectName').value,
            classType: document.getElementById('classType').value,
            scheduleDay: document.getElementById('scheduleDay').value,
            startTime: document.getElementById('startTime').value,
            endTime: document.getElementById('endTime').value,
            sectionRoom: document.getElementById('sectionRoom').value,
            gecUnits: parseFloat(gecUnitsInput.value) || 0,
            lecUnits: parseFloat(lecUnitsInput.value) || 0,
            labUnits: parseFloat(labUnitsInput.value) || 0,
            totalUnits: parseFloat(totalUnitsInput.value) || 0
        };
        
        // Format time for display
        const formatTime = (time24) => {
            const [hours, minutes] = time24.split(':');
            const hour = parseInt(hours);
            const ampm = hour >= 12 ? 'PM' : 'AM';
            const hour12 = hour % 12 || 12;
            return `${hour12}:${minutes}${ampm}`;
        };
        
        const scheduleDisplay = `${classData.scheduleDay} ${formatTime(classData.startTime)}-${formatTime(classData.endTime)}`;
        
        // Check if we're editing or adding
        const editingId = addClassForm.dataset.editingId;
        console.log('Form submission - editingId:', editingId);
        
        if (editingId) {
            // Update existing class
            classData.id = editingId;
            let classes = getScheduleClasses();
            console.log('Updating class. Looking for ID:', classData.id);
            console.log('Available classes:', classes.map(c => ({ id: c.id, name: c.subjectName })));
            const index = classes.findIndex(c => String(c.id) === String(classData.id));
            console.log('Found at index:', index);
            
            if (index !== -1) {
                classes[index] = classData;
                localStorage.setItem('scheduleClasses', JSON.stringify(classes));
                console.log('Class updated successfully');
                
                toast.success(`${classData.subjectCode} - ${classData.subjectName} updated successfully!`, {
                    title: 'Class Updated',
                    duration: 4000
                });
            } else {
                console.error('Could not find class to update at index:', index);
            }
        } else {
            // Save new class to localStorage
            saveClassToSchedule(classData);
            
            // Show success message
            toast.success(`${classData.subjectCode} - ${classData.subjectName} added successfully!`, {
                title: 'Class Added',
                duration: 4000
            });
        }
        
        // Close modal and refresh display
        closeModal();
        loadScheduleClasses();
    });
    
    // Load existing classes
    loadScheduleClasses();
    
    // Make class blocks clickable
    const classBlocks = document.querySelectorAll('.class-block');
    classBlocks.forEach(block => {
        block.addEventListener('click', () => {
            const className = block.querySelector('.class-name')?.textContent;
            const classTime = block.querySelector('.class-time')?.textContent;
            if (className && classTime) {
                toast.info(`${className}\n${classTime}`, {
                    title: 'Class Info',
                    duration: 3000
                });
            }
        });
    });
    
    // Update time display for featured class
    updateFeaturedClassTime();
}

function saveClassToSchedule(classData) {
    const classes = getScheduleClasses();
    const newId = Date.now();
    classes.push({
        ...classData,
        id: newId,
        createdAt: new Date().toISOString()
    });
    localStorage.setItem('scheduleClasses', JSON.stringify(classes));
    
    // Store the newly added ID temporarily for animation
    sessionStorage.setItem('newlyAddedClassId', newId);
}

function getScheduleClasses() {
    const classes = localStorage.getItem('scheduleClasses');
    return classes ? JSON.parse(classes) : [];
}

function loadScheduleClasses() {
    const classes = getScheduleClasses();
    const gridView = document.getElementById('gridView');
    const listView = document.getElementById('listView');
    
    if (!gridView || !listView) return;
    
    if (classes.length === 0) {
        const emptyState = `
            <div class="empty-schedule-state">
                <div class="empty-icon">📖</div>
                <p>No classes scheduled yet. Click + to add your first class!</p>
            </div>
        `;
        gridView.innerHTML = emptyState;
        listView.innerHTML = emptyState;
        return;
    }
    
    // Build Grid View (Timetable)
    buildTimetableView(classes, gridView);
    
    // Build List View
    buildListView(classes, listView);
}

function buildTimetableView(classes, container) {
    const dayOrder = ['M', 'T', 'W', 'TH', 'F', 'SAT', 'SUN'];
    const dayNames = {
        'M': 'Monday',
        'T': 'Tuesday',
        'W': 'Wednesday',
        'TH': 'Thursday',
        'F': 'Friday',
        'SAT': 'Saturday',
        'SUN': 'Sunday'
    };
    
    // Get newly added class ID for animation
    const newlyAddedId = sessionStorage.getItem('newlyAddedClassId');
    
    // Format time for display
    const formatTime = (time24) => {
        const [hours, minutes] = time24.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const hour12 = hour % 12 || 12;
        return `${hour12}:${minutes} ${ampm}`;
    };
    
    // Group classes by day and sort by time
    const classesByDay = {};
    dayOrder.forEach(day => {
        classesByDay[day] = classes
            .filter(c => c.scheduleDay === day)
            .sort((a, b) => a.startTime.localeCompare(b.startTime));
    });
    
    // Build simple table
    let html = '<div class="schedule-table-container">';
    html += '<table class="schedule-table">';
    html += '<thead><tr>';
    html += '<th>DAY</th>';
    html += '<th>SUBJECT</th>';
    html += '<th>TIME</th>';
    html += '</tr></thead>';
    html += '<tbody>';
    
    // Add classes row by row
    dayOrder.forEach(day => {
        const dayClasses = classesByDay[day];
        if (dayClasses && dayClasses.length > 0) {
            dayClasses.forEach((classItem, index) => {
                // Check if this is the newly added class
                const isNewlyAdded = newlyAddedId && String(classItem.id) === String(newlyAddedId);
                const animationClass = isNewlyAdded ? ' newly-added' : '';
                
                html += '<tr class="schedule-row' + animationClass + '">';
                
                // Show day name only for first class of the day
                if (index === 0) {
                    html += '<td class="day-cell" rowspan="' + dayClasses.length + '">' + dayNames[day] + '</td>';
                }
                
                html += '<td class="subject-cell" onclick="viewClassDetails(\'' + classItem.id + '\')">' + escapeHtml(classItem.subjectName) + '</td>';
                html += '<td class="time-cell" onclick="viewClassDetails(\'' + classItem.id + '\')">' + formatTime(classItem.startTime) + ' - ' + formatTime(classItem.endTime) + '</td>';
                html += '</tr>';
            });
        }
    });
    
    html += '</tbody></table>';
    html += '</div>';
    
    container.innerHTML = html;
    
    // Clear the newly added ID after rendering
    if (newlyAddedId) {
        setTimeout(() => {
            sessionStorage.removeItem('newlyAddedClassId');
        }, 2000);
    }
    
    // Add hover effect to highlight same-day schedules
    setTimeout(() => {
        const scheduleRows = container.querySelectorAll('.schedule-row');
        scheduleRows.forEach(row => {
            row.addEventListener('mouseenter', function() {
                // Find the day cell in this row or look backwards to find it
                let dayCell = this.querySelector('.day-cell');
                let currentRow = this;
                
                // If no day cell in current row, find the previous row with a day cell
                while (!dayCell && currentRow.previousElementSibling) {
                    currentRow = currentRow.previousElementSibling;
                    dayCell = currentRow.querySelector('.day-cell');
                }
                
                if (dayCell) {
                    // Get all rows that belong to this day
                    const dayName = dayCell.textContent.trim();
                    scheduleRows.forEach(r => {
                        const rDayCell = r.querySelector('.day-cell');
                        if (rDayCell && rDayCell.textContent.trim() === dayName) {
                            // This is the first row of the day group
                            r.classList.add('same-day-group');
                            // Highlight all subsequent rows until next day cell
                            let nextRow = r.nextElementSibling;
                            while (nextRow && !nextRow.querySelector('.day-cell')) {
                                nextRow.classList.add('same-day-group');
                                nextRow = nextRow.nextElementSibling;
                            }
                        }
                    });
                }
            });
            
            row.addEventListener('mouseleave', function() {
                scheduleRows.forEach(r => r.classList.remove('same-day-group'));
            });
        });
    }, 100);
}

function buildListView(classes, container) {
    const dayOrder = ['M', 'T', 'W', 'TH', 'F', 'SAT', 'SUN'];
    const dayNames = {
        'M': 'Monday',
        'T': 'Tuesday',
        'W': 'Wednesday',
        'TH': 'Thursday',
        'F': 'Friday',
        'SAT': 'Saturday',
        'SUN': 'Sunday'
    };
    
    const classesByDay = {};
    classes.forEach(classItem => {
        if (!classesByDay[classItem.scheduleDay]) {
            classesByDay[classItem.scheduleDay] = [];
        }
        classesByDay[classItem.scheduleDay].push(classItem);
    });
    
    // Sort classes within each day by start time
    Object.keys(classesByDay).forEach(day => {
        classesByDay[day].sort((a, b) => a.startTime.localeCompare(b.startTime));
    });
    
    // Build HTML - Day Grid
    let scheduleHTML = '<div class="day-grid-container">';
    scheduleHTML += '<div class="day-grid">';
    
    dayOrder.forEach(day => {
        const hasClasses = classesByDay[day] && classesByDay[day].length > 0;
        const classCount = hasClasses ? classesByDay[day].length : 0;
        
        scheduleHTML += `
            <div class="day-card ${hasClasses ? 'has-classes' : 'no-classes'}" data-day="${day}">
                <div class="day-card-header">
                    <h3>${dayNames[day]}</h3>
                </div>
                <div class="day-card-body">
                    <div class="class-count">${classCount}</div>
                    <div class="class-count-label">${classCount === 1 ? 'class' : 'classes'}</div>
                </div>
            </div>
        `;
    });
    
    scheduleHTML += '</div>';
    
    // Day details section (initially hidden)
    scheduleHTML += '<div class="day-details" id="dayDetails" style="display: none;">';
    scheduleHTML += '<div class="day-details-header">';
    scheduleHTML += '<h2 id="selectedDayName">Monday</h2>';
    scheduleHTML += '<button class="back-to-grid-btn" id="backToGridBtn">← Back to Week View</button>';
    scheduleHTML += '</div>';
    scheduleHTML += '<div class="day-classes-horizontal" id="dayClassesContainer"></div>';
    scheduleHTML += '</div>';
    
    scheduleHTML += '</div>';
    container.innerHTML = scheduleHTML;
    
    // Add click handlers to day cards
    const dayCards = container.querySelectorAll('.day-card.has-classes');
    const dayDetails = container.querySelector('#dayDetails');
    const dayGrid = container.querySelector('.day-grid');
    const backToGridBtn = container.querySelector('#backToGridBtn');
    const selectedDayName = container.querySelector('#selectedDayName');
    const dayClassesContainer = container.querySelector('#dayClassesContainer');
    
    dayCards.forEach(card => {
        card.addEventListener('click', () => {
            const day = card.dataset.day;
            const dayClasses = classesByDay[day];
            
            if (dayClasses && dayClasses.length > 0) {
                // Update header
                selectedDayName.textContent = dayNames[day];
                
                // Build horizontal class cards
                const formatTime = (time24) => {
                    const [hours, minutes] = time24.split(':');
                    const hour = parseInt(hours);
                    const ampm = hour >= 12 ? 'PM' : 'AM';
                    const hour12 = hour % 12 || 12;
                    return `${hour12}:${minutes}${ampm}`;
                };
                
                let classesHTML = '';
                dayClasses.forEach(classItem => {
                    classesHTML += `
                        <div class="class-card-horizontal" data-id="${classItem.id}" onclick="viewClassDetails('${classItem.id}')">
                            <div class="class-card-h-header">
                                <span class="class-type-badge ${classItem.classType.toLowerCase()}">${escapeHtml(classItem.classType)}</span>
                                <button class="delete-class-btn" onclick="event.stopPropagation(); deleteClass('${classItem.id}')">×</button>
                            </div>
                            <div class="class-card-h-body">
                                <h4 class="class-code">${escapeHtml(classItem.subjectCode)}</h4>
                                <p class="class-name">${escapeHtml(classItem.subjectName)}</p>
                                <div class="class-info-h">
                                    <span class="class-time">⏰ ${formatTime(classItem.startTime)} - ${formatTime(classItem.endTime)}</span>
                                    <span class="class-room">📍 ${escapeHtml(classItem.sectionRoom)}</span>
                                    <span class="class-units">📚 ${classItem.totalUnits} units</span>
                                </div>
                            </div>
                        </div>
                    `;
                });
                
                dayClassesContainer.innerHTML = classesHTML;
                
                // Show details, hide grid
                dayGrid.style.display = 'none';
                dayDetails.style.display = 'block';
            }
        });
    });
    
    // Back button handler
    if (backToGridBtn) {
        backToGridBtn.addEventListener('click', () => {
            dayDetails.style.display = 'none';
            dayGrid.style.display = 'grid';
        });
    }
}

function viewClassDetails(classId) {
    const classes = getScheduleClasses();
    const classItem = classes.find(c => String(c.id) === String(classId));
    
    if (classItem) {
        const formatTime = (time24) => {
            const [hours, minutes] = time24.split(':');
            const hour = parseInt(hours);
            const ampm = hour >= 12 ? 'PM' : 'AM';
            const hour12 = hour % 12 || 12;
            return `${hour12}:${minutes}${ampm}`;
        };
        
        const dayNames = {
            'M': 'Monday',
            'T': 'Tuesday',
            'W': 'Wednesday',
            'TH': 'Thursday',
            'F': 'Friday',
            'SAT': 'Saturday',
            'SUN': 'Sunday'
        };
        
        const typeNames = {
            'Lec': 'Lecture',
            'Lab': 'Laboratory',
            'GE': 'General Education Curriculum'
        };
        
        // Populate modal
        document.getElementById('detailSubjectCode').textContent = classItem.subjectCode;
        document.getElementById('detailSubjectName').textContent = classItem.subjectName;
        document.getElementById('detailClassType').textContent = typeNames[classItem.classType] || classItem.classType;
        document.getElementById('detailScheduleDay').textContent = dayNames[classItem.scheduleDay] || classItem.scheduleDay;
        document.getElementById('detailTime').textContent = `${formatTime(classItem.startTime)} - ${formatTime(classItem.endTime)}`;
        document.getElementById('detailSectionRoom').textContent = classItem.sectionRoom;
        document.getElementById('detailGecUnits').textContent = classItem.gecUnits || 0;
        document.getElementById('detailLecUnits').textContent = classItem.lecUnits || 0;
        document.getElementById('detailLabUnits').textContent = classItem.labUnits || 0;
        document.getElementById('detailTotalUnits').textContent = classItem.totalUnits || 0;
        
        // Store current class ID for deletion
        const modal = document.getElementById('classDetailsModal');
        modal.dataset.classId = classId;
        modal.classList.add('active');
    }
}

function deleteClass(classId) {
    let classes = getScheduleClasses();
    const classItem = classes.find(c => String(c.id) === String(classId));
    if (!classItem) return;
    
    classes = classes.filter(c => String(c.id) !== String(classId));
    localStorage.setItem('scheduleClasses', JSON.stringify(classes));
    loadScheduleClasses();
    
    // Show toast with undo
    toast.warning('Class deleted', {
        action: 'Undo',
        duration: 5000,
        onAction: () => {
            const currentClasses = getScheduleClasses();
            currentClasses.push(classItem);
            localStorage.setItem('scheduleClasses', JSON.stringify(currentClasses));
            loadScheduleClasses();
            toast.success('Class restored!');
        }
    });
}

function updateFeaturedClassTime() {
    const timeDisplay = document.querySelector('.class-time-display');
    if (!timeDisplay) return;
    
    // This would typically show the next upcoming class
    // For demo purposes, it's static
}

// Make functions globally accessible
window.deleteClass = deleteClass;
window.viewClassDetails = viewClassDetails;

// ==================== SETTINGS PAGE ====================
function initializeSettingsPage() {
    const settingsItems = document.querySelectorAll('.settings-item');
    const membershipBanner = document.querySelector('.membership-banner');
    
    // Settings items click handlers
    settingsItems.forEach(item => {
        item.addEventListener('click', () => {
            const label = item.querySelector('.settings-label').textContent;
            toast.info(`Opening: ${label}`, {
                title: 'Feature',
                duration: 2000
            });
        });
    });
    
    // Membership banner
    if (membershipBanner) {
        membershipBanner.addEventListener('click', () => {
            toast.info('Link your cloud storage for quick access!', {
                title: 'FolderDrive',
                duration: 3000
            });
        });
    }
}

// ==================== UTILITY FUNCTIONS ====================
function formatDate(date) {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
                   'July', 'August', 'September', 'October', 'November', 'December'];
    
    const dayName = days[date.getDay()];
    const monthName = months[date.getMonth()];
    const day = date.getDate();
    
    return `${dayName}, ${monthName} ${day}`;
}

// Update battery status (simulated)
function updateBatteryStatus() {
    const batteryElements = document.querySelectorAll('.battery');
    batteryElements.forEach(elem => {
        // In a real app, you'd use the Battery Status API
        elem.textContent = '🔋 78%';
    });
}

// Call on load
updateBatteryStatus();

// Make functions globally accessible
window.toggleTask = toggleTask;
window.editTask = editTask;
window.deleteTask = deleteTask;
window.deleteCourse = deleteCourse;

// Update the current date display on page load
function updateCurrentDate() {
    const dateElements = document.querySelectorAll('.date, .schedule-date');
    const today = new Date();
    const formattedDate = formatDate(today);
    
    dateElements.forEach(elem => {
        elem.textContent = formattedDate;
    });
}

// Call on load
updateBatteryStatus();
updateCurrentDate();

// ==========================================
// TOAST NOTIFICATION SYSTEM
// ==========================================

class ToastManager {
    constructor() {
        this.container = null;
        this.toasts = [];
        this.maxToasts = 1; // Maximum number of toasts shown at once
        this.init();
    }

    init() {
        // Create toast container if it doesn't exist
        if (!document.querySelector('.toast-container')) {
            this.container = document.createElement('div');
            this.container.className = 'toast-container';
            document.body.appendChild(this.container);
        } else {
            this.container = document.querySelector('.toast-container');
        }
    }

    show(message, type = 'info', options = {}) {
        const toast = {
            id: Date.now(),
            message,
            type,
            title: options.title || this.getDefaultTitle(type),
            duration: options.duration || 4000,
            action: options.action || null,
            onAction: options.onAction || null
        };

        // Check if we've reached the maximum number of toasts
        if (this.toasts.length >= this.maxToasts) {
            // Remove the oldest toast (first one) quickly
            const oldestToast = this.toasts[0];
            this.dismiss(oldestToast.id, true); // Pass true for quick dismissal
        }

        this.toasts.push(toast);
        this.render(toast);

        // Auto dismiss
        if (toast.duration > 0) {
            setTimeout(() => {
                this.dismiss(toast.id);
            }, toast.duration);
        }

        return toast.id;
    }

    getDefaultTitle(type) {
        const titles = {
            success: 'Success',
            error: 'Error',
            info: 'Info',
            warning: 'Warning'
        };
        return titles[type] || 'Notification';
    }

    getIcon(type) {
        const icons = {
            success: '✓',
            error: '✕',
            info: 'ℹ',
            warning: '⚠'
        };
        return icons[type] || 'ℹ';
    }

    render(toast) {
        const toastEl = document.createElement('div');
        toastEl.className = `toast ${toast.type}`;
        toastEl.dataset.toastId = toast.id;

        toastEl.innerHTML = `
            <div class="toast-icon">${this.getIcon(toast.type)}</div>
            <div class="toast-content">
                <div class="toast-title">${toast.title}</div>
                <div class="toast-message">${toast.message}</div>
                ${toast.action ? `
                    <div class="toast-actions">
                        <button class="toast-action-btn primary" data-action="confirm">
                            ${toast.action}
                        </button>
                    </div>
                ` : ''}
            </div>
            <button class="toast-close">×</button>
            <div class="toast-progress" style="animation-duration: ${toast.duration}ms"></div>
        `;

        // Event listeners
        const closeBtn = toastEl.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => this.dismiss(toast.id));

        if (toast.action && toast.onAction) {
            const actionBtn = toastEl.querySelector('.toast-action-btn');
            actionBtn.addEventListener('click', () => {
                toast.onAction();
                this.dismiss(toast.id);
            });
        }

        this.container.appendChild(toastEl);
    }

    dismiss(toastId, quick = false) {
        const toastEl = this.container.querySelector(`[data-toast-id="${toastId}"]`);
        if (toastEl) {
            toastEl.classList.add('hiding');
            const delay = quick ? 0 : 300; // No delay for quick dismissal
            setTimeout(() => {
                toastEl.remove();
                this.toasts = this.toasts.filter(t => t.id !== toastId);
            }, delay);
        }
    }

    success(message, options = {}) {
        return this.show(message, 'success', options);
    }

    error(message, options = {}) {
        return this.show(message, 'error', options);
    }

    info(message, options = {}) {
        return this.show(message, 'info', options);
    }

    warning(message, options = {}) {
        return this.show(message, 'warning', options);
    }
}

// Initialize global toast manager
const toast = new ToastManager();
window.toast = toast;

// ==========================================
// LOADING SYSTEM
// ==========================================

class LoadingManager {
    constructor() {
        this.overlay = null;
    }

    show(message = 'Loading...') {
        if (!this.overlay) {
            this.overlay = document.createElement('div');
            this.overlay.className = 'loading-overlay';
            this.overlay.innerHTML = `
                <div class="loading-spinner large"></div>
                <div class="loading-text">${message}</div>
            `;
            document.body.appendChild(this.overlay);
        }
    }

    hide() {
        if (this.overlay) {
            this.overlay.remove();
            this.overlay = null;
        }
    }

    showSpinner(element, size = 'small') {
        const spinner = document.createElement('div');
        spinner.className = `loading-spinner ${size}`;
        element.appendChild(spinner);
        return spinner;
    }

    createSkeleton(count = 3) {
        const skeletons = [];
        for (let i = 0; i < count; i++) {
            const skeleton = document.createElement('div');
            skeleton.className = 'skeleton skeleton-task';
            skeleton.innerHTML = `
                <div class="skeleton-line"></div>
                <div class="skeleton-line short"></div>
            `;
            skeletons.push(skeleton);
        }
        return skeletons;
    }
}

const loading = new LoadingManager();
window.loading = loading;

// ==========================================
// DARK MODE SYSTEM
// ==========================================

class DarkModeManager {
    constructor() {
        this.darkMode = this.loadPreference();
        this.init();
    }

    init() {
        // Apply saved preference
        if (this.darkMode) {
            document.documentElement.setAttribute('data-theme', 'dark');
        }

        // Create toggle button if it doesn't exist
        if (!document.querySelector('.dark-mode-toggle')) {
            this.createToggleButton();
        }

        // Listen for system preference changes
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
            if (!localStorage.getItem('darkModePreference')) {
                this.setDarkMode(e.matches);
            }
        });
    }

    createToggleButton() {
        const button = document.createElement('button');
        button.className = 'dark-mode-toggle';
        button.innerHTML = this.darkMode ? '☀️' : '🌙';
        button.title = 'Toggle Dark Mode';
        button.addEventListener('click', () => this.toggle());
        document.body.appendChild(button);
        this.button = button;
    }

    toggle() {
        // Add animation class
        if (this.button) {
            this.button.classList.add('switching');
            // Remove animation class after animation completes
            setTimeout(() => {
                this.button.classList.remove('switching');
            }, 600); // Match the animation duration
        }
        
        this.setDarkMode(!this.darkMode);
    }

    setDarkMode(enabled) {
        this.darkMode = enabled;
        
        if (enabled) {
            document.documentElement.setAttribute('data-theme', 'dark');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }

        // Update button icon
        if (this.button) {
            this.button.innerHTML = enabled ? '☀️' : '🌙';
        }

        // Save preference
        this.savePreference(enabled);

        // Show toast
        toast.success(`${enabled ? 'Dark' : 'Light'} mode activated`, {
            duration: 2000
        });
    }

    savePreference(enabled) {
        localStorage.setItem('darkModePreference', JSON.stringify(enabled));
    }

    loadPreference() {
        const saved = localStorage.getItem('darkModePreference');
        if (saved !== null) {
            return JSON.parse(saved);
        }
        // Default to system preference
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
}

// Initialize dark mode
const darkMode = new DarkModeManager();
window.darkMode = darkMode;

// ==========================================
// ENHANCED TASK MANAGEMENT WITH PRIORITY & NOTES
// ==========================================

// Update existing task save function to include priority and notes
const originalSaveTasks = window.saveTasks || function() {};

function enhancedSaveTask(taskData) {
    const tasks = JSON.parse(localStorage.getItem('studentPlannerTasks') || '[]');
    
    const task = {
        id: Date.now(),
        text: taskData.text,
        date: taskData.date,
        time: taskData.time,
        course: taskData.course,
        priority: taskData.priority || 'none',
        notes: taskData.notes || '',
        completed: false,
        createdAt: new Date().toISOString(),
        order: tasks.length
    };
    
    tasks.push(task);
    localStorage.setItem('studentPlannerTasks', JSON.stringify(tasks));
    
    // Show success toast with undo
    const toastId = toast.success('Task added successfully!', {
        action: 'Undo',
        duration: 5000,
        onAction: () => {
            const allTasks = JSON.parse(localStorage.getItem('studentPlannerTasks') || '[]');
            const filtered = allTasks.filter(t => t.id !== task.id);
            localStorage.setItem('studentPlannerTasks', JSON.stringify(filtered));
            if (window.loadTasks) loadTasks();
            toast.info('Task removed');
        }
    });
    
    return task;
}

// Enhanced delete with undo
function enhancedDeleteTask(taskId) {
    const tasks = JSON.parse(localStorage.getItem('studentPlannerTasks') || '[]');
    const task = tasks.find(t => t.id === taskId);
    
    if (!task) return;
    
    const filtered = tasks.filter(t => t.id !== taskId);
    localStorage.setItem('studentPlannerTasks', JSON.stringify(filtered));
    
    // Show toast with undo
    toast.warning('Task deleted', {
        action: 'Undo',
        duration: 5000,
        onAction: () => {
            const currentTasks = JSON.parse(localStorage.getItem('studentPlannerTasks') || '[]');
            currentTasks.push(task);
            localStorage.setItem('studentPlannerTasks', JSON.stringify(currentTasks));
            if (window.loadTasks) loadTasks();
            toast.success('Task restored');
        }
    });
    
    if (window.loadTasks) loadTasks();
}

// Override global delete function
window.deleteTask = enhancedDeleteTask;

// ==========================================
// DRAG & DROP SYSTEM
// ==========================================

class DragDropManager {
    constructor(listSelector, itemSelector) {
        this.listElement = document.querySelector(listSelector);
        this.itemSelector = itemSelector;
        this.draggedElement = null;
        this.init();
    }

    init() {
        if (!this.listElement) return;
        
        this.listElement.addEventListener('dragstart', (e) => this.handleDragStart(e));
        this.listElement.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.listElement.addEventListener('drop', (e) => this.handleDrop(e));
        this.listElement.addEventListener('dragend', (e) => this.handleDragEnd(e));
    }

    handleDragStart(e) {
        if (e.target.matches(this.itemSelector)) {
            this.draggedElement = e.target;
            e.target.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/html', e.target.innerHTML);
        }
    }

    handleDragOver(e) {
        if (e.preventDefault) {
            e.preventDefault();
        }
        
        e.dataTransfer.dropEffect = 'move';
        
        const afterElement = this.getDragAfterElement(e.clientY);
        const draggable = this.draggedElement;
        
        if (afterElement == null) {
            this.listElement.appendChild(draggable);
        } else {
            this.listElement.insertBefore(draggable, afterElement);
        }
        
        return false;
    }

    handleDrop(e) {
        if (e.stopPropagation) {
            e.stopPropagation();
        }
        
        this.saveNewOrder();
        toast.info('Task order updated');
        
        return false;
    }

    handleDragEnd(e) {
        e.target.classList.remove('dragging');
        document.querySelectorAll(this.itemSelector).forEach(item => {
            item.classList.remove('drag-over');
        });
    }

    getDragAfterElement(y) {
        const draggableElements = [...this.listElement.querySelectorAll(`${this.itemSelector}:not(.dragging)`)];
        
        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            
            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    saveNewOrder() {
        const tasks = JSON.parse(localStorage.getItem('studentPlannerTasks') || '[]');
        const items = this.listElement.querySelectorAll(this.itemSelector);
        
        items.forEach((item, index) => {
            const taskId = item.dataset.taskId;
            const task = tasks.find(t => String(t.id) === String(taskId));
            if (task) {
                task.order = index;
            }
        });
        
        localStorage.setItem('studentPlannerTasks', JSON.stringify(tasks));
    }
}

// ==========================================
// SEARCH & FILTER SYSTEM
// ==========================================

class SearchFilterManager {
    constructor(searchInputId, filterCallback) {
        this.searchInput = document.getElementById(searchInputId);
        this.filterCallback = filterCallback;
        this.activeFilters = {
            search: '',
            priority: 'all',
            course: 'all',
            date: 'all'
        };
        this.init();
    }

    init() {
        if (!this.searchInput) return;
        
        // Search input with debounce
        this.searchInput.addEventListener('input', this.debounce((e) => {
            this.activeFilters.search = e.target.value.toLowerCase();
            this.applyFilters();
        }, 300));
    }

    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    setFilter(type, value) {
        this.activeFilters[type] = value;
        this.applyFilters();
    }

    applyFilters() {
        if (this.filterCallback) {
            this.filterCallback(this.activeFilters);
        }
    }

    highlightText(text, search) {
        if (!search) return text;
        
        const regex = new RegExp(`(${search})`, 'gi');
        return text.replace(regex, '<span class="search-highlight">$1</span>');
    }
}

// ==========================================
// ANIMATION HELPERS
// ==========================================

function addFadeInAnimation(elements) {
    elements.forEach((element, index) => {
        element.classList.add('fade-in-up');
        element.style.animationDelay = `${index * 0.05}s`;
    });
}

function addStaggeredAnimation(container, itemSelector) {
    const items = container.querySelectorAll(itemSelector);
    items.forEach((item, index) => {
        item.classList.add('animate');
        item.style.animationDelay = `${index * 0.05}s`;
    });
}

// ==========================================
// INITIALIZE NEW FEATURES ON PAGE LOAD
// ==========================================

document.addEventListener('DOMContentLoaded', function() {
    // Add page transition
    document.body.classList.add('page-transition');
    
    // Initialize on todo page
    if (window.location.pathname.includes('index.html') || window.location.pathname.endsWith('/')) {
        // Add drag handles to tasks
        setTimeout(() => {
            const tasks = document.querySelectorAll('.task-item');
            tasks.forEach(task => {
                task.setAttribute('draggable', 'true');
                
                // Add drag handle icon
                if (!task.querySelector('.drag-handle')) {
                    const handle = document.createElement('span');
                    handle.className = 'drag-handle';
                    handle.innerHTML = '⋮⋮';
                    task.style.position = 'relative';
                    task.style.paddingLeft = '40px';
                    task.insertBefore(handle, task.firstChild);
                }
                
                // Add expand toggle
                if (!task.querySelector('.expand-toggle')) {
                    const toggle = document.createElement('button');
                    toggle.className = 'expand-toggle';
                    toggle.innerHTML = '▼';
                    toggle.onclick = (e) => {
                        e.stopPropagation();
                        task.classList.toggle('expanded');
                    };
                    task.appendChild(toggle);
                }
            });
            
            // Initialize drag and drop
            new DragDropManager('#todoList', '.task-item');
        }, 500);
    }
});

// Export for global use
window.enhancedSaveTask = enhancedSaveTask;
window.addFadeInAnimation = addFadeInAnimation;
window.addStaggeredAnimation = addStaggeredAnimation;

// ==================== ENHANCED STREAK SYSTEM ====================

// Get streak data from localStorage
function getStreakData() {
    const data = localStorage.getItem('studentPlannerStreak');
    if (!data) {
        const initialData = {
            currentStreak: 0,
            longestStreak: 0,
            lastCompletionDate: null,
            streakHistory: [],
            lastCheckedDate: new Date().toDateString()
        };
        // Initialize in localStorage
        saveStreakData(initialData);
        return initialData;
    }
    return JSON.parse(data);
}

// Save streak data to localStorage
function saveStreakData(data) {
    localStorage.setItem('studentPlannerStreak', JSON.stringify(data));
}

// Validate and update streak based on current date
function validateStreak() {
    const streakData = getStreakData();
    const today = new Date().toDateString();
    const lastDate = streakData.lastCompletionDate ? new Date(streakData.lastCompletionDate).toDateString() : null;
    
    if (!lastDate) {
        // No streak yet
        return streakData;
    }
    
    const lastCompletionTime = new Date(streakData.lastCompletionDate).getTime();
    const todayTime = new Date(today).getTime();
    const daysDifference = Math.floor((todayTime - lastCompletionTime) / (1000 * 60 * 60 * 24));
    
    // If more than 1 day gap (skipped a day), reset streak
    if (daysDifference > 1) {
        console.log(`Streak reset: ${daysDifference} days since last completion`);
        streakData.currentStreak = 0;
        streakData.lastCompletionDate = null;
        saveStreakData(streakData);
    }
    
    return streakData;
}

// Update streak when a task is completed
function updateStreakOnTaskComplete() {
    const streakData = validateStreak();
    const today = new Date().toDateString();
    const lastDate = streakData.lastCompletionDate ? new Date(streakData.lastCompletionDate).toDateString() : null;
    
    let isFirstTaskToday = false;
    
    // Check if already completed a task today
    if (lastDate === today) {
        // Already counted for today, no change
        return { ...streakData, isFirstTaskToday: false };
    }
    
    isFirstTaskToday = true;
    
    // Check if this continues the streak (yesterday) or starts new
    if (lastDate) {
        const lastTime = new Date(lastDate).getTime();
        const todayTime = new Date(today).getTime();
        const daysDiff = Math.floor((todayTime - lastTime) / (1000 * 60 * 60 * 24));
        
        if (daysDiff === 1) {
            // Continuing streak
            streakData.currentStreak++;
        } else if (daysDiff === 0) {
            // Same day, already counted
            return { ...streakData, isFirstTaskToday: false };
        } else {
            // Gap detected, start fresh
            streakData.currentStreak = 1;
        }
    } else {
        // Starting new streak
        streakData.currentStreak = 1;
    }
    
    // Update longest streak
    if (streakData.currentStreak > streakData.longestStreak) {
        streakData.longestStreak = streakData.currentStreak;
    }
    
    // Update last completion date
    streakData.lastCompletionDate = new Date().toISOString();
    streakData.lastCheckedDate = today;
    
    // Add to history
    streakData.streakHistory = streakData.streakHistory || [];
    streakData.streakHistory.push({
        date: new Date().toISOString(),
        streak: streakData.currentStreak
    });
    
    // Keep only last 365 days of history
    if (streakData.streakHistory.length > 365) {
        streakData.streakHistory = streakData.streakHistory.slice(-365);
    }
    
    // Save updated data
    saveStreakData(streakData);
    
    // Show milestone notifications only on first task of the day
    if (isFirstTaskToday) {
        showStreakMilestone(streakData.currentStreak);
    }
    
    return { ...streakData, isFirstTaskToday };
}

// Show streak milestone notifications
function showStreakMilestone(streak) {
    const milestones = {
        1: { emoji: '🎯', message: 'Great start!' },
        3: { emoji: '🔥', message: '3-day streak!' },
        7: { emoji: '⭐', message: '1 week streak!' },
        14: { emoji: '💪', message: '2 week streak!' },
        21: { emoji: '🏆', message: '3 week streak!' },
        30: { emoji: '👑', message: '1 month streak!' },
        60: { emoji: '💎', message: '2 month streak!' },
        90: { emoji: '🌟', message: '3 month streak!' },
        100: { emoji: '🎊', message: '100-day streak!' },
        365: { emoji: '🎉', message: '1 YEAR STREAK!' }
    };
    
    if (milestones[streak]) {
        const milestone = milestones[streak];
        toast.success(`${milestone.emoji} ${milestone.message}`, {
            title: 'Streak Milestone!',
            duration: 4000
        });
        
        // Confetti for major milestones
        if ([7, 30, 100, 365].includes(streak)) {
            triggerConfetti();
        }
    }
}

// Trigger confetti animation
function triggerConfetti() {
    // Simple confetti effect using emojis
    const confettiEmojis = ['🎉', '🎊', '⭐', '✨', '🌟', '💫', '🔥'];
    const container = document.body;
    
    for (let i = 0; i < 30; i++) {
        setTimeout(() => {
            const confetti = document.createElement('div');
            confetti.textContent = confettiEmojis[Math.floor(Math.random() * confettiEmojis.length)];
            confetti.style.position = 'fixed';
            confetti.style.left = Math.random() * 100 + '%';
            confetti.style.top = '-50px';
            confetti.style.fontSize = '24px';
            confetti.style.zIndex = '10000';
            confetti.style.pointerEvents = 'none';
            confetti.style.transition = 'all 2s ease-out';
            
            container.appendChild(confetti);
            
            setTimeout(() => {
                confetti.style.top = '100vh';
                confetti.style.transform = `rotate(${Math.random() * 360}deg)`;
                confetti.style.opacity = '0';
            }, 10);
            
            setTimeout(() => {
                confetti.remove();
            }, 2100);
        }, i * 50);
    }
}

// Check streak on uncomplete (prevent gaming)
function checkStreakOnUncomplete() {
    // When uncompleting, we need to recalculate based on remaining completed tasks
    const tasks = getTasks();
    const today = new Date().toDateString();
    
    // Check if there are still completed tasks today
    const hasCompletedToday = tasks.some(task => 
        task.completed && 
        task.completedDate && 
        new Date(task.completedDate).toDateString() === today
    );
    
    if (!hasCompletedToday) {
        // No more completed tasks today, need to recalculate streak
        recalculateStreakFromHistory();
    }
}

// Recalculate streak from task history
function recalculateStreakFromHistory() {
    const tasks = getTasks();
    let streak = 0;
    let currentDate = new Date();
    let foundGap = false;
    
    // Go backwards from today
    for (let i = 0; i < 365 && !foundGap; i++) {
        const dateStr = currentDate.toDateString();
        const hasCompletion = tasks.some(task => 
            task.completed && 
            task.completedDate && 
            new Date(task.completedDate).toDateString() === dateStr
        );
        
        if (hasCompletion) {
            streak++;
            currentDate.setDate(currentDate.getDate() - 1);
        } else {
            // Check if it's today (might not have completed any yet)
            if (i === 0 && dateStr === new Date().toDateString()) {
                currentDate.setDate(currentDate.getDate() - 1);
                continue;
            }
            foundGap = true;
        }
    }
    
    // Update streak data
    const streakData = getStreakData();
    streakData.currentStreak = streak;
    
    if (streak > 0) {
        // Find the last completion date
        const completedTasks = tasks
            .filter(task => task.completed && task.completedDate)
            .sort((a, b) => new Date(b.completedDate) - new Date(a.completedDate));
        
        if (completedTasks.length > 0) {
            streakData.lastCompletionDate = completedTasks[0].completedDate;
        }
    } else {
        streakData.lastCompletionDate = null;
    }
    
    saveStreakData(streakData);
}

// Get current streak (always up-to-date)
function getCurrentStreak() {
    const streakData = validateStreak();
    return streakData.currentStreak;
}

// Get longest streak
function getLongestStreak() {
    const streakData = getStreakData();
    return streakData.longestStreak;
}

// Display streak on any page
function displayStreakCounter(elementId) {
    const streak = getCurrentStreak();
    const element = document.getElementById(elementId);
    
    if (element) {
        if (streak > 0) {
            element.innerHTML = `🔥 ${streak} day${streak !== 1 ? 's' : ''} streak`;
            element.style.display = 'flex';
        } else {
            element.style.display = 'none';
        }
    }
}

// ==================== STATISTICS PAGE ====================
function initializeStatisticsPage() {
    console.log('Initializing Statistics Page');
    
    // Calculate and display all statistics
    calculateTodayStats();
    calculateWeeklyStats();
    calculateMonthlyStats();
    calculateStreak();
    calculateCompletionRate();
    displayCourseActivity();
    displayWeeklyChart();
    updateAchievements();
}

// Calculate today's completed tasks
function calculateTodayStats() {
    const tasks = getTasks();
    const today = new Date().toDateString();
    
    const todayCompleted = tasks.filter(task => {
        return task.completed && task.completedDate && 
               new Date(task.completedDate).toDateString() === today;
    }).length;
    
    const todayPending = tasks.filter(task => !task.completed).length;
    
    document.getElementById('todayCompletedCount').textContent = todayCompleted;
    document.getElementById('pendingTasksCount').textContent = todayPending;
}

// Calculate weekly statistics
function calculateWeeklyStats() {
    const tasks = getTasks();
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const weeklyTasks = tasks.filter(task => {
        const taskDate = task.dateAdded ? new Date(task.dateAdded) : new Date();
        return taskDate >= weekAgo;
    });
    
    const weeklyCompleted = weeklyTasks.filter(task => task.completed).length;
    const weeklyTotal = weeklyTasks.length;
    
    const percentage = weeklyTotal > 0 ? Math.round((weeklyCompleted / weeklyTotal) * 100) : 0;
    
    const progressBar = document.querySelector('#weeklyProgress .progress-fill');
    const progressText = document.getElementById('weeklyProgressText');
    
    if (progressBar) {
        progressBar.style.width = percentage + '%';
        progressBar.style.background = percentage >= 75 ? '#4CAF50' : percentage >= 50 ? '#FF9800' : '#2196F3';
    }
    
    if (progressText) {
        progressText.textContent = `${weeklyCompleted} of ${weeklyTotal} tasks completed`;
    }
}

// Calculate monthly statistics
function calculateMonthlyStats() {
    const tasks = getTasks();
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const monthlyTasks = tasks.filter(task => {
        const taskDate = task.dateAdded ? new Date(task.dateAdded) : new Date();
        return taskDate >= monthStart;
    });
    
    const monthlyTotal = monthlyTasks.length;
    const monthlyCompleted = monthlyTasks.filter(task => task.completed).length;
    const monthlyOngoing = monthlyTotal - monthlyCompleted;
    const monthlySuccessRate = monthlyTotal > 0 ? Math.round((monthlyCompleted / monthlyTotal) * 100) : 0;
    
    document.getElementById('monthlyTotalTasks').textContent = monthlyTotal;
    document.getElementById('monthlyCompletedTasks').textContent = monthlyCompleted;
    document.getElementById('monthlyOngoingTasks').textContent = monthlyOngoing;
    document.getElementById('monthlySuccessRate').textContent = monthlySuccessRate + '%';
}

// Calculate streak
function calculateStreak() {
    // Use the new persistent streak system
    const streakData = validateStreak();
    const currentStreak = streakData.currentStreak;
    const longestStreak = streakData.longestStreak;
    
    // Display current streak
    const streakText = currentStreak === 1 ? '1 day' : `${currentStreak} days`;
    const streakElement = document.getElementById('currentStreak');
    if (streakElement) {
        streakElement.textContent = streakText;
        
        // Add fire emoji for active streaks
        if (currentStreak > 0) {
            streakElement.innerHTML = `🔥 ${streakText}`;
        }
    }
    
    // Display longest streak if available and different from current
    const longestStreakElement = document.getElementById('longestStreak');
    if (longestStreakElement && longestStreak > currentStreak) {
        longestStreakElement.textContent = `Best: ${longestStreak} day${longestStreak !== 1 ? 's' : ''}`;
        longestStreakElement.style.display = 'block';
    }
}

// Calculate overall completion rate
function calculateCompletionRate() {
    const tasks = getTasks();
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.completed).length;
    
    const rate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    document.getElementById('completionRate').textContent = rate + '%';
}

// Display course activity
function displayCourseActivity() {
    const courses = JSON.parse(localStorage.getItem('courses') || '[]');
    const tasks = getTasks();
    const container = document.getElementById('courseActivityList');
    
    // Check if element exists (statistics page may not have this element)
    if (!container) return;
    
    if (courses.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📁</div>
                <p>No course data available yet</p>
            </div>
        `;
        return;
    }
    
    // Count tasks per course
    const courseTaskCount = {};
    tasks.forEach(task => {
        if (task.course) {
            courseTaskCount[task.course] = (courseTaskCount[task.course] || 0) + 1;
        }
    });
    
    // Sort courses by task count
    const sortedCourses = Object.entries(courseTaskCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5); // Top 5 courses
    
    if (sortedCourses.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📁</div>
                <p>No course activity yet</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = sortedCourses.map(([courseName, count]) => {
        const course = courses.find(c => c.name === courseName);
        const color = course?.color || '#4CAF50';
        
        return `
            <div class="course-activity-item">
                <div class="course-color-indicator" style="background-color: ${color}"></div>
                <div class="course-activity-info">
                    <p class="course-activity-name">${courseName}</p>
                    <p class="course-activity-count">${count} task${count !== 1 ? 's' : ''}</p>
                </div>
                <div class="course-activity-bar">
                    <div class="course-activity-fill" style="width: ${Math.min(count * 10, 100)}%; background-color: ${color}"></div>
                </div>
            </div>
        `;
    }).join('');
}

// Display weekly completion chart
function displayWeeklyChart() {
    const tasks = getTasks();
    const now = new Date();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    // Get the start of the current week (Sunday)
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);
    
    // Count completions for each day of the week
    const dailyCounts = Array(7).fill(0);
    
    tasks.forEach(task => {
        if (task.completed && task.completedDate) {
            const completedDate = new Date(task.completedDate);
            const daysDiff = Math.floor((completedDate - weekStart) / (24 * 60 * 60 * 1000));
            
            if (daysDiff >= 0 && daysDiff < 7) {
                dailyCounts[daysDiff]++;
            }
        }
    });
    
    // Find max count for scaling
    const maxCount = Math.max(...dailyCounts, 1);
    
    // Update chart bars
    const chartBars = document.querySelectorAll('#completionChart .chart-bar');
    chartBars.forEach((bar, index) => {
        const fill = bar.querySelector('.bar-fill');
        const count = dailyCounts[index];
        const percentage = (count / maxCount) * 100;
        
        if (fill) {
            fill.style.height = percentage + '%';
            fill.setAttribute('data-count', count);
            
            // Add tooltip
            bar.title = `${dayNames[index]}: ${count} task${count !== 1 ? 's' : ''} completed`;
        }
    });
}

// Update achievements
function updateAchievements() {
    const tasks = getTasks();
    const completedTasks = tasks.filter(task => task.completed);
    const achievementsGrid = document.getElementById('achievementsGrid');
    
    // Check achievements
    const achievements = {
        'first-task': completedTasks.length >= 1,
        'week-streak': parseInt(document.getElementById('currentStreak').textContent) >= 7,
        'perfect-week': checkPerfectWeek(),
        'task-master': completedTasks.length >= 100
    };
    
    // Update badge states
    Object.entries(achievements).forEach(([achievement, unlocked]) => {
        const badge = achievementsGrid.querySelector(`[data-achievement="${achievement}"]`);
        if (badge && unlocked) {
            badge.classList.remove('locked');
            badge.classList.add('unlocked');
        }
    });
}

// Check if user completed all tasks this week
function checkPerfectWeek() {
    const tasks = getTasks();
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const weeklyTasks = tasks.filter(task => {
        const taskDate = task.dateAdded ? new Date(task.dateAdded) : new Date();
        return taskDate >= weekAgo;
    });
    
    if (weeklyTasks.length === 0) return false;
    
    return weeklyTasks.every(task => task.completed);
}

// ===================================
// NOTES SYSTEM
// ===================================

// Get notes from localStorage
function getNotes() {
    return JSON.parse(localStorage.getItem('notes')) || [];
}

// Save notes to localStorage
function saveNotes(notes) {
    localStorage.setItem('notes', JSON.stringify(notes));
}

// Initialize Notes Page
if (window.location.pathname.includes('notes.html') || 
    window.location.pathname.endsWith('notes') || 
    window.location.pathname.endsWith('/notes/') ||
    document.getElementById('addNoteBtn')) {
    let currentNoteType = null;
    let editingNoteId = null;
    let currentFilter = 'all';
    let searchQuery = '';

    // Load courses into dropdown
    function loadCoursesIntoNoteDropdown() {
        const noteCourse = document.getElementById('noteCourse');
        if (!noteCourse) return;

        const courses = getCourses();
        noteCourse.innerHTML = '<option value="">No course</option>';

        courses.forEach(course => {
            const option = document.createElement('option');
            option.value = course.id;
            option.textContent = course.name;
            noteCourse.appendChild(option);
        });
    }

    // Display notes
    function displayNotes() {
        const notesGrid = document.getElementById('notesGrid');
        const emptyState = document.getElementById('emptyState');
        
        if (!notesGrid) return;

        let notes = getNotes();

        // Apply filter
        if (currentFilter !== 'all') {
            notes = notes.filter(note => note.type === currentFilter);
        }

        // Apply search
        if (searchQuery) {
            notes = notes.filter(note => {
                const searchLower = searchQuery.toLowerCase();
                const titleMatch = note.title.toLowerCase().includes(searchLower);
                const contentMatch = note.content && note.content.toLowerCase().includes(searchLower);
                return titleMatch || contentMatch;
            });
        }

        // Sort by updated date (newest first)
        notes.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

        if (notes.length === 0) {
            notesGrid.style.display = 'none';
            emptyState.style.display = 'block';
        } else {
            notesGrid.style.display = 'grid';
            emptyState.style.display = 'none';

            notesGrid.innerHTML = notes.map(note => {
                const courses = getCourses();
                const course = note.courseId ? courses.find(c => c.id == note.courseId) : null;
                const typeIcons = {
                    text: '📄',
                    checklist: '✅',
                    richtext: '📝',
                    markdown: '�',
                    code: '💻'
                };

                let previewContent = '';
                
                if (note.type === 'text') {
                    previewContent = `<div class="note-preview">${note.content || 'No content'}</div>`;
                } else if (note.type === 'checklist') {
                    const items = note.items || [];
                    const previewItems = items.slice(0, 3);
                    previewContent = `
                        <div class="note-preview">
                            ${previewItems.map((item, index) => `
                                <div class="checklist-preview-item ${item.checked ? 'completed' : ''}" data-note-id="${note.id}" data-item-index="${index}">
                                    <input type="checkbox" class="checklist-checkbox" ${item.checked ? 'checked' : ''} onclick="event.stopPropagation(); toggleChecklistItem('${note.id}', ${index})">
                                    <span>${item.text}</span>
                                </div>
                            `).join('')}
                            ${items.length > 3 ? `<div style="margin-top: 8px; font-size: 12px; color: var(--text-secondary);">+${items.length - 3} more items</div>` : ''}
                        </div>
                    `;
                } else if (note.type === 'richtext') {
                    const preview = note.content || '<p>No content</p>';
                    // Strip HTML tags for preview or show formatted
                    previewContent = `<div class="note-preview richtext-preview">${preview}</div>`;
                } else if (note.type === 'markdown') {
                    const preview = note.content ? parseMarkdownSimple(note.content) : 'No content';
                    previewContent = `<div class="note-preview markdown-preview">${preview}</div>`;
                } else if (note.type === 'code') {
                    const lines = (note.content || '// No code').split('\n');
                    const previewLines = lines.slice(0, 4);
                    const hasMore = lines.length > 4;
                    
                    // Generate line numbers
                    let lineNumbersHtml = '';
                    for (let i = 1; i <= previewLines.length; i++) {
                        lineNumbersHtml += `<div>${i}</div>`;
                    }
                    if (hasMore) {
                        lineNumbersHtml += `<div>...</div>`;
                    }
                    
                    // Generate code content
                    let codeContentHtml = escapeHtml(previewLines.join('\n'));
                    if (hasMore) {
                        codeContentHtml += '\n...';
                    }
                    
                    previewContent = `
                        <div class="code-preview">
                            <div class="code-preview-line-numbers">${lineNumbersHtml}</div>
                            <div class="code-preview-content">${codeContentHtml}</div>
                        </div>
                        <div class="note-preview" style="font-size: 12px; color: #667eea;">Language: ${note.language || 'text'}</div>
                    `;
                }

                const formattedDate = formatNoteDate(note.updatedAt);

                return `
                    <div class="note-card" data-color="${note.color || 'gray'}" data-note-id="${note.id}">
                        <div class="note-card-header">
                            <span class="note-type-badge">
                                ${typeIcons[note.type]} ${note.type.charAt(0).toUpperCase() + note.type.slice(1)}
                            </span>
                            <div class="note-actions">
                                <button class="note-action-btn edit-note-btn" data-note-id="${note.id}">✏️</button>
                                <button class="note-action-btn delete-note-btn" data-note-id="${note.id}">🗑️</button>
                            </div>
                        </div>
                        ${course ? `<div class="note-course-tag">${course.name}</div>` : ''}
                        <div class="note-title">${note.title}</div>
                        ${previewContent}
                        <div class="note-footer">
                            <span class="note-date">📅 ${formattedDate}</span>
                        </div>
                    </div>
                `;
            }).join('');

            // Add event listeners
            document.querySelectorAll('.edit-note-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const noteId = btn.dataset.noteId;
                    openEditNote(noteId);
                });
            });

            document.querySelectorAll('.delete-note-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const noteId = btn.dataset.noteId;
                    deleteNote(noteId);
                });
            });

            // Click on card to edit
            document.querySelectorAll('.note-card').forEach(card => {
                card.addEventListener('click', () => {
                    const noteId = card.dataset.noteId;
                    openEditNote(noteId);
                });
            });
        }
    }

    // Simple markdown parser
    function parseMarkdownSimple(text) {
        if (!text) return '';
        
        let html = text;
        
        // Headers
        html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
        html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
        html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
        
        // Bold
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        
        // Italic
        html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
        
        // Code
        html = html.replace(/`(.*?)`/g, '<code>$1</code>');
        
        // Line breaks
        html = html.replace(/\n/g, '<br>');
        
        return html;
    }

    // Escape HTML
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Format note date
    function formatNoteDate(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diffTime = Math.abs(now - date);
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
            const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
            if (diffHours === 0) {
                const diffMinutes = Math.floor(diffTime / (1000 * 60));
                return diffMinutes <= 1 ? 'Just now' : `${diffMinutes} minutes ago`;
            }
            return diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`;
        } else if (diffDays === 1) {
            return 'Yesterday';
        } else if (diffDays < 7) {
            return `${diffDays} days ago`;
        } else {
            return date.toLocaleDateString();
        }
    }

    // Open note type selection modal
    const addNoteBtn = document.getElementById('addNoteBtn');
    const noteTypeModal = document.getElementById('noteTypeModal');
    const cancelNoteTypeBtn = document.getElementById('cancelNoteTypeBtn');

    if (addNoteBtn) {
        addNoteBtn.addEventListener('click', () => {
            editingNoteId = null;
            noteTypeModal.style.display = 'flex';
            noteTypeModal.classList.add('active');
        });
    }

    if (cancelNoteTypeBtn) {
        cancelNoteTypeBtn.addEventListener('click', () => {
            noteTypeModal.style.display = 'none';
            noteTypeModal.classList.remove('active');
        });
    }

    // Note type selection
    document.querySelectorAll('.note-type-card').forEach(card => {
        card.addEventListener('click', () => {
            currentNoteType = card.dataset.type;
            noteTypeModal.style.display = 'none';
            noteTypeModal.classList.remove('active');
            openNoteEditor();
        });
    });

    // Rich Text Editor Toolbar Functions
    const richtextContent = document.getElementById('richtextContent');
    
    function execRichTextCommand(command, value = null) {
        document.getElementById('richtextContent').focus();
        document.execCommand(command, false, value);
    }

    // Format block dropdown for headings
    const formatBlockSelect = document.getElementById('formatBlock');
    if (formatBlockSelect) {
        formatBlockSelect.addEventListener('change', (e) => {
            execRichTextCommand('formatBlock', e.target.value);
            e.target.value = 'p'; // Reset to Normal
        });
    }

    // Toolbar buttons
    let savedSelection = null;
    
    document.querySelectorAll('.toolbar-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const command = btn.dataset.command;
            const value = btn.dataset.value;

            if (command === 'createLink') {
                // Save current selection
                savedSelection = saveSelection();
                
                // Get selected text
                const selectedText = window.getSelection().toString();
                
                // Open custom link modal
                const linkModal = document.getElementById('linkModal');
                const linkText = document.getElementById('linkText');
                const linkUrl = document.getElementById('linkUrl');
                
                linkText.value = selectedText;
                linkUrl.value = '';
                linkModal.style.display = 'flex';
                linkModal.classList.add('active');
                linkUrl.focus();
            } else if (command === 'formatBlock' && value) {
                execRichTextCommand(command, value);
            } else {
                execRichTextCommand(command, value);
            }

            // Toggle active state for toggle buttons
            if (['bold', 'italic', 'underline', 'strikeThrough'].includes(command)) {
                btn.classList.toggle('active');
            }
        });
    });

    // Save and restore selection functions
    function saveSelection() {
        if (window.getSelection) {
            const sel = window.getSelection();
            if (sel.getRangeAt && sel.rangeCount) {
                return sel.getRangeAt(0);
            }
        }
        return null;
    }

    function restoreSelection(range) {
        if (range) {
            if (window.getSelection) {
                const sel = window.getSelection();
                sel.removeAllRanges();
                sel.addRange(range);
            }
        }
    }

    // Link modal handlers
    const linkModal = document.getElementById('linkModal');
    const cancelLinkBtn = document.getElementById('cancelLinkBtn');
    const insertLinkBtn = document.getElementById('insertLinkBtn');

    if (cancelLinkBtn) {
        cancelLinkBtn.addEventListener('click', () => {
            linkModal.style.display = 'none';
            linkModal.classList.remove('active');
        });
    }

    if (insertLinkBtn) {
        insertLinkBtn.addEventListener('click', () => {
            let linkText = document.getElementById('linkText').value.trim();
            let linkUrl = document.getElementById('linkUrl').value.trim();

            if (linkUrl) {
                // Ensure URL has protocol
                if (!linkUrl.startsWith('http://') && !linkUrl.startsWith('https://') && !linkUrl.startsWith('mailto:')) {
                    linkUrl = 'https://' + linkUrl;
                }

                // Restore selection
                restoreSelection(savedSelection);
                
                // If no text selected, use the link text input
                const selection = window.getSelection();
                if (!selection.toString() && linkText) {
                    document.getElementById('richtextContent').focus();
                    document.execCommand('insertHTML', false, `<a href="${linkUrl}" target="_blank" rel="noopener noreferrer">${linkText}</a>`);
                } else {
                    // Use selected text or link text
                    if (!selection.toString() && linkText) {
                        document.getElementById('richtextContent').focus();
                        document.execCommand('insertHTML', false, `<a href="${linkUrl}" target="_blank" rel="noopener noreferrer">${linkText}</a>`);
                    } else {
                        execRichTextCommand('createLink', linkUrl);
                        // Make newly created link open in new tab
                        setTimeout(() => {
                            const links = document.getElementById('richtextContent').querySelectorAll('a');
                            links.forEach(link => {
                                link.setAttribute('target', '_blank');
                                link.setAttribute('rel', 'noopener noreferrer');
                            });
                        }, 0);
                    }
                }
            }

            linkModal.style.display = 'none';
            linkModal.classList.remove('active');
        });
    }

    // Make links clickable in edit mode
    if (richtextContent) {
        richtextContent.addEventListener('click', (e) => {
            // Check if clicked element is a link or inside a link
            const link = e.target.closest('a');
            if (link && link.href) {
                e.preventDefault();
                e.stopPropagation();
                // Open link directly
                const url = link.getAttribute('href');
                if (url) {
                    window.open(url, '_blank', 'noopener,noreferrer');
                }
            }
        });
        
        // Show tooltip on hover and ensure pointer cursor
        richtextContent.addEventListener('mouseover', (e) => {
            const link = e.target.closest('a');
            if (link) {
                link.title = 'Click to open: ' + link.href;
                link.style.cursor = 'pointer';
            }
        });

        // Prevent contenteditable from interfering with link clicks
        richtextContent.addEventListener('mousedown', (e) => {
            const link = e.target.closest('a');
            if (link) {
                e.stopPropagation();
            }
        });
    }

    // Update toolbar button states based on cursor position
    if (richtextContent) {
        richtextContent.addEventListener('mouseup', updateToolbarState);
        richtextContent.addEventListener('keyup', updateToolbarState);
    }

    function updateToolbarState() {
        document.querySelectorAll('.toolbar-btn').forEach(btn => {
            const command = btn.dataset.command;
            if (['bold', 'italic', 'underline', 'strikeThrough'].includes(command)) {
                const isActive = document.queryCommandState(command);
                btn.classList.toggle('active', isActive);
            }
        });
    }

    // Open note editor
    function openNoteEditor(note = null) {
        const modal = document.getElementById('noteEditorModal');
        const modalTitle = document.getElementById('editorModalTitle');
        const noteTitle = document.getElementById('noteTitle');
        const noteCourse = document.getElementById('noteCourse');
        
        // Hide all content groups
        document.getElementById('textNoteGroup').style.display = 'none';
        document.getElementById('checklistNoteGroup').style.display = 'none';
        document.getElementById('richtextNoteGroup').style.display = 'none';
        document.getElementById('markdownNoteGroup').style.display = 'none';
        document.getElementById('codeNoteGroup').style.display = 'none';

        if (note) {
            // Editing existing note
            editingNoteId = note.id;
            currentNoteType = note.type;
            modalTitle.textContent = 'Edit Note';
            noteTitle.value = note.title;
            noteCourse.value = note.courseId || '';

            // Set color
            document.querySelectorAll('.color-option').forEach(opt => {
                opt.classList.toggle('selected', opt.dataset.color === note.color);
            });

            // Load content based on type
            if (note.type === 'text') {
                document.getElementById('textNoteGroup').style.display = 'block';
                document.getElementById('textContent').value = note.content || '';
            } else if (note.type === 'checklist') {
                document.getElementById('checklistNoteGroup').style.display = 'block';
                loadChecklistItems(note.items || []);
            } else if (note.type === 'richtext') {
                document.getElementById('richtextNoteGroup').style.display = 'block';
                document.getElementById('richtextContent').innerHTML = note.content || '';
            } else if (note.type === 'markdown') {
                document.getElementById('markdownNoteGroup').style.display = 'block';
                document.getElementById('markdownContent').value = note.content || '';
            } else if (note.type === 'code') {
                document.getElementById('codeNoteGroup').style.display = 'block';
                document.getElementById('codeLanguage').value = note.language || 'javascript';
                document.getElementById('codeContent').value = note.content || '';
                // Update line numbers after setting content
                setTimeout(updateCodeLineNumbers, 0);
            }
        } else {
            // Creating new note
            editingNoteId = null;
            modalTitle.textContent = 'Create Note';
            noteTitle.value = '';
            noteCourse.value = '';
            
            // Show appropriate content group
            if (currentNoteType === 'text') {
                document.getElementById('textNoteGroup').style.display = 'block';
                document.getElementById('textContent').value = '';
            } else if (currentNoteType === 'checklist') {
                document.getElementById('checklistNoteGroup').style.display = 'block';
                loadChecklistItems([{ text: '', checked: false }]);
            } else if (currentNoteType === 'richtext') {
                document.getElementById('richtextNoteGroup').style.display = 'block';
                document.getElementById('richtextContent').innerHTML = '';
            } else if (currentNoteType === 'markdown') {
                document.getElementById('markdownNoteGroup').style.display = 'block';
                document.getElementById('markdownContent').value = '';
            } else if (currentNoteType === 'code') {
                document.getElementById('codeNoteGroup').style.display = 'block';
                document.getElementById('codeLanguage').value = 'javascript';
                document.getElementById('codeContent').value = '';
                // Update line numbers for new note
                setTimeout(updateCodeLineNumbers, 0);
            }

            // Reset color to gray
            document.querySelectorAll('.color-option').forEach(opt => {
                opt.classList.toggle('selected', opt.dataset.color === 'gray');
            });
        }

        loadCoursesIntoNoteDropdown();
        modal.style.display = 'flex';
        modal.classList.add('active');
    }

    // Load checklist items
    function loadChecklistItems(items) {
        const container = document.getElementById('checklistItems');
        container.innerHTML = items.map((item, index) => `
            <div class="checklist-item-editor">
                <input type="text" value="${item.text}" data-index="${index}" placeholder="Enter item...">
                <button type="button" class="btn-remove-item" data-index="${index}">Remove</button>
            </div>
        `).join('');

        // Add event listeners
        container.querySelectorAll('.btn-remove-item').forEach(btn => {
            btn.addEventListener('click', () => {
                const index = parseInt(btn.dataset.index);
                const items = getChecklistItems();
                items.splice(index, 1);
                loadChecklistItems(items.length > 0 ? items : [{ text: '', checked: false }]);
            });
        });
    }

    // Get checklist items
    function getChecklistItems() {
        const inputs = document.querySelectorAll('#checklistItems input[type="text"]');
        return Array.from(inputs).map(input => ({
            text: input.value,
            checked: false
        }));
    }

    // Add checklist item
    const addChecklistItemBtn = document.getElementById('addChecklistItemBtn');
    if (addChecklistItemBtn) {
        addChecklistItemBtn.addEventListener('click', () => {
            const items = getChecklistItems();
            items.push({ text: '', checked: false });
            loadChecklistItems(items);
        });
    }

    // Color picker
    document.querySelectorAll('.color-option').forEach(option => {
        option.addEventListener('click', () => {
            document.querySelectorAll('.color-option').forEach(opt => opt.classList.remove('selected'));
            option.classList.add('selected');
        });
    });

    // Markdown tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    const markdownEdit = document.getElementById('markdownEdit');
    const markdownPreview = document.getElementById('markdownPreview');
    const markdownContent = document.getElementById('markdownContent');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            if (tab === 'edit') {
                markdownEdit.style.display = 'block';
                markdownPreview.style.display = 'none';
            } else {
                markdownEdit.style.display = 'none';
                markdownPreview.style.display = 'block';
                markdownPreview.innerHTML = parseMarkdownSimple(markdownContent.value);
            }
        });
    });

    // Save note
    const saveNoteBtn = document.getElementById('saveNoteBtn');
    const cancelEditorBtn = document.getElementById('cancelEditorBtn');
    const noteEditorModal = document.getElementById('noteEditorModal');

    if (saveNoteBtn) {
        saveNoteBtn.addEventListener('click', () => {
            const title = document.getElementById('noteTitle').value.trim();
            const courseId = document.getElementById('noteCourse').value;
            const selectedColor = document.querySelector('.color-option.selected').dataset.color;

            if (!title) {
                toast.error('Please enter a note title');
                return;
            }

            let content = '';
            let items = null;
            let language = null;

            if (currentNoteType === 'text') {
                content = document.getElementById('textContent').value;
            } else if (currentNoteType === 'checklist') {
                items = getChecklistItems().filter(item => item.text.trim());
                if (items.length === 0) {
                    toast.error('Please add at least one checklist item');
                    return;
                }
            } else if (currentNoteType === 'richtext') {
                content = document.getElementById('richtextContent').innerHTML;
            } else if (currentNoteType === 'markdown') {
                content = document.getElementById('markdownContent').value;
            } else if (currentNoteType === 'code') {
                content = document.getElementById('codeContent').value;
                language = document.getElementById('codeLanguage').value;
            }

            const notes = getNotes();
            const now = new Date().toISOString();

            if (editingNoteId) {
                // Update existing note
                const noteIndex = notes.findIndex(n => n.id === editingNoteId);
                if (noteIndex !== -1) {
                    notes[noteIndex] = {
                        ...notes[noteIndex],
                        title,
                        courseId,
                        content,
                        items,
                        language,
                        color: selectedColor,
                        updatedAt: now
                    };
                    toast.success('Note updated successfully');
                }
            } else {
                // Create new note
                const note = {
                    id: Date.now(),
                    type: currentNoteType,
                    title,
                    courseId,
                    content,
                    items,
                    language,
                    color: selectedColor,
                    createdAt: now,
                    updatedAt: now
                };
                notes.push(note);
                toast.success('Note created successfully');
            }

            saveNotes(notes);
            noteEditorModal.style.display = 'none';
            noteEditorModal.classList.remove('active');
            displayNotes();
        });
    }

    if (cancelEditorBtn) {
        cancelEditorBtn.addEventListener('click', () => {
            noteEditorModal.style.display = 'none';
            noteEditorModal.classList.remove('active');
        });
    }

    // Open edit note
    function openEditNote(noteId) {
        const notes = getNotes();
        const note = notes.find(n => String(n.id) === String(noteId));
        if (note) {
            openNoteEditor(note);
        }
    }

    // Show delete confirmation modal
    function showDeleteNoteModal(noteTitle, onConfirm) {
        const modal = document.getElementById('deleteNoteModal');
        const message = document.getElementById('deleteNoteMessage');
        const cancelBtn = document.getElementById('deleteNoteCancelBtn');
        const confirmBtn = document.getElementById('deleteNoteConfirmBtn');
        
        if (!modal || !message || !cancelBtn || !confirmBtn) return;
        
        // Set message
        message.innerHTML = `Are you sure you want to delete "<strong style="color: #f5576c;">${noteTitle}</strong>"?`;
        
        // Show modal
        modal.style.display = 'flex';
        modal.classList.add('active');
        
        // Remove old event listeners
        const newCancelBtn = cancelBtn.cloneNode(true);
        const newConfirmBtn = confirmBtn.cloneNode(true);
        cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
        confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
        
        // Cancel button
        newCancelBtn.addEventListener('click', () => {
            modal.style.display = 'none';
            modal.classList.remove('active');
        });
        
        // Confirm button
        newConfirmBtn.addEventListener('click', () => {
            modal.style.display = 'none';
            modal.classList.remove('active');
            onConfirm();
        });
        
        // Close on background click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.style.display = 'none';
                modal.classList.remove('active');
            }
        });
    }

    // Delete note
    function deleteNote(noteId) {
        const notes = getNotes();
        const note = notes.find(n => String(n.id) === String(noteId));
        
        if (!note) {
            toast.error('Note not found');
            return;
        }

        showDeleteNoteModal(note.title, () => {
            const updatedNotes = notes.filter(n => String(n.id) !== String(noteId));
            saveNotes(updatedNotes);
            toast.success('Note deleted successfully');
            displayNotes();
        });
    }

    // Toggle checklist item
    window.toggleChecklistItem = function(noteId, itemIndex) {
        const notes = getNotes();
        const note = notes.find(n => String(n.id) === String(noteId));
        
        if (!note || !note.items || !note.items[itemIndex]) {
            return;
        }

        // Toggle the checked state
        note.items[itemIndex].checked = !note.items[itemIndex].checked;
        
        // Save and refresh
        saveNotes(notes);
        displayNotes();
    };

    // Search functionality
    const notesSearch = document.getElementById('notesSearch');
    if (notesSearch) {
        notesSearch.addEventListener('input', (e) => {
            searchQuery = e.target.value.trim();
            displayNotes();
        });
    }

    // Filter functionality
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentFilter = btn.dataset.filter;
            
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            displayNotes();
        });
    });

    // Update code line numbers
    function updateCodeLineNumbers() {
        const codeContent = document.getElementById('codeContent');
        const lineNumbers = document.getElementById('codeLineNumbers');
        
        if (!codeContent || !lineNumbers) return;
        
        const lines = codeContent.value.split('\n');
        const lineCount = lines.length;
        
        let html = '';
        for (let i = 1; i <= lineCount; i++) {
            html += `<div>${i}</div>`;
        }
        
        lineNumbers.innerHTML = html;
    }

    // Code editor line numbers sync
    const codeContent = document.getElementById('codeContent');
    if (codeContent) {
        // Update on input
        codeContent.addEventListener('input', updateCodeLineNumbers);
        
        // Update on scroll (sync scrolling)
        codeContent.addEventListener('scroll', () => {
            const lineNumbers = document.getElementById('codeLineNumbers');
            if (lineNumbers) {
                lineNumbers.scrollTop = codeContent.scrollTop;
            }
        });
        
        // Initial update
        updateCodeLineNumbers();
    }

    // Initial display
    displayNotes();
}

// ==================== UNIVERSAL TIME PICKER ====================
function initUniversalTimePicker() {
    const taskTime = document.getElementById('taskTime');
    const taskTimeFallback = document.getElementById('taskTimeFallback');
    const timeTriggerIcon = document.getElementById('timeTriggerIcon');
    const universalTimeModal = document.getElementById('universalTimeModal');
    
    if (!taskTime || !universalTimeModal) return;
    
    // Check if browser supports time input
    const supportsTimeInput = checkTimeInputSupport();
    let useNativeInput = supportsTimeInput;
    
    // Setup based on browser support
    if (!supportsTimeInput) {
        taskTime.style.display = 'none';
        taskTimeFallback.style.display = 'block';
        useNativeInput = false;
    }
    
    // Time picker state
    let selectedHour = '01';
    let selectedMinute = '00';
    let selectedPeriod = 'PM';
    
    // Initialize scrollable time columns
    function initTimeColumns() {
        const hourScroll = document.getElementById('hourScroll');
        const minuteScroll = document.getElementById('minuteScroll');
        const periodScroll = document.getElementById('periodScroll');
        
        // Generate hours (01-12)
        hourScroll.innerHTML = '';
        for (let i = 1; i <= 12; i++) {
            const hourItem = document.createElement('div');
            hourItem.className = 'time-item';
            hourItem.textContent = i.toString().padStart(2, '0');
            hourItem.dataset.value = i.toString().padStart(2, '0');
            hourItem.onclick = () => selectTimeItem(hourItem, 'hour');
            hourScroll.appendChild(hourItem);
        }
        
        // Generate minutes (00-55 in 5 min increments)
        minuteScroll.innerHTML = '';
        for (let i = 0; i < 60; i += 5) {
            const minuteItem = document.createElement('div');
            minuteItem.className = 'time-item';
            minuteItem.textContent = i.toString().padStart(2, '0');
            minuteItem.dataset.value = i.toString().padStart(2, '0');
            minuteItem.onclick = () => selectTimeItem(minuteItem, 'minute');
            minuteScroll.appendChild(minuteItem);
        }
        
        // Generate periods (AM/PM)
        periodScroll.innerHTML = '';
        ['AM', 'PM'].forEach(period => {
            const periodItem = document.createElement('div');
            periodItem.className = 'time-item';
            periodItem.textContent = period;
            periodItem.dataset.value = period;
            periodItem.onclick = () => selectTimeItem(periodItem, 'period');
            periodScroll.appendChild(periodItem);
        });
        
        // Set default selections
        setDefaultSelections();
    }
    
    function selectTimeItem(item, type) {
        const container = item.parentElement;
        container.querySelectorAll('.time-item').forEach(i => i.classList.remove('selected'));
        item.classList.add('selected');
        
        // Scroll to center
        item.scrollIntoView({ behavior: 'smooth', block: 'center' });
        
        // Store selected value
        if (type === 'hour') selectedHour = item.dataset.value;
        if (type === 'minute') selectedMinute = item.dataset.value;
        if (type === 'period') selectedPeriod = item.dataset.value;
    }
    
    function setDefaultSelections() {
        // Parse current time if exists
        const currentValue = useNativeInput ? taskTime.value : taskTimeFallback.value;
        
        if (currentValue && currentValue.includes(':')) {
            const time24 = currentValue;
            const [hours24, minutes24] = time24.split(':');
            const h24 = parseInt(hours24);
            
            // Convert to 12-hour format
            selectedPeriod = h24 >= 12 ? 'PM' : 'AM';
            selectedHour = (h24 % 12 || 12).toString().padStart(2, '0');
            selectedMinute = minutes24.padStart(2, '0');
        } else {
            // Default to current time
            const now = new Date();
            const h = now.getHours();
            selectedPeriod = h >= 12 ? 'PM' : 'AM';
            selectedHour = (h % 12 || 12).toString().padStart(2, '0');
            selectedMinute = Math.floor(now.getMinutes() / 5) * 5;
            selectedMinute = selectedMinute.toString().padStart(2, '0');
        }
        
        // Select items in DOM
        document.querySelectorAll('#hourScroll .time-item').forEach(item => {
            if (item.dataset.value === selectedHour) {
                selectTimeItem(item, 'hour');
            }
        });
        
        document.querySelectorAll('#minuteScroll .time-item').forEach(item => {
            if (item.dataset.value === selectedMinute) {
                selectTimeItem(item, 'minute');
            }
        });
        
        document.querySelectorAll('#periodScroll .time-item').forEach(item => {
            if (item.dataset.value === selectedPeriod) {
                selectTimeItem(item, 'period');
            }
        });
    }
    
    function openTimeModal() {
        initTimeColumns();
        universalTimeModal.classList.add('active');
        universalTimeModal.style.display = 'flex';
    }
    
    function closeTimeModal() {
        universalTimeModal.classList.remove('active');
        universalTimeModal.style.display = 'none';
    }
    
    function convertTo24Hour(hour12, minute, period) {
        let h = parseInt(hour12);
        if (period === 'PM' && h !== 12) h += 12;
        if (period === 'AM' && h === 12) h = 0;
        return `${h.toString().padStart(2, '0')}:${minute}`;
    }
    
    function convertTo12Hour(time24) {
        if (!time24) return '--:-- --';
        const [hours, minutes] = time24.split(':');
        const h = parseInt(hours);
        const period = h >= 12 ? 'PM' : 'AM';
        const hour12 = (h % 12 || 12).toString().padStart(2, '0');
        return `${hour12}:${minutes} ${period}`;
    }
    
    // Icon click handler
    timeTriggerIcon.addEventListener('click', (e) => {
        e.stopPropagation();
        if (useNativeInput) {
            // Try to trigger native picker
            try {
                if (taskTime.showPicker) {
                    taskTime.showPicker();
                } else {
                    taskTime.focus();
                    taskTime.click();
                }
            } catch (err) {
                // Fallback to custom picker
                openTimeModal();
            }
        } else {
            // Use custom picker
            openTimeModal();
        }
    });
    
    // Fallback input click
    if (taskTimeFallback) {
        taskTimeFallback.addEventListener('click', () => {
            openTimeModal();
        });
    }
    
    // Modal buttons
    document.getElementById('timeModalOk').addEventListener('click', () => {
        const time24 = convertTo24Hour(selectedHour, selectedMinute, selectedPeriod);
        
        if (useNativeInput) {
            taskTime.value = time24;
        } else {
            taskTimeFallback.value = convertTo12Hour(time24);
            taskTimeFallback.dataset.time24 = time24;
        }
        
        closeTimeModal();
    });
    
    document.getElementById('timeModalCancel').addEventListener('click', closeTimeModal);
    document.getElementById('closeTimeModal').addEventListener('click', closeTimeModal);
    
    // Close on background click
    universalTimeModal.addEventListener('click', (e) => {
        if (e.target === universalTimeModal) {
            closeTimeModal();
        }
    });
    
    // Sync fallback to main input when reading value
    const originalGetValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').get;
    Object.defineProperty(taskTime, 'value', {
        get: function() {
            if (!useNativeInput && taskTimeFallback) {
                return taskTimeFallback.dataset.time24 || '';
            }
            return originalGetValue.call(this);
        },
        set: function(val) {
            originalGetValue.call(this);
            if (!useNativeInput && taskTimeFallback) {
                taskTimeFallback.value = convertTo12Hour(val);
                taskTimeFallback.dataset.time24 = val;
            }
            return val;
        }
    });
}

function checkTimeInputSupport() {
    const input = document.createElement('input');
    input.setAttribute('type', 'time');
    input.setAttribute('value', '00:00');
    return input.type === 'time' && input.value === '00:00';
}

// ==========================================
// GLOBAL ESC KEY HANDLER FOR CANCEL/CLOSE BUTTONS
// ==========================================
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        // Find all visible modals - check computed style, inline display, AND active class
        const visibleModals = Array.from(document.querySelectorAll('.modal, .class-modal, .universal-time-modal, [id*="Modal"], [id*="modal"]')).filter(modal => {
            const style = window.getComputedStyle(modal);
            const inlineDisplay = modal.style.display;
            const hasActiveClass = modal.classList.contains('active');
            
            // Check if modal is visible via:
            // 1. Computed style (display not 'none')
            // 2. Inline display style (not 'none')
            // 3. Has 'active' class (common pattern)
            const isVisible = (style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0') ||
                            (inlineDisplay !== 'none' && inlineDisplay !== '') ||
                            hasActiveClass;
            
            return isVisible;
        });

        if (visibleModals.length > 0) {
            // Get the topmost modal (last in array if multiple)
            const topModal = visibleModals[visibleModals.length - 1];
            
            // Find cancel/close button in this modal with comprehensive selectors
            // Including X buttons and all close/cancel/exit variations
            const cancelBtn = topModal.querySelector(
                // By ID patterns
                '[id*="cancel"], [id*="Cancel"], ' +
                '[id*="close"], [id*="Close"], ' +
                '[id*="exit"], [id*="Exit"], ' +
                // By class
                '.cancel-btn, .btn-cancel, ' +
                '.close-modal-btn, .modal-close, ' +
                '.btn-close, .close-btn, ' +
                '.close-time-modal, ' +
                '.time-btn-cancel, ' +
                // By aria labels
                '[aria-label*="close" i], [aria-label*="cancel" i], [aria-label*="exit" i]'
            );
            
            // If no button found with querySelector, try finding X/close buttons by text content or class
            let closeButton = cancelBtn;
            if (!closeButton) {
                const buttons = topModal.querySelectorAll('button');
                closeButton = Array.from(buttons).find(btn => {
                    const text = btn.textContent.trim();
                    const lowerText = text.toLowerCase();
                    // Check for X symbols or cancel/close/exit text
                    return text === '×' || text === '✕' || text === 'X' || text === '&times;' ||
                           lowerText === 'cancel' || lowerText === 'close' || lowerText === 'exit' ||
                           lowerText.includes('cancel') || lowerText.includes('close');
                });
            }
            
            if (closeButton) {
                closeButton.click();
                e.preventDefault();
                console.log('ESC pressed - closing modal via:', closeButton.id || closeButton.className || closeButton.textContent.trim());
            } else {
                console.log('ESC pressed - no close button found in modal:', topModal.id || topModal.className);
            }
        }
    }
    
    // ==========================================
    // ENTER KEY HANDLER FOR SAVE/SUBMIT/COMPLETE BUTTONS
    // ==========================================
    if (e.key === 'Enter' && !e.shiftKey) {
        // Check if user is typing in a textarea (allow natural Enter behavior there)
        if (e.target.tagName === 'TEXTAREA') {
            return; // Don't intercept Enter in textareas
        }
        
        // Find all visible modals - check both computed style and inline display
        const visibleModals = Array.from(document.querySelectorAll('.modal, .class-modal, [id*="Modal"], [id*="modal"]')).filter(modal => {
            const style = window.getComputedStyle(modal);
            const inlineDisplay = modal.style.display;
            
            // Check if modal is visible via computed style OR not hidden via inline style
            const isVisible = (style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0') ||
                            (inlineDisplay !== 'none' && inlineDisplay !== '');
            
            return isVisible;
        });

        if (visibleModals.length > 0) {
            // Get the topmost modal (last in array if multiple)
            const topModal = visibleModals[visibleModals.length - 1];
            
            // Find save/submit/complete/ok/confirm button in this modal
            const saveBtn = topModal.querySelector(
                '[id*="save"], [id*="Save"], ' +
                '[id*="submit"], [id*="Submit"], ' +
                '[id*="confirm"], [id*="Confirm"], ' +
                '[id*="add"], [id*="Add"], ' +
                '[id*="ok"], [id*="Ok"], [id*="OK"], ' +
                '[id*="complete"], [id*="Complete"], ' +
                '.btn-add, .btn-save, .btn-submit, .btn-ok, .time-btn-ok, ' +
                '.btn-add-full, .add-btn, ' +
                'button[type="submit"]'
            );
            
            if (saveBtn && !saveBtn.disabled) {
                saveBtn.click();
                e.preventDefault();
                console.log('Enter pressed - saving/submitting');
            }
        }
    }
});
