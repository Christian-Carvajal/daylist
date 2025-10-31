/**
 * Google Calendar Sync Module for Daylist
 * Handles authentication, syncing events between Daylist and Google Calendar
 * Version: 1.0.0
 */

class GoogleCalendarSync {
    constructor() {
        this.isSignedIn = false;
        this.gapiInited = false;
        this.gisInited = false;
        this.tokenClient = null;
        this.accessToken = null;
    }

    /**
     * Initialize Google API and Identity Services
     */
    async init() {
        try {
            console.log('🔄 Loading Google API...');
            
            // Load the Google API client library
            await this.loadGoogleAPI();
            
            console.log('✅ Google API loaded');
            
            // Check if user was previously signed in and restore session if valid
            const sessionRestored = await this.restoreSession();
            
            if (sessionRestored) {
                console.log('✅ Previous session restored successfully');
            } else {
                console.log('ℹ️ No valid previous session found');
            }
            
            console.log('✅ Google Calendar Sync initialized');
        } catch (error) {
            console.error('❌ Failed to initialize Google Calendar Sync:', error);
            throw error;
        }
    }

    /**
     * Load Google API client library
     */
    loadGoogleAPI() {
        return new Promise((resolve, reject) => {
            if (typeof gapi !== 'undefined') {
                gapi.load('client', async () => {
                    try {
                        await gapi.client.init({
                            apiKey: GOOGLE_CONFIG.apiKey,
                            discoveryDocs: GOOGLE_CONFIG.discoveryDocs,
                        });
                        this.gapiInited = true;
                        this.initTokenClient();
                        resolve();
                    } catch (error) {
                        reject(error);
                    }
                });
            } else {
                reject(new Error('Google API not loaded'));
            }
        });
    }

    /**
     * Initialize Google Identity Services token client
     */
    initTokenClient() {
        if (typeof google !== 'undefined' && google.accounts && google.accounts.oauth2) {
            this.tokenClient = google.accounts.oauth2.initTokenClient({
                client_id: GOOGLE_CONFIG.clientId,
                scope: GOOGLE_CONFIG.scopes,
                callback: (tokenResponse) => {
                    this.accessToken = tokenResponse.access_token;
                    this.isSignedIn = true;
                    
                    // Set the access token for gapi client
                    gapi.client.setToken({
                        access_token: tokenResponse.access_token
                    });
                    
                    this.saveSession(tokenResponse);
                    this.onSignInSuccess();
                },
            });
            this.gisInited = true;
        }
    }

    /**
     * Sign in to Google
     */
    async signIn() {
        if (!this.gisInited || !this.gapiInited) {
            alert('Google Calendar is still loading. Please try again in a moment.');
            return;
        }

        try {
            // Request an access token
            if (this.tokenClient) {
                this.tokenClient.requestAccessToken({ prompt: 'consent' });
            }
        } catch (error) {
            console.error('Sign in error:', error);
            alert('Failed to sign in to Google Calendar. Please try again.');
        }
    }

    /**
     * Sign out from Google
     */
    signOut() {
        if (this.accessToken) {
            google.accounts.oauth2.revoke(this.accessToken, () => {
                console.log('Access token revoked');
            });
        }
        
        this.isSignedIn = false;
        this.accessToken = null;
        this.clearSession();
        this.onSignOutSuccess();
    }

    /**
     * Save session to localStorage
     */
    saveSession(tokenResponse) {
        const session = {
            access_token: tokenResponse.access_token,
            expires_in: tokenResponse.expires_in,
            timestamp: Date.now(),
        };
        localStorage.setItem('google_calendar_session', JSON.stringify(session));
        console.log('💾 Session saved, expires in:', tokenResponse.expires_in, 'seconds');
    }

    /**
     * Restore session from localStorage if valid
     * Returns true if session was restored, false otherwise
     */
    async restoreSession() {
        const sessionStr = localStorage.getItem('google_calendar_session');
        if (!sessionStr) {
            return false;
        }

        try {
            const session = JSON.parse(sessionStr);
            const expiryTime = session.timestamp + (session.expires_in * 1000);
            const now = Date.now();
            
            // Check if session is expired (with 5 minute buffer)
            const bufferTime = 5 * 60 * 1000; // 5 minutes
            if (now >= (expiryTime - bufferTime)) {
                console.log('⏰ Previous session expired');
                this.clearSession();
                return false;
            }
            
            // Session is still valid
            console.log('🔄 Restoring previous session...');
            this.accessToken = session.access_token;
            
            // Set the token in gapi client
            gapi.client.setToken({
                access_token: session.access_token
            });
            
            // Test if the token actually works by making a simple API call
            try {
                await gapi.client.calendar.calendarList.list({
                    maxResults: 1
                });
                
                // Token works!
                this.isSignedIn = true;
                this.onSignInSuccess();
                console.log('✅ Session restored and validated');
                return true;
            } catch (error) {
                // Token is invalid or expired
                console.warn('⚠️ Stored token is invalid:', error.status || error.message);
                this.clearSession();
                this.isSignedIn = false;
                this.accessToken = null;
                return false;
            }
            
        } catch (error) {
            console.error('❌ Error restoring session:', error);
            this.clearSession();
            return false;
        }
    }

    /**
     * Clear session from localStorage
     */
    clearSession() {
        localStorage.removeItem('google_calendar_session');
    }

    /**
     * Get list of user's calendars
     */
    async getCalendarList() {
        try {
            // Ensure we have a valid token
            if (!this.accessToken) {
                throw new Error('No access token available');
            }
            
            // Make sure the token is set
            gapi.client.setToken({
                access_token: this.accessToken
            });
            
            const response = await gapi.client.calendar.calendarList.list();
            return response.result.items;
        } catch (error) {
            console.error('Error fetching calendar list:', error);
            
            // If token expired, clear session
            if (error.status === 401 || error.status === 403) {
                console.warn('⚠️ Token expired or invalid, clearing session');
                this.clearSession();
                this.isSignedIn = false;
                this.accessToken = null;
                throw new Error('Please sign in again to Google Calendar');
            }
            
            throw error;
        }
    }

    /**
     * Get primary calendar ID
     */
    async getPrimaryCalendarId() {
        const calendars = await this.getCalendarList();
        const primary = calendars.find(cal => cal.primary);
        return primary ? primary.id : 'primary';
    }

    /**
     * Import events from Google Calendar
     */
    async importEventsFromGoogle(startDate = null, endDate = null) {
        if (!this.isSignedIn) {
            console.warn('Not signed in to Google Calendar');
            return [];
        }

        try {
            // Ensure token is set before making API call
            if (!this.accessToken) {
                throw new Error('No access token available');
            }
            
            gapi.client.setToken({
                access_token: this.accessToken
            });
            
            const calendarId = await this.getPrimaryCalendarId();
            
            // Get events from 1 year ago to 1 year in the future to ensure we catch everything
            const oneYearAgo = new Date();
            oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
            
            const oneYearAhead = new Date();
            oneYearAhead.setFullYear(oneYearAhead.getFullYear() + 1);
            
            const params = {
                calendarId: calendarId,
                timeMin: startDate ? new Date(startDate).toISOString() : oneYearAgo.toISOString(),
                timeMax: endDate ? new Date(endDate).toISOString() : oneYearAhead.toISOString(),
                maxResults: 2500, // Increased from 100 to get more events
                singleEvents: true,
                orderBy: 'startTime',
            };

            console.log('📥 Fetching events from Google Calendar...', params);
            const response = await gapi.client.calendar.events.list(params);
            const googleEvents = response.result.items || [];

            console.log(`📥 Fetched ${googleEvents.length} events from Google Calendar`);

            // Convert Google Calendar events to Daylist format
            const daylists = googleEvents.map(event => this.convertGoogleEventToDaylist(event));
            
            return daylists;
        } catch (error) {
            console.error('Error importing events from Google Calendar:', error);
            
            // If token expired, clear session
            if (error.status === 401 || error.status === 403) {
                console.warn('⚠️ Token expired or invalid, clearing session');
                this.clearSession();
                this.isSignedIn = false;
                this.accessToken = null;
                throw new Error('Please sign in again to Google Calendar');
            }
            
            throw error;
        }
    }

    /**
     * Convert Google Calendar event to Daylist format
     */
    convertGoogleEventToDaylist(googleEvent) {
        // Log raw Google Calendar data for debugging
        console.log(`🔍 Converting event "${googleEvent.summary}":`, {
            'start.dateTime': googleEvent.start.dateTime,
            'start.date': googleEvent.start.date,
            'end.dateTime': googleEvent.end.dateTime,
            'end.date': googleEvent.end.date
        });
        
        const startDateTime = googleEvent.start.dateTime || googleEvent.start.date;
        const endDateTime = googleEvent.end.dateTime || googleEvent.end.date;
        const startDate = new Date(startDateTime);
        const endDate = new Date(endDateTime);
        const eventType = this.determineEventType(googleEvent);
        
        // Get the appropriate icon based on event type
        const typeIcons = {
            'exam': '📝',
            'assignment': '📋',
            'class': '📚',
            'event': '🎉',
            'other': '📌'
        };
        
        // Format time with start and end (e.g., "6:00 - 7:00")
        let timeStr = '';
        
        // Check if this is a timed event (not all-day)
        if (googleEvent.start.dateTime && googleEvent.end.dateTime) {
            // Has specific times - extract time from the datetime string directly
            // Google Calendar format: "2025-10-28T06:00:00-07:00"
            // We want to extract: "06:00" from the original timezone
            
            // Extract time portion from ISO string (format: YYYY-MM-DDTHH:MM:SS)
            const startTime = googleEvent.start.dateTime.split('T')[1].substring(0, 5);
            const endTime = googleEvent.end.dateTime.split('T')[1].substring(0, 5);
            timeStr = `${startTime}-${endTime}`;
            
            console.log(`⏰ Event "${googleEvent.summary}":`, {
                rawStart: googleEvent.start.dateTime,
                rawEnd: googleEvent.end.dateTime,
                extractedStart: startTime,
                extractedEnd: endTime,
                stored: timeStr
            });
        } else {
            // All-day event
            console.log(`📅 Event "${googleEvent.summary}": All-day event (no specific time)`);
        }
        
        const convertedEvent = {
            id: `google_${googleEvent.id}`,
            title: googleEvent.summary || 'Untitled Event',
            date: startDate.toISOString().split('T')[0],
            time: timeStr,
            type: eventType,
            typeIcon: typeIcons[eventType] || '📌',
            courseId: null,
            courseName: '',
            courseColor: '',
            description: googleEvent.description || '',
            googleEventId: googleEvent.id,
            syncedWithGoogle: true,
            createdAt: googleEvent.created || new Date().toISOString()
        };
        
        console.log(`✅ Converted event:`, {
            title: convertedEvent.title,
            date: convertedEvent.date,
            time: convertedEvent.time,
            timeLength: convertedEvent.time.length
        });
        
        return convertedEvent;
    }

    /**
     * Determine event type based on Google Calendar event
     */
    determineEventType(googleEvent) {
        const summary = (googleEvent.summary || '').toLowerCase();
        const description = (googleEvent.description || '').toLowerCase();
        const combined = summary + ' ' + description;

        if (combined.includes('exam') || combined.includes('test')) return 'exam';
        if (combined.includes('assignment') || combined.includes('homework')) return 'assignment';
        if (combined.includes('class') || combined.includes('lecture')) return 'class';
        if (combined.includes('event')) return 'event';
        
        return 'other';
    }

    /**
     * Export Daylist event to Google Calendar
     */
    async exportEventToGoogle(daylists) {
        if (!this.isSignedIn) {
            console.warn('Not signed in to Google Calendar');
            return null;
        }

        try {
            const calendarId = await this.getPrimaryCalendarId();
            
            // Check if event already exists in Google Calendar
            if (daylists.googleEventId) {
                return await this.updateGoogleEvent(daylists);
            }

            // Create new event
            const googleEvent = this.convertDaylistToGoogleEvent(daylists);
            
            const response = await gapi.client.calendar.events.insert({
                calendarId: calendarId,
                resource: googleEvent,
            });

            console.log('✅ Event exported to Google Calendar:', response.result.htmlLink);
            return response.result.id;
        } catch (error) {
            console.error('Error exporting event to Google Calendar:', error);
            return null;
        }
    }

    /**
     * Update existing Google Calendar event
     */
    async updateGoogleEvent(daylists) {
        try {
            const calendarId = await this.getPrimaryCalendarId();
            const googleEvent = this.convertDaylistToGoogleEvent(daylists);
            
            const response = await gapi.client.calendar.events.update({
                calendarId: calendarId,
                eventId: daylists.googleEventId,
                resource: googleEvent,
            });

            console.log('✅ Event updated in Google Calendar');
            return response.result.id;
        } catch (error) {
            console.error('Error updating Google Calendar event:', error);
            return null;
        }
    }

    /**
     * Convert Daylist event to Google Calendar format
     */
    convertDaylistToGoogleEvent(daylists) {
        const eventDate = new Date(daylists.date);
        
        let start, end;
        if (daylists.time) {
            const [hours, minutes] = daylists.time.split(':');
            eventDate.setHours(parseInt(hours), parseInt(minutes), 0);
            start = { dateTime: eventDate.toISOString() };
            
            // Set end time 1 hour later
            const endDate = new Date(eventDate);
            endDate.setHours(endDate.getHours() + 1);
            end = { dateTime: endDate.toISOString() };
        } else {
            // All-day event
            start = { date: daylists.date };
            end = { date: daylists.date };
        }

        const eventType = this.getEventTypeEmoji(daylists.type);
        
        return {
            summary: `${eventType} ${daylists.title}`,
            description: daylists.description || `Created from Daylist`,
            start: start,
            end: end,
            colorId: this.getColorIdForType(daylists.type),
        };
    }

    /**
     * Get emoji for event type
     */
    getEventTypeEmoji(type) {
        const emojiMap = {
            'exam': '📝',
            'assignment': '📋',
            'class': '📚',
            'event': '🎉',
            'other': '📌',
        };
        return emojiMap[type] || '📌';
    }

    /**
     * Get Google Calendar color ID for event type
     */
    getColorIdForType(type) {
        const colorMap = {
            'exam': '11', // Red
            'assignment': '5', // Yellow
            'class': '9', // Blue
            'event': '10', // Green
            'other': '8', // Gray
        };
        return colorMap[type] || '8';
    }

    /**
     * Delete event from Google Calendar
     */
    async deleteEventFromGoogle(googleEventId) {
        if (!this.isSignedIn || !googleEventId) {
            return false;
        }

        try {
            const calendarId = await this.getPrimaryCalendarId();
            
            await gapi.client.calendar.events.delete({
                calendarId: calendarId,
                eventId: googleEventId,
            });

            console.log('✅ Event deleted from Google Calendar');
            return true;
        } catch (error) {
            console.error('Error deleting event from Google Calendar:', error);
            return false;
        }
    }

    /**
     * Two-way sync: Merge Daylist events with Google Calendar
     */
    async performTwoWaySync() {
        if (!this.isSignedIn) {
            throw new Error('Please sign in to Google Calendar first');
        }

        try {
            console.log('🔄 Starting two-way sync...');
            
            // Import from Google Calendar
            const googleEvents = await this.importEventsFromGoogle();
            console.log(`📥 Fetched ${googleEvents.length} events from Google Calendar`);
            
            let importCount = 0;
            let exportCount = 0;
            let updateCount = 0;

            // Get existing Daylist events
            let allEvents = getEvents(); // Get current events from localStorage
            console.log(`📋 Current Daylist events: ${allEvents.length}`);
            
            // Create a map of existing events by their Google Event ID for quick lookup
            const existingEventMap = new Map();
            allEvents.forEach(event => {
                if (event.googleEventId) {
                    existingEventMap.set(event.googleEventId, event);
                }
            });
            
            // Import Google events that don't exist in Daylist
            const newEventsToAdd = [];
            for (const googleEvent of googleEvents) {
                const existingEvent = existingEventMap.get(googleEvent.googleEventId);
                
                if (!existingEvent) {
                    // New event from Google - add it
                    newEventsToAdd.push(googleEvent);
                    importCount++;
                    console.log(`➕ Importing new event: ${googleEvent.title}`);
                } else {
                    // Event already exists - check if we need to update it
                    if (existingEvent.title !== googleEvent.title || 
                        existingEvent.date !== googleEvent.date ||
                        existingEvent.time !== googleEvent.time) {
                        // Update the existing event with Google Calendar data
                        Object.assign(existingEvent, googleEvent);
                        updateCount++;
                        console.log(`🔄 Updating event: ${googleEvent.title}`);
                    }
                }
            }
            
            // Add all new events at once
            if (newEventsToAdd.length > 0) {
                allEvents = allEvents.concat(newEventsToAdd);
            }

            // Export Daylist events that aren't synced with Google
            for (const event of allEvents) {
                // Skip events that already have a Google ID (they're already synced)
                if (event.googleEventId) {
                    continue;
                }
                
                // Export local-only events to Google
                console.log(`📤 Exporting to Google: ${event.title}`);
                const googleEventId = await this.exportEventToGoogle(event);
                if (googleEventId) {
                    // Update local event with Google ID
                    event.googleEventId = googleEventId;
                    event.syncedWithGoogle = true;
                    exportCount++;
                    console.log(`✅ Exported: ${event.title}`);
                }
            }

            // Save all events back to localStorage
            saveEvents(allEvents);
            
            console.log(`✅ Sync complete!`);
            console.log(`   📥 Imported: ${importCount}`);
            console.log(`   📤 Exported: ${exportCount}`);
            console.log(`   🔄 Updated: ${updateCount}`);
            console.log(`   📊 Total events: ${allEvents.length}`);
            
            return { 
                imported: importCount, 
                exported: exportCount,
                updated: updateCount,
                total: allEvents.length
            };
        } catch (error) {
            console.error('❌ Error during two-way sync:', error);
            return { imported: 0, exported: 0, updated: 0 };
        }
    }

    /**
     * Get sync status
     */
    getSyncStatus() {
        return {
            isSignedIn: this.isSignedIn,
            isReady: this.gapiInited && this.gisInited,
        };
    }

    /**
     * Callback when sign in is successful
     */
    onSignInSuccess() {
        console.log('✅ Signed in to Google Calendar');
        
        // Update UI
        if (typeof updateGoogleCalendarUI === 'function') {
            updateGoogleCalendarUI(true);
        }

        // Dispatch custom event
        window.dispatchEvent(new CustomEvent('googleCalendarSignIn', { 
            detail: { signedIn: true } 
        }));
    }

    /**
     * Callback when sign out is successful
     */
    onSignOutSuccess() {
        console.log('✅ Signed out from Google Calendar');
        
        // Update UI
        if (typeof updateGoogleCalendarUI === 'function') {
            updateGoogleCalendarUI(false);
        }

        // Dispatch custom event
        window.dispatchEvent(new CustomEvent('googleCalendarSignOut', { 
            detail: { signedIn: false } 
        }));
    }
}

// Create global instance
const googleCalendarSync = new GoogleCalendarSync();

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        // Wait for Google API to load
        setTimeout(() => googleCalendarSync.init(), 1000);
    });
} else {
    setTimeout(() => googleCalendarSync.init(), 1000);
}
