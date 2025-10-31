// Google Calendar API Configuration
// This file contains your Google OAuth credentials
// 
// ⚠️ SECURITY NOTES:
// 1. ✅ API Key is RESTRICTED to specific domains in Google Cloud Console
// 2. ✅ API Key is RESTRICTED to Google Calendar API only
// 3. ✅ OAuth Client ID is PUBLIC and safe to expose (by design)
// 4. ℹ️  For browser-based apps, credentials MUST be in client code
// 5. ⚠️ Never commit this file to PUBLIC repositories (use .gitignore)
// 6. 🔒 Regularly rotate API keys (every 90 days recommended)
//
// Current restrictions applied in Google Cloud Console:
// - Allowed domains: daylist-task.netlify.app, localhost:5500, 127.0.0.1:5500
// - API restriction: Google Calendar API only
// - Application type: Web application

const GOOGLE_CONFIG = {
    // OAuth 2.0 Client ID (PUBLIC - safe to expose)
    clientId: '971694181602-vna7e568vrnoi6mocf7f623in9918ff1.apps.googleusercontent.com',
    
    // API Key (RESTRICTED to specific domains and APIs)
    apiKey: 'AIzaSyA0c7uI6EAiSkFOCbCczCthhys-jn2nXqY',
    
    // Google Calendar API discovery document
    discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest'],
    
    // OAuth scopes requested
    scopes: 'https://www.googleapis.com/auth/calendar',
    
    // Production redirect URI
    redirectUri: 'https://daylist-task.netlify.app',
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GOOGLE_CONFIG;
}
