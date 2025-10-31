// Notification Sound System using Web Audio API
// Generates alarm tones without external files

class NotificationSoundSystem {
    constructor() {
        this.audioContext = null;
        this.sounds = {
            bell: { name: 'Bell', icon: '🔔' },
            chime: { name: 'Chime', icon: '🎵' },
            alert: { name: 'Alert', icon: '⚠️' },
            beep: { name: 'Beep', icon: '📢' },
            gentle: { name: 'Gentle', icon: '🌊' },
            urgent: { name: 'Urgent', icon: '🚨' },
            success: { name: 'Success', icon: '✨' },
            reminder: { name: 'Reminder', icon: '⏰' },
            alarm: { name: 'Alarm', icon: '⏰' }
        };
        this.initAudioContext();
    }

    initAudioContext() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (error) {
            console.error('[Sound] Web Audio API not supported:', error);
        }
    }

    // Bell sound - Classic notification bell
    playBell(duration = 0.5) {
        if (!this.audioContext) return;

        const now = this.audioContext.currentTime;
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        // Bell-like frequencies
        oscillator.frequency.setValueAtTime(800, now);
        oscillator.frequency.exponentialRampToValueAtTime(600, now + duration);

        // Envelope
        gainNode.gain.setValueAtTime(0.3, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration);

        oscillator.start(now);
        oscillator.stop(now + duration);
    }

    // Chime sound - Pleasant multi-tone
    playChime(duration = 1) {
        if (!this.audioContext) return;

        const now = this.audioContext.currentTime;
        const frequencies = [523.25, 659.25, 783.99]; // C5, E5, G5 - Major chord

        frequencies.forEach((freq, index) => {
            setTimeout(() => {
                const oscillator = this.audioContext.createOscillator();
                const gainNode = this.audioContext.createGain();

                oscillator.connect(gainNode);
                gainNode.connect(this.audioContext.destination);

                oscillator.frequency.setValueAtTime(freq, now);
                oscillator.type = 'sine';

                gainNode.gain.setValueAtTime(0.2, now);
                gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration);

                oscillator.start(now);
                oscillator.stop(now + duration);
            }, index * 150);
        });
    }

    // Alert sound - Attention-grabbing
    playAlert(duration = 0.3) {
        if (!this.audioContext) return;

        const now = this.audioContext.currentTime;
        const pulses = 3;

        for (let i = 0; i < pulses; i++) {
            const startTime = now + (i * 0.4);
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            oscillator.frequency.setValueAtTime(880, startTime);
            oscillator.type = 'square';

            gainNode.gain.setValueAtTime(0.3, startTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

            oscillator.start(startTime);
            oscillator.stop(startTime + duration);
        }
    }

    // Beep sound - Simple notification
    playBeep(duration = 0.2) {
        if (!this.audioContext) return;

        const now = this.audioContext.currentTime;
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.frequency.setValueAtTime(440, now);
        oscillator.type = 'sine';

        gainNode.gain.setValueAtTime(0.3, now);
        gainNode.gain.setValueAtTime(0.3, now + duration * 0.9);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration);

        oscillator.start(now);
        oscillator.stop(now + duration);
    }

    // Gentle sound - Soft notification
    playGentle(duration = 1.5) {
        if (!this.audioContext) return;

        const now = this.audioContext.currentTime;
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.frequency.setValueAtTime(440, now);
        oscillator.frequency.exponentialRampToValueAtTime(880, now + duration * 0.5);
        oscillator.frequency.exponentialRampToValueAtTime(440, now + duration);
        oscillator.type = 'sine';

        gainNode.gain.setValueAtTime(0.15, now);
        gainNode.gain.setValueAtTime(0.15, now + duration * 0.8);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration);

        oscillator.start(now);
        oscillator.stop(now + duration);
    }

    // Urgent sound - High priority alarm
    playUrgent(duration = 0.3) {
        if (!this.audioContext) return;

        const now = this.audioContext.currentTime;
        const pulses = 5;

        for (let i = 0; i < pulses; i++) {
            const startTime = now + (i * 0.25);
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            oscillator.frequency.setValueAtTime(1000, startTime);
            oscillator.frequency.exponentialRampToValueAtTime(1200, startTime + duration);
            oscillator.type = 'sawtooth';

            gainNode.gain.setValueAtTime(0.4, startTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

            oscillator.start(startTime);
            oscillator.stop(startTime + duration);
        }
    }

    // Success sound - Positive notification
    playSuccess(duration = 0.8) {
        if (!this.audioContext) return;

        const now = this.audioContext.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5-E5-G5-C6 - Ascending

        notes.forEach((freq, index) => {
            setTimeout(() => {
                const oscillator = this.audioContext.createOscillator();
                const gainNode = this.audioContext.createGain();

                oscillator.connect(gainNode);
                gainNode.connect(this.audioContext.destination);

                oscillator.frequency.setValueAtTime(freq, now);
                oscillator.type = 'triangle';

                gainNode.gain.setValueAtTime(0.2, now);
                gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

                oscillator.start(now);
                oscillator.stop(now + 0.3);
            }, index * 100);
        });
    }

    // Reminder sound - Soft repeating tone
    playReminder(duration = 0.4) {
        if (!this.audioContext) return;

        const now = this.audioContext.currentTime;
        const pulses = 2;

        for (let i = 0; i < pulses; i++) {
            const startTime = now + (i * 0.6);
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            oscillator.frequency.setValueAtTime(660, startTime);
            oscillator.type = 'sine';

            gainNode.gain.setValueAtTime(0.25, startTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

            oscillator.start(startTime);
            oscillator.stop(startTime + duration);
        }
    }

    // Alarm sound - Persistent attention-grabbing alarm
    playAlarm(duration = 0.5) {
        if (!this.audioContext) return;

        const now = this.audioContext.currentTime;
        const pulses = 4; // More pulses for alarm

        for (let i = 0; i < pulses; i++) {
            const startTime = now + (i * 0.4);
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            // Alternating frequencies for classic alarm sound
            const frequency = i % 2 === 0 ? 800 : 1000;
            oscillator.frequency.setValueAtTime(frequency, startTime);
            oscillator.type = 'square';

            // Higher volume for alarm
            gainNode.gain.setValueAtTime(0.4, startTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

            oscillator.start(startTime);
            oscillator.stop(startTime + duration);
        }
    }

    // Play sound by name
    play(soundName) {
        const methodName = `play${soundName.charAt(0).toUpperCase() + soundName.slice(1)}`;
        if (typeof this[methodName] === 'function') {
            this[methodName]();
        } else {
            console.warn(`[Sound] Unknown sound: ${soundName}`);
            this.playBeep(); // Fallback
        }
    }

    // Get all available sounds
    getAllSounds() {
        return this.sounds;
    }

    // Test play with visual feedback
    async testPlay(soundName) {
        this.play(soundName);
        return new Promise(resolve => setTimeout(resolve, 2000));
    }
}

// Global sound system instance
const notificationSounds = new NotificationSoundSystem();

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = NotificationSoundSystem;
}
