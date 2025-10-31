// Push Notification System with Priority-Based Reminders
// Works both online and offline using Service Worker

class NotificationManager {
    constructor() {
        this.permission = 'default';
        this.notificationSettings = this.loadSettings();
        this.checkInterval = null;
        this.scheduledNotifications = new Map();
        this.soundIntervals = new Map(); // Track repeating sounds
        
        // Priority-based reminder times (in minutes before task)
        this.reminderTimes = {
            low: 60,        // 1 hour before
            medium: 180,    // 3 hours before
            high: 360       // 6 hours before
        };
        
        this.init();
    }

    // Initialize notification system
    async init() {
        this.permission = await this.checkPermission();
        
        if (this.notificationSettings.enabled) {
            this.startNotificationScheduler();
        }
        
        // Listen for service worker messages
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.addEventListener('message', (event) => {
                if (event.data.type === 'NOTIFICATION_CLICKED') {
                    this.handleNotificationClick(event.data.taskId);
                }
            });
        }
    }

    // Load notification settings from localStorage
    loadSettings() {
        const defaultSettings = {
            enabled: false,
            sound: 'bell',
            soundEnabled: true,
            volume: 0.7,
            reminderTimes: {
                low: 60,
                medium: 180,
                high: 360
            },
            showOnLockScreen: true,
            vibrate: true
        };

        const saved = localStorage.getItem('notificationSettings');
        return saved ? { ...defaultSettings, ...JSON.parse(saved) } : defaultSettings;
    }

    // Save notification settings
    saveSettings(settings) {
        this.notificationSettings = { ...this.notificationSettings, ...settings };
        localStorage.setItem('notificationSettings', JSON.stringify(this.notificationSettings));
    }

    // Check notification permission
    async checkPermission() {
        if (!('Notification' in window)) {
            console.warn('[Notifications] Not supported in this browser');
            return 'denied';
        }
        return Notification.permission;
    }

    // Request notification permission
    async requestPermission() {
        if (!('Notification' in window)) {
            toast.error('Notifications are not supported in your browser');
            return false;
        }

        try {
            const permission = await Notification.requestPermission();
            this.permission = permission;
            
            if (permission === 'granted') {
                toast.success('🔔 Notifications enabled! You\'ll receive task reminders.');
                this.saveSettings({ enabled: true });
                this.startNotificationScheduler();
                
                // Show welcome notification (play sound only once, don't repeat)
                this.showNotification({
                    title: '🎉 Notifications Enabled!',
                    body: 'You\'ll receive reminders based on task priority',
                    tag: 'welcome',
                    requireInteraction: false,
                    playOnce: true // Flag to play sound only once
                });
                
                return true;
            } else {
                toast.warning('Notification permission denied');
                return false;
            }
        } catch (error) {
            console.error('[Notifications] Permission request failed:', error);
            toast.error('Failed to enable notifications');
            return false;
        }
    }

    // Show notification
    async showNotification(options) {
        if (this.permission !== 'granted') {
            console.warn('[Notifications] Permission not granted');
            return;
        }

        const defaultOptions = {
            icon: '/school/perps.jpg',
            badge: '/school/perps.jpg',
            vibrate: this.notificationSettings.vibrate ? [200, 100, 200] : undefined,
            requireInteraction: true,
            silent: !this.notificationSettings.soundEnabled,
            tag: options.tag || `notification-${Date.now()}`,
            data: options.data || {}
        };

        const notificationOptions = { ...defaultOptions, ...options };

        // Play sound if enabled
        if (this.notificationSettings.soundEnabled && !notificationOptions.silent) {
            const soundName = this.notificationSettings.sound || 'bell';
            console.log('[Notifications] Playing sound:', soundName, 'from settings:', this.notificationSettings);
            
            const notificationTag = notificationOptions.tag;
            
            // Check if this should only play once (e.g., welcome notification)
            if (options.playOnce) {
                // Play sound once without repeating
                if (window.notificationSounds && window.notificationSounds[soundName]) {
                    window.notificationSounds[soundName]();
                }
            } else {
                // Start repeating sound for task notifications
                this.startRepeatingSound(soundName, notificationTag);
            }
        }

        // Show notification via Service Worker for offline support
        if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
            try {
                const registration = await navigator.serviceWorker.ready;
                await registration.showNotification(options.title, notificationOptions);
            } catch (error) {
                console.error('[Notifications] Service Worker notification failed:', error);
                // Fallback to regular notification
                new Notification(options.title, notificationOptions);
            }
        } else {
            // Fallback for browsers without service worker
            new Notification(options.title, notificationOptions);
        }

        // Save to notification history
        this.saveToHistory({
            title: options.title,
            body: notificationOptions.body,
            timestamp: new Date().toISOString(),
            tag: notificationOptions.tag
        });
    }

    // Start notification scheduler
    startNotificationScheduler() {
        console.log('[Notifications] Starting scheduler...');
        
        // Check immediately
        this.checkAndScheduleNotifications();
        
        // Check every minute
        this.checkInterval = setInterval(() => {
            this.checkAndScheduleNotifications();
        }, 60000); // 60 seconds
    }

    // Stop notification scheduler
    stopNotificationScheduler() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            console.log('[Notifications] Scheduler stopped');
        }
    }

    // Check tasks and schedule notifications
    checkAndScheduleNotifications() {
        const tasks = this.getTasksFromStorage();
        const now = new Date();

        tasks.forEach(task => {
            if (task.completed || !task.date || !task.time) return;

            const taskDateTime = new Date(`${task.date}T${task.time}`);
            const priority = (task.priority || 'medium').toLowerCase();
            const reminderMinutes = this.notificationSettings.reminderTimes[priority] || this.reminderTimes[priority];
            const reminderTime = new Date(taskDateTime.getTime() - (reminderMinutes * 60000));

            // Check if we should send a reminder
            const timeDiff = reminderTime - now;
            const notificationId = `task-${task.id}-reminder`;

            // If reminder time is within next minute and not already sent
            if (timeDiff > 0 && timeDiff <= 60000 && !this.scheduledNotifications.has(notificationId)) {
                this.scheduleTaskReminder(task, reminderMinutes);
                this.scheduledNotifications.set(notificationId, true);
            }

            // Also check if task is due now
            const dueTimeDiff = taskDateTime - now;
            const dueNotificationId = `task-${task.id}-due`;
            
            if (dueTimeDiff > 0 && dueTimeDiff <= 60000 && !this.scheduledNotifications.has(dueNotificationId)) {
                this.scheduleTaskDueNotification(task);
                this.scheduledNotifications.set(dueNotificationId, true);
            }
        });

        // Clean up old scheduled notifications (older than 1 hour)
        const oneHourAgo = now.getTime() - (60 * 60000);
        for (const [id, timestamp] of this.scheduledNotifications.entries()) {
            if (timestamp !== true && timestamp < oneHourAgo) {
                this.scheduledNotifications.delete(id);
            }
        }
    }

    // Start repeating sound for notification
    startRepeatingSound(soundName, notificationTag) {
        // Stop any existing sound for this notification
        this.stopRepeatingSound(notificationTag);
        
        // Play sound immediately
        notificationSounds.play(soundName);
        
        // Set up interval to repeat sound every 3 seconds
        const intervalId = setInterval(() => {
            notificationSounds.play(soundName);
        }, 3000); // Repeat every 3 seconds
        
        // Store interval ID with notification tag
        this.soundIntervals.set(notificationTag, intervalId);
        
        console.log('[Notifications] Started repeating sound:', soundName, 'for tag:', notificationTag);
    }

    // Stop repeating sound for notification
    stopRepeatingSound(notificationTag) {
        const intervalId = this.soundIntervals.get(notificationTag);
        if (intervalId) {
            clearInterval(intervalId);
            this.soundIntervals.delete(notificationTag);
            console.log('[Notifications] Stopped repeating sound for tag:', notificationTag);
        }
    }

    // Stop all repeating sounds
    stopAllRepeatingSounds() {
        this.soundIntervals.forEach((intervalId, tag) => {
            clearInterval(intervalId);
            console.log('[Notifications] Stopped repeating sound for tag:', tag);
        });
        this.soundIntervals.clear();
    }

    // Schedule task reminder
    scheduleTaskReminder(task, minutesBefore) {
        const priority = (task.priority || 'medium').toLowerCase();
        const priorityEmoji = {
            low: '📝',
            medium: '⚠️',
            high: '🚨'
        };

        const timeText = minutesBefore >= 60 
            ? `${Math.floor(minutesBefore / 60)} hour${minutesBefore >= 120 ? 's' : ''}`
            : `${minutesBefore} minutes`;

        this.showNotification({
            title: `${priorityEmoji[priority]} Task Reminder`,
            body: `"${task.text}" is due in ${timeText}`,
            tag: `task-${task.id}-reminder`,
            data: {
                taskId: task.id,
                type: 'reminder',
                action: 'view-task'
            },
            actions: [
                {
                    action: 'view',
                    title: 'View Task'
                },
                {
                    action: 'snooze',
                    title: 'Snooze 15m'
                },
                {
                    action: 'complete',
                    title: 'Mark Complete'
                }
            ]
        });
    }

    // Schedule task due notification
    scheduleTaskDueNotification(task) {
        const priority = (task.priority || 'medium').toLowerCase();

        // Show in-app alarm modal if page is active
        if (document.visibilityState === 'visible') {
            this.showInAppAlarm(task);
        }

        // Use the user's chosen notification sound (from settings)
        this.showNotification({
            title: '⏰ Task Due Now!',
            body: `"${task.text}" is due now!`,
            tag: `task-${task.id}-due`,
            requireInteraction: true,
            data: {
                taskId: task.id,
                type: 'due',
                action: 'view-task'
            },
            actions: [
                {
                    action: 'complete',
                    title: 'Mark Complete ✓'
                },
                {
                    action: 'snooze',
                    title: 'Snooze 15m ⏰'
                }
            ]
        });
    }

    // Show in-app alarm modal
    showInAppAlarm(task) {
        // Remove any existing alarm modal
        const existingModal = document.getElementById('taskAlarmModal');
        if (existingModal) {
            existingModal.remove();
        }

        const notificationTag = `task-${task.id}-due`;

        // Create alarm modal
        const alarmModal = document.createElement('div');
        alarmModal.id = 'taskAlarmModal';
        alarmModal.className = 'modal active';
        alarmModal.style.cssText = 'display: flex !important; z-index: 10000 !important;';
        
        alarmModal.innerHTML = `
            <div class="modal-content" style="max-width: 450px; text-align: center; animation: shake 0.5s;">
                <div style="font-size: 64px; margin-bottom: 15px;">⏰</div>
                <h2 style="color: #f44336; margin-bottom: 10px; font-size: 24px;">Task Due Now!</h2>
                <p style="font-size: 18px; margin-bottom: 20px; font-weight: 600;">${task.text}</p>
                
                ${task.notes ? `<p style="color: #666; margin-bottom: 20px; font-size: 14px;">${task.notes}</p>` : ''}
                
                <div style="display: flex; gap: 10px; margin-top: 25px;">
                    <button id="alarmCompleteBtn" style="flex: 1; padding: 14px; background: #4CAF50; border: none; border-radius: 10px; cursor: pointer; font-weight: 600; color: white; font-size: 15px;">
                        ✓ Complete
                    </button>
                    <button id="alarmSnoozeBtn" style="flex: 1; padding: 14px; background: #FF9800; border: none; border-radius: 10px; cursor: pointer; font-weight: 600; color: white; font-size: 15px;">
                        ⏰ Snooze 15m
                    </button>
                </div>
                
                <button id="alarmDismissBtn" style="width: 100%; padding: 12px; background: #e0e0e0; border: none; border-radius: 10px; cursor: pointer; font-weight: 600; color: #333; font-size: 14px; margin-top: 10px;">
                    Dismiss
                </button>
            </div>
            
            <style>
                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    10%, 30%, 50%, 70%, 90% { transform: translateX(-10px); }
                    20%, 40%, 60%, 80% { transform: translateX(10px); }
                }
            </style>
        `;

        document.body.appendChild(alarmModal);

        // Handle complete button
        document.getElementById('alarmCompleteBtn').addEventListener('click', () => {
            if (typeof toggleTask === 'function') {
                toggleTask(task.id);
            }
            this.stopRepeatingSound(notificationTag);
            alarmModal.remove();
        });

        // Handle snooze button
        document.getElementById('alarmSnoozeBtn').addEventListener('click', () => {
            this.snoozeNotification(task.id, 15);
            this.stopRepeatingSound(notificationTag);
            alarmModal.remove();
        });

        // Handle dismiss button
        document.getElementById('alarmDismissBtn').addEventListener('click', () => {
            this.stopRepeatingSound(notificationTag);
            alarmModal.remove();
        });

        // Close on outside click
        alarmModal.addEventListener('click', (e) => {
            if (e.target === alarmModal) {
                this.stopRepeatingSound(notificationTag);
                alarmModal.remove();
            }
        });
    }

    // Handle notification click
    handleNotificationClick(taskId) {
        // Navigate to task
        window.location.href = `/index.html?taskId=${taskId}`;
    }

    // Snooze notification - Updates task due time and schedules new notification
    snoozeNotification(taskId, minutes = 15) {
        const tasks = this.getTasksFromStorage();
        const taskIndex = tasks.findIndex(t => t.id === parseInt(taskId));
        
        if (taskIndex === -1) {
            console.error('[Notifications] Task not found for snooze:', taskId);
            return;
        }

        const task = tasks[taskIndex];
        
        // Update the task's due time by adding snooze minutes
        if (task.date && task.time) {
            const currentDueTime = new Date(`${task.date}T${task.time}`);
            const newDueTime = new Date(currentDueTime.getTime() + (minutes * 60000));
            
            // Update task with new time
            task.time = newDueTime.toTimeString().slice(0, 5); // Format as HH:MM
            task.date = newDueTime.toISOString().split('T')[0]; // Format as YYYY-MM-DD
            task.snoozed = true;
            task.snoozeCount = (task.snoozeCount || 0) + 1;
            task.lastSnoozeTime = new Date().toISOString();
            
            // Save updated task
            localStorage.setItem('studentPlannerTasks', JSON.stringify(tasks));
            
            // Schedule new notification for snoozed time
            setTimeout(() => {
                this.showNotification({
                    title: '⏰ Snoozed Task Due Now!',
                    body: `"${task.text}" - Your snoozed reminder!`,
                    tag: `task-${taskId}-snooze-${Date.now()}`,
                    requireInteraction: true,
                    data: {
                        taskId: taskId,
                        type: 'snooze-alarm',
                        action: 'view-task'
                    },
                    actions: [
                        {
                            action: 'complete',
                            title: 'Mark Complete ✓'
                        },
                        {
                            action: 'snooze',
                            title: 'Snooze 15m ⏰'
                        }
                    ]
                });
            }, minutes * 60000);

            toast.success(`⏰ Task deadline extended by ${minutes} minutes!`);
            
            // Refresh task display if on home page
            if (typeof loadTasks === 'function') {
                loadTasks();
            }
            
            console.log('[Notifications] Task snoozed:', {
                taskId,
                oldTime: currentDueTime.toLocaleString(),
                newTime: newDueTime.toLocaleString(),
                snoozeMinutes: minutes,
                snoozeCount: task.snoozeCount
            });
        } else {
            console.warn('[Notifications] Task has no date/time set:', task);
            toast.warning('Cannot snooze task without a due date/time');
        }
    }

    // Get tasks from localStorage
    getTasksFromStorage() {
        const tasksData = localStorage.getItem('studentPlannerTasks');
        return tasksData ? JSON.parse(tasksData) : [];
    }

    // Get task by ID
    getTaskById(taskId) {
        const tasks = this.getTasksFromStorage();
        return tasks.find(task => task.id === parseInt(taskId));
    }

    // Save notification to history
    saveToHistory(notification) {
        const history = this.getNotificationHistory();
        history.unshift(notification);
        
        // Keep only last 50 notifications
        if (history.length > 50) {
            history.splice(50);
        }
        
        localStorage.setItem('notificationHistory', JSON.stringify(history));
    }

    // Get notification history
    getNotificationHistory() {
        const history = localStorage.getItem('notificationHistory');
        return history ? JSON.parse(history) : [];
    }

    // Clear notification history
    clearHistory() {
        localStorage.removeItem('notificationHistory');
        toast.success('Notification history cleared');
    }

    // Test notification
    async testNotification(sound = 'bell') {
        if (this.permission !== 'granted') {
            const granted = await this.requestPermission();
            if (!granted) return;
        }

        // Temporarily set sound
        const originalSound = this.notificationSettings.sound;
        this.notificationSettings.sound = sound;

        this.showNotification({
            title: '🔔 Test Notification',
            body: `This is how your notifications will look and sound (${sound})`,
            tag: 'test-notification',
            requireInteraction: false,
            data: { type: 'test' }
        });

        // Restore original sound
        this.notificationSettings.sound = originalSound;
    }

    // Enable notifications
    async enable() {
        const granted = await this.requestPermission();
        if (granted) {
            this.startNotificationScheduler();
        }
        return granted;
    }

    // Disable notifications
    disable() {
        this.stopNotificationScheduler();
        this.saveSettings({ enabled: false });
        toast.info('Notifications disabled');
    }

    // Toggle notifications
    async toggle() {
        if (this.notificationSettings.enabled) {
            this.disable();
        } else {
            await this.enable();
        }
        return this.notificationSettings.enabled;
    }
}

// Global notification manager instance
const notificationManager = new NotificationManager();

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = NotificationManager;
}
