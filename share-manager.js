/**
 * Share Manager - URL-based data sharing system
 * Allows sharing To-Do lists, Courses, and Schedule data via encoded URLs
 */

const ShareManager = {
    // Base URL for sharing (update this when deployed to Netlify)
    baseURL: window.location.origin,
    
    /**
     * Compress and encode data for URL
     */
    encodeData(data) {
        try {
            console.log('=== ENCODING DATA ===');
            console.log('Data being encoded:', data);
            console.log('sharedBy in data:', data.sharedBy);
            
            const jsonString = JSON.stringify(data);
            console.log('JSON string:', jsonString.substring(0, 200) + '...');
            
            // Use LZString compression if available, otherwise use base64
            if (typeof LZString !== 'undefined') {
                const encoded = LZString.compressToEncodedURIComponent(jsonString);
                console.log('Encoded (LZString) length:', encoded.length);
                console.log('====================');
                return encoded;
            } else {
                const encoded = btoa(encodeURIComponent(jsonString));
                console.log('Encoded (base64) length:', encoded.length);
                console.log('====================');
                return encoded;
            }
        } catch (error) {
            console.error('Error encoding data:', error);
            throw new Error('Failed to encode data for sharing');
        }
    },
    
    /**
     * Decode and decompress data from URL
     */
    decodeData(encodedData) {
        try {
            // Try LZString decompression first
            if (typeof LZString !== 'undefined') {
                const jsonString = LZString.decompressFromEncodedURIComponent(encodedData);
                if (jsonString) {
                    return JSON.parse(jsonString);
                }
            }
            
            // Fallback to base64
            const jsonString = decodeURIComponent(atob(encodedData));
            return JSON.parse(jsonString);
        } catch (error) {
            console.error('Error decoding data:', error);
            throw new Error('Failed to decode shared data');
        }
    },
    
    /**
     * Get current tasks data
     */
    getTasksData() {
        const tasks = JSON.parse(localStorage.getItem('studentPlannerTasks') || '[]');
        return tasks;
    },
    
    /**
     * Get current courses data
     */
    getCoursesData() {
        const courses = JSON.parse(localStorage.getItem('studentPlannerCourses') || '[]');
        return courses;
    },
    
    /**
     * Get current schedule data
     */
    getScheduleData() {
        const schedule = JSON.parse(localStorage.getItem('scheduleClasses') || '[]');
        return schedule;
    },
    
    /**
     * Generate share link for selected data types
     * @param {Object} options - {tasks: boolean, courses: boolean, schedule: boolean}
     * @returns {string} Share URL
     */
    generateShareLink(options) {
        // Get user name from localStorage
        const userData = localStorage.getItem('studentPlannerUser');
        let userName = 'Daylist User';
        
        console.log('=== SHARE LINK GENERATION ===');
        console.log('Raw userData from localStorage:', userData);
        
        if (userData) {
            try {
                const parsedData = JSON.parse(userData);
                console.log('Parsed user data:', parsedData);
                userName = parsedData.name || 'Daylist User';
                console.log('Extracted user name:', userName);
            } catch (error) {
                console.error('Error parsing user data:', error);
            }
        } else {
            console.warn('No userData found in localStorage');
        }
        
        // Trim and check if name is empty
        userName = userName.trim();
        if (!userName || userName === '') {
            console.warn('User name is empty, using default');
            userName = 'Daylist User';
        }
        
        const shareData = {
            timestamp: new Date().toISOString(),
            sharedBy: userName,
            data: {}
        };
        
        console.log('ShareData object being created:', shareData);
        console.log('sharedBy field:', shareData.sharedBy);
        console.log('============================');
        
        if (options.tasks) {
            shareData.data.tasks = this.getTasksData();
        }
        
        if (options.courses) {
            shareData.data.courses = this.getCoursesData();
        }
        
        if (options.schedule) {
            shareData.data.schedule = this.getScheduleData();
        }
        
        // Check if any data is selected
        if (!options.tasks && !options.courses && !options.schedule) {
            throw new Error('Please select at least one type of data to share');
        }
        
        // Encode data
        const encodedData = this.encodeData(shareData);
        
        // Generate URL
        const shareURL = `${this.baseURL}/view-shared.html?data=${encodedData}`;
        
        return shareURL;
    },
    
    /**
     * Copy link to clipboard
     */
    async copyToClipboard(text) {
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
                return true;
            } else {
                // Fallback for older browsers
                const textArea = document.createElement('textarea');
                textArea.value = text;
                textArea.style.position = 'fixed';
                textArea.style.left = '-999999px';
                textArea.style.top = '-999999px';
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();
                const successful = document.execCommand('copy');
                textArea.remove();
                return successful;
            }
        } catch (error) {
            console.error('Failed to copy:', error);
            return false;
        }
    },
    
    /**
     * Share via Web Share API (mobile friendly)
     */
    async shareViaWebShare(url, title) {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: title || 'My Daylist Data',
                    text: 'Check out my schedule and tasks!',
                    url: url
                });
                return true;
            } catch (error) {
                if (error.name !== 'AbortError') {
                    console.error('Error sharing:', error);
                }
                return false;
            }
        }
        return false;
    },
    
    /**
     * Open share modal
     */
    openShareModal() {
        const modal = document.getElementById('shareModal');
        if (modal) {
            modal.style.display = 'flex';
            // Reset checkboxes
            document.getElementById('shareTasksCheck').checked = false;
            document.getElementById('shareCoursesCheck').checked = false;
            document.getElementById('shareScheduleCheck').checked = false;
        }
    },
    
    /**
     * Close share modal
     */
    closeShareModal() {
        const modal = document.getElementById('shareModal');
        if (modal) {
            modal.style.display = 'none';
        }
    },
    
    /**
     * Handle share generation
     */
    async handleShareGeneration() {
        const tasksChecked = document.getElementById('shareTasksCheck')?.checked || false;
        const coursesChecked = document.getElementById('shareCoursesCheck')?.checked || false;
        const scheduleChecked = document.getElementById('shareScheduleCheck')?.checked || false;
        
        try {
            const shareURL = this.generateShareLink({
                tasks: tasksChecked,
                courses: coursesChecked,
                schedule: scheduleChecked
            });
            
            // Show the generated link
            const linkContainer = document.getElementById('generatedLinkContainer');
            const linkInput = document.getElementById('generatedLinkInput');
            
            if (linkContainer && linkInput) {
                linkInput.value = shareURL;
                linkContainer.style.display = 'block';
                
                // Scroll to show the link
                linkContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
            
            // Show success toast
            if (typeof toast !== 'undefined') {
                toast.success('✅ Share link generated successfully!');
            }
            
            return shareURL;
            
        } catch (error) {
            console.error('Share generation error:', error);
            if (typeof toast !== 'undefined') {
                toast.error('❌ ' + error.message);
            } else {
                alert('❌ ' + error.message);
            }
            return null;
        }
    },
    
    /**
     * Copy generated link
     */
    async copyGeneratedLink() {
        const linkInput = document.getElementById('generatedLinkInput');
        if (linkInput && linkInput.value) {
            const success = await this.copyToClipboard(linkInput.value);
            
            if (success) {
                if (typeof toast !== 'undefined') {
                    toast.success('📋 Link copied to clipboard!');
                } else {
                    alert('✅ Link copied to clipboard!');
                }
                
                // Visual feedback
                const copyBtn = document.getElementById('copyLinkBtn');
                if (copyBtn) {
                    const originalText = copyBtn.innerHTML;
                    copyBtn.innerHTML = '✅ Copied!';
                    setTimeout(() => {
                        copyBtn.innerHTML = originalText;
                    }, 2000);
                }
            } else {
                // Select the text for manual copy
                linkInput.select();
                if (typeof toast !== 'undefined') {
                    toast.info('Please copy the link manually');
                } else {
                    alert('Please copy the link manually');
                }
            }
        }
    },
    
    /**
     * Share via native share
     */
    async shareGeneratedLink() {
        const linkInput = document.getElementById('generatedLinkInput');
        if (linkInput && linkInput.value) {
            const shared = await this.shareViaWebShare(linkInput.value, 'My Daylist Data');
            if (!shared) {
                // Fallback to copy
                await this.copyGeneratedLink();
            }
        }
    }
};

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeShareManager);
} else {
    initializeShareManager();
}

function initializeShareManager() {
    // Add event listeners if on settings page
    const shareBtn = document.getElementById('openShareModalBtn');
    if (shareBtn) {
        shareBtn.addEventListener('click', () => ShareManager.openShareModal());
    }
    
    const closeBtn = document.getElementById('closeShareModalBtn');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => ShareManager.closeShareModal());
    }
    
    const generateBtn = document.getElementById('generateShareLinkBtn');
    if (generateBtn) {
        generateBtn.addEventListener('click', () => ShareManager.handleShareGeneration());
    }
    
    const copyBtn = document.getElementById('copyLinkBtn');
    if (copyBtn) {
        copyBtn.addEventListener('click', () => ShareManager.copyGeneratedLink());
    }
    
    const shareNativeBtn = document.getElementById('shareNativeBtn');
    if (shareNativeBtn) {
        shareNativeBtn.addEventListener('click', () => ShareManager.shareGeneratedLink());
    }
}

// Make ShareManager globally available
window.ShareManager = ShareManager;
