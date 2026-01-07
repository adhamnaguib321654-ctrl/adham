// ===== CONSTANTS & CONFIG =====
const CONFIG = {
    API_BASE_URL: '/api',
    DEFAULT_LANGUAGE: 'ar',
    SUPPORTED_LANGUAGES: ['ar', 'en', 'es', 'fr'],
    UPDATE_INTERVAL: 30000, // 30 seconds
    SESSION_TIMEOUT: 30 * 60 * 1000, // 30 minutes
};

// ===== STATE MANAGEMENT =====
let AppState = {
    currentLanguage: CONFIG.DEFAULT_LANGUAGE,
    userTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    isDarkMode: true,
    notifications: [],
    liveMatches: [],
    lastUpdate: null,
    sessionStart: new Date(),
    isMobile: window.innerWidth <= 768,
    currentPage: getCurrentPage(),
};

// ===== DOM ELEMENTS CACHE =====
const DOM = {
    body: document.body,
    loadingScreen: document.getElementById('loading-screen'),
    languageSwitcher: document.getElementById('language-switcher'),
    currentTime: document.getElementById('current-time'),
    userTimezone: document.getElementById('user-timezone'),
    mobileMenuToggle: document.getElementById('mobile-menu-toggle'),
    mobileMenu: document.getElementById('mobile-menu'),
    notificationBtn: document.getElementById('notification-btn'),
    notificationsPanel: document.getElementById('notifications-panel'),
    closeMenu: document.getElementById('close-menu'),
    closeNotifications: document.getElementById('close-notifications'),
};

// ===== UTILITY FUNCTIONS =====
function getCurrentPage() {
    const path = window.location.pathname;
    if (path.includes('matches')) return 'matches';
    if (path.includes('standings')) return 'standings';
    if (path.includes('leagues')) return 'leagues';
    if (path.includes('teams')) return 'teams';
    if (path.includes('admin')) return 'admin';
    return 'home';
}

function formatDate(date, options = {}) {
    const defaultOptions = {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: AppState.userTimezone,
    };
    
    return new Date(date).toLocaleDateString(
        AppState.currentLanguage === 'ar' ? 'ar-EG' : 'en-US',
        { ...defaultOptions, ...options }
    );
}

function formatTime(date) {
    return new Date(date).toLocaleTimeString(
        AppState.currentLanguage === 'ar' ? 'ar-EG' : 'en-US',
        {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: AppState.userTimezone,
        }
    );
}

function debounce(func, wait) {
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

function throttle(func, limit) {
    let inThrottle;
    return function() {
        const args = arguments;
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// ===== LANGUAGE MANAGEMENT =====
class LanguageManager {
    constructor() {
        this.translations = {};
        this.init();
    }

    async init() {
        await this.detectLanguage();
        await this.loadTranslations();
        this.setupLanguageSwitcher();
        this.applyTranslations();
    }

    detectLanguage() {
        // Check localStorage first
        const savedLang = localStorage.getItem('preferredLanguage');
        if (savedLang && CONFIG.SUPPORTED_LANGUAGES.includes(savedLang)) {
            AppState.currentLanguage = savedLang;
            return;
        }

        // Check browser language
        const browserLang = navigator.language || navigator.userLanguage;
        const langCode = browserLang.split('-')[0];
        
        if (CONFIG.SUPPORTED_LANGUAGES.includes(langCode)) {
            AppState.currentLanguage = langCode;
        }

        // Set Arabic as default for RTL languages
        const rtlLanguages = ['ar', 'he', 'fa', 'ur'];
        if (rtlLanguages.some(lang => browserLang.includes(lang))) {
            AppState.currentLanguage = 'ar';
        }
    }

    async loadTranslations() {
        try {
            const response = await fetch(`/translations/${AppState.currentLanguage}.json`);
            if (!response.ok) throw new Error('Translation file not found');
            
            this.translations = await response.json();
            console.log(`Translations loaded: ${AppState.currentLanguage}`);
        } catch (error) {
            console.error('Failed to load translations:', error);
            // Load default Arabic translations
            try {
                const response = await fetch('/translations/ar.json');
                this.translations = await response.json();
                AppState.currentLanguage = 'ar';
            } catch (fallbackError) {
                console.error('Failed to load fallback translations:', fallbackError);
                this.translations = {};
            }
        }
    }

    setupLanguageSwitcher() {
        if (!DOM.languageSwitcher) return;

        // Set current language in switcher
        DOM.languageSwitcher.value = AppState.currentLanguage;
        
        // Handle language change
        DOM.languageSwitcher.addEventListener('change', (e) => {
            this.changeLanguage(e.target.value);
        });

        // Handle mobile language switcher if exists
        const mobileLangSelect = document.getElementById('mobile-lang-select');
        if (mobileLangSelect) {
            mobileLangSelect.value = AppState.currentLanguage;
            mobileLangSelect.addEventListener('change', (e) => {
                this.changeLanguage(e.target.value);
            });
        }
    }

    async changeLanguage(langCode) {
        if (!CONFIG.SUPPORTED_LANGUAGES.includes(langCode)) {
            console.error(`Unsupported language: ${langCode}`);
            return;
        }

        AppState.currentLanguage = langCode;
        localStorage.setItem('preferredLanguage', langCode);
        
        await this.loadTranslations();
        this.applyTranslations();
        
        // Update RTL/LTR direction
        this.updatePageDirection();
        
        // Save to localStorage
        localStorage.setItem('preferredLanguage', langCode);
        
        // Show notification
        this.showLanguageChangeNotification();
    }

    updatePageDirection() {
        const isRTL = AppState.currentLanguage === 'ar';
        document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
        document.documentElement.lang = AppState.currentLanguage;
        
        // Update font family based on language
        if (isRTL) {
            document.body.style.fontFamily = "'Cairo', 'Segoe UI', sans-serif";
        } else {
            document.body.style.fontFamily = "'Segoe UI', 'Roboto', 'Cairo', sans-serif";
        }
    }

    applyTranslations() {
        // Translate elements with data-translate attribute
        document.querySelectorAll('[data-translate]').forEach(element => {
            const keys = element.getAttribute('data-translate').split('.');
            let value = this.translations;
            
            keys.forEach(key => {
                if (value && typeof value === 'object') {
                    value = value[key];
                }
            });
            
            if (value && typeof value === 'string') {
                if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
                    element.placeholder = value;
                } else if (element.hasAttribute('title')) {
                    element.setAttribute('title', value);
                } else {
                    element.textContent = value;
                }
            }
        });

        // Update meta tags
        this.updateMetaTags();
    }

    updateMetaTags() {
        const title = this.translations.site?.name || '90+ كورة';
        document.title = `${title} - ${this.translations.site?.tagline || ''}`;
        
        // Update Open Graph tags
        this.updateMetaProperty('og:title', title);
        this.updateMetaProperty('og:locale', AppState.currentLanguage);
        this.updateMetaProperty('og:description', this.translations.site?.description || '');
    }

    updateMetaProperty(property, content) {
        let meta = document.querySelector(`meta[property="${property}"]`);
        if (!meta) {
            meta = document.createElement('meta');
            meta.setAttribute('property', property);
            document.head.appendChild(meta);
        }
        meta.setAttribute('content', content);
    }

    showLanguageChangeNotification() {
        const message = this.translations.notifications?.languageChanged || 'Language changed successfully';
        showNotification(message, 'success');
    }

    getTranslation(key, defaultValue = '') {
        const keys = key.split('.');
        let value = this.translations;
        
        keys.forEach(k => {
            if (value && typeof value === 'object') {
                value = value[k];
            }
        });
        
        return value || defaultValue;
    }
}

// ===== TIME MANAGEMENT =====
class TimeManager {
    constructor() {
        this.updateInterval = null;
        this.init();
    }

    init() {
        this.updateCurrentTime();
        this.setupAutoUpdate();
        this.displayUserTimezone();
    }

    updateCurrentTime() {
        if (!DOM.currentTime) return;
        
        const now = new Date();
        DOM.currentTime.textContent = formatTime(now);
        
        // Update date display if exists
        const dateElement = document.getElementById('current-date');
        if (dateElement) {
            dateElement.textContent = formatDate(now, {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        }
    }

    setupAutoUpdate() {
        // Update every second
        this.updateInterval = setInterval(() => {
            this.updateCurrentTime();
        }, 1000);
    }

    displayUserTimezone() {
        if (!DOM.userTimezone) return;
        DOM.userTimezone.textContent = AppState.userTimezone;
    }

    convertToLocalTime(utcTime) {
        const date = new Date(utcTime);
        return date.toLocaleString(
            AppState.currentLanguage === 'ar' ? 'ar-EG' : 'en-US',
            {
                hour: '2-digit',
                minute: '2-digit',
                timeZone: AppState.userTimezone,
            }
        );
    }

    formatRelativeTime(date) {
        const now = new Date();
        const diffMs = now - new Date(date);
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'الآن';
        if (diffMins < 60) return `منذ ${diffMins} دقيقة`;
        if (diffHours < 24) return `منذ ${diffHours} ساعة`;
        if (diffDays < 7) return `منذ ${diffDays} يوم`;
        
        return formatDate(date, {
            month: 'short',
            day: 'numeric'
        });
    }
}

// ===== NOTIFICATION SYSTEM =====
class NotificationManager {
    constructor() {
        this.notifications = [];
        this.init();
    }

    init() {
        this.loadNotifications();
        this.setupNotificationButton();
        this.setupNotificationsPanel();
    }

    loadNotifications() {
        // Load from localStorage
        const saved = localStorage.getItem('notifications');
        if (saved) {
            try {
                this.notifications = JSON.parse(saved);
            } catch (error) {
                console.error('Failed to load notifications:', error);
                this.notifications = [];
            }
        }

        // Add sample notifications if none
        if (this.notifications.length === 0) {
            this.addSampleNotifications();
        }

        this.updateNotificationBadge();
    }

    addSampleNotifications() {
        const sampleNotifications = [
            {
                id: 1,
                type: 'match_start',
                title: 'بدأت المباراة',
                message: 'مانشستر سيتي vs ليفربول بدأت الآن',
                timestamp: new Date(Date.now() - 300000).toISOString(), // 5 minutes ago
                read: false,
                icon: 'fas fa-futbol'
            },
            {
                id: 2,
                type: 'goal',
                title: 'هدف!',
                message: 'مانشستر سيتي 1 - 0 ليفربول',
                timestamp: new Date(Date.now() - 600000).toISOString(), // 10 minutes ago
                read: false,
                icon: 'fas fa-futbol'
            },
            {
                id: 3,
                type: 'match_end',
                title: 'انتهت المباراة',
                message: 'الأهلي 3 - 1 الزمالك',
                timestamp: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
                read: true,
                icon: 'fas fa-flag-checkered'
            }
        ];

        this.notifications = sampleNotifications;
        this.saveNotifications();
    }

    saveNotifications() {
        localStorage.setItem('notifications', JSON.stringify(this.notifications));
    }

    setupNotificationButton() {
        if (!DOM.notificationBtn) return;

        DOM.notificationBtn.addEventListener('click', () => {
            this.toggleNotificationsPanel();
        });

        // Update badge on load
        this.updateNotificationBadge();
    }

    setupNotificationsPanel() {
        if (!DOM.notificationsPanel) return;

        DOM.closeNotifications?.addEventListener('click', () => {
            this.hideNotificationsPanel();
        });

        // Close panel when clicking outside
        document.addEventListener('click', (e) => {
            if (DOM.notificationsPanel.classList.contains('active') &&
                !DOM.notificationsPanel.contains(e.target) &&
                !DOM.notificationBtn.contains(e.target)) {
                this.hideNotificationsPanel();
            }
        });
    }

    toggleNotificationsPanel() {
        if (!DOM.notificationsPanel) return;
        
        DOM.notificationsPanel.classList.toggle('active');
        if (DOM.notificationsPanel.classList.contains('active')) {
            this.markAllAsRead();
            this.renderNotifications();
        }
    }

    hideNotificationsPanel() {
        if (!DOM.notificationsPanel) return;
        DOM.notificationsPanel.classList.remove('active');
    }

    renderNotifications() {
        if (!DOM.notificationsPanel) return;

        const notificationsList = DOM.notificationsPanel.querySelector('.notifications-list');
        if (!notificationsList) return;

        if (this.notifications.length === 0) {
            notificationsList.innerHTML = `
                <div class="empty-notifications">
                    <i class="fas fa-bell-slash"></i>
                    <p>لا توجد إشعارات</p>
                </div>
            `;
            return;
        }

        notificationsList.innerHTML = this.notifications.map(notification => `
            <div class="notification-item ${notification.read ? 'read' : 'unread'}" data-id="${notification.id}">
                <div class="notification-icon">
                    <i class="${notification.icon}"></i>
                </div>
                <div class="notification-content">
                    <h5>${notification.title}</h5>
                    <p>${notification.message}</p>
                    <small>${new TimeManager().formatRelativeTime(notification.timestamp)}</small>
                </div>
                ${!notification.read ? '<span class="unread-dot"></span>' : ''}
            </div>
        `).join('');

        // Add click handlers
        notificationsList.querySelectorAll('.notification-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const id = parseInt(item.dataset.id);
                this.markAsRead(id);
                
                // Handle notification click based on type
                const notification = this.notifications.find(n => n.id === id);
                if (notification) {
                    this.handleNotificationClick(notification);
                }
            });
        });
    }

    addNotification(notification) {
        const newNotification = {
            id: Date.now(),
            timestamp: new Date().toISOString(),
            read: false,
            ...notification
        };

        this.notifications.unshift(newNotification);
        this.saveNotifications();
        this.updateNotificationBadge();
        
        // Show toast notification
        this.showToastNotification(newNotification);
        
        // Update panel if open
        if (DOM.notificationsPanel?.classList.contains('active')) {
            this.renderNotifications();
        }
    }

    markAsRead(id) {
        const notification = this.notifications.find(n => n.id === id);
        if (notification) {
            notification.read = true;
            this.saveNotifications();
            this.updateNotificationBadge();
        }
    }

    markAllAsRead() {
        this.notifications.forEach(notification => {
            notification.read = true;
        });
        this.saveNotifications();
        this.updateNotificationBadge();
    }

    updateNotificationBadge() {
        if (!DOM.notificationBtn) return;

        const unreadCount = this.notifications.filter(n => !n.read).length;
        let badge = DOM.notificationBtn.querySelector('.badge');
        
        if (!badge) {
            badge = document.createElement('span');
            badge.className = 'badge';
            DOM.notificationBtn.appendChild(badge);
        }

        if (unreadCount > 0) {
            badge.textContent = unreadCount > 9 ? '9+' : unreadCount.toString();
            badge.style.display = 'block';
        } else {
            badge.style.display = 'none';
        }
    }

    showToastNotification(notification) {
        const toast = document.createElement('div');
        toast.className = 'toast-notification';
        toast.innerHTML = `
            <div class="toast-icon">
                <i class="${notification.icon}"></i>
            </div>
            <div class="toast-content">
                <h6>${notification.title}</h6>
                <p>${notification.message}</p>
            </div>
            <button class="toast-close">
                <i class="fas fa-times"></i>
            </button>
        `;

        document.body.appendChild(toast);

        // Show toast
        setTimeout(() => {
            toast.classList.add('show');
        }, 100);

        // Close button
        toast.querySelector('.toast-close').addEventListener('click', () => {
            toast.classList.remove('show');
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        });

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (toast.parentNode) {
                toast.classList.remove('show');
                setTimeout(() => {
                    if (toast.parentNode) {
                        toast.parentNode.removeChild(toast);
                    }
                }, 300);
            }
        }, 5000);
    }

    handleNotificationClick(notification) {
        switch (notification.type) {
            case 'match_start':
            case 'goal':
            case 'match_end':
                // Navigate to match details
                if (notification.matchId) {
                    window.location.href = `match-details.html?id=${notification.matchId}`;
                }
                break;
            case 'league_update':
                // Navigate to league
                if (notification.leagueId) {
                    window.location.href = `league-details.html?id=${notification.leagueId}`;
                }
                break;
            default:
                // Default behavior - close panel
                this.hideNotificationsPanel();
        }
    }
}

// ===== MATCH MANAGEMENT =====
class MatchManager {
    constructor() {
        this.matches = [];
        this.liveUpdateInterval = null;
        this.init();
    }

    async init() {
        await this.loadMatches();
        this.setupFilters();
        this.setupLiveUpdates();
    }

    async loadMatches(filters = {}) {
        try {
            // In production, this would fetch from API
            // const response = await fetch(`${CONFIG.API_BASE_URL}/matches`, {
            //     method: 'POST',
            //     headers: { 'Content-Type': 'application/json' },
            //     body: JSON.stringify(filters)
            // });
            // this.matches = await response.json();
            
            // For now, use sample data
            this.matches = this.getSampleMatches();
            this.renderMatches();
            this.updateMatchStats();
        } catch (error) {
            console.error('Failed to load matches:', error);
            this.matches = [];
        }
    }

    getSampleMatches() {
        return [
            {
                id: 1,
                league: 'الدوري الإنجليزي الممتاز',
                leagueId: 'premier-league',
                leagueLogo: 'images/leagues/premier-league.png',
                homeTeam: 'مانشستر سيتي',
                awayTeam: 'ليفربول',
                homeLogo: 'images/teams/man-city.png',
                awayLogo: 'images/teams/liverpool.png',
                homeScore: 2,
                awayScore: 1,
                status: 'finished',
                minute: '90',
                matchDate: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
                stadium: 'القلعة الإلكترونية',
                timezone: 'UTC+2',
                referee: 'مايكل أوليفر',
                attendance: 53400
            },
            {
                id: 2,
                league: 'الدوري الإسباني',
                leagueId: 'la-liga',
                leagueLogo: 'images/leagues/la-liga.png',
                homeTeam: 'ريال مدريد',
                awayTeam: 'برشلونة',
                homeLogo: 'images/teams/real-madrid.png',
                awayLogo: 'images/teams/barcelona.png',
                homeScore: 0,
                awayScore: 0,
                status: 'live',
                minute: '65',
                matchDate: new Date().toISOString(),
                stadium: 'سانتياغو برنابيو',
                timezone: 'UTC+2',
                referee: 'أنتونيو ماتيو لاهوز',
                attendance: 81000
            },
            {
                id: 3,
                league: 'الدوري المصري',
                leagueId: 'egyptian-premier',
                leagueLogo: 'images/leagues/egyptian-premier.png',
                homeTeam: 'الأهلي',
                awayTeam: 'الزمالك',
                homeLogo: 'images/teams/alahly.png',
                awayLogo: 'images/teams/zamalek.png',
                homeScore: 0,
                awayScore: 0,
                status: 'upcoming',
                minute: '',
                matchDate: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
                stadium: 'ستاد القاهرة',
                timezone: 'UTC+2',
                referee: 'محمود البنا',
                attendance: null
            }
        ];
    }

    renderMatches() {
        const container = document.getElementById('matches-container');
        if (!container) return;

        if (this.matches.length === 0) {
            container.innerHTML = `
                <div class="no-matches">
                    <i class="far fa-futbol"></i>
                    <h3>لا توجد مباريات</h3>
                    <p>لا توجد مباريات متاحة حالياً</p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.matches.map(match => this.createMatchCard(match)).join('');
        
        // Add event listeners to match cards
        this.setupMatchCardListeners();
    }

    createMatchCard(match) {
        const timeManager = new TimeManager();
        const matchTime = timeManager.convertToLocalTime(match.matchDate);
        const matchDate = formatDate(match.matchDate, {
            weekday: 'short',
            month: 'short',
            day: 'numeric'
        });

        return `
            <div class="match-card ${match.status}" data-match-id="${match.id}">
                <div class="match-header">
                    <div class="match-league">
                        <img src="${match.leagueLogo}" alt="${match.league}" class="league-logo">
                        <span class="league-name">${match.league}</span>
                    </div>
                    <div class="match-status">
                        <span class="status-badge ${match.status}-badge">
                            <i class="fas fa-circle"></i> ${this.getStatusText(match.status)}
                        </span>
                        ${match.status === 'live' ? `<span class="match-minute">${match.minute}'</span>` : ''}
                    </div>
                </div>
                
                <div class="match-body">
                    <div class="team home-team">
                        <img src="${match.homeLogo}" alt="${match.homeTeam}" class="team-logo">
                        <span class="team-name">${match.homeTeam}</span>
                    </div>
                    
                    <div class="match-score">
                        <span class="score">${match.homeScore}</span>
                        <span class="divider">-</span>
                        <span class="score">${match.awayScore}</span>
                    </div>
                    
                    <div class="team away-team">
                        <img src="${match.awayLogo}" alt="${match.awayTeam}" class="team-logo">
                        <span class="team-name">${match.awayTeam}</span>
                    </div>
                </div>
                
                <div class="match-footer">
                    <div class="match-info">
                        <span class="match-time">
                            <i class="far fa-clock"></i> ${matchTime}
                        </span>
                        <span class="match-stadium">
                            <i class="fas fa-stadium"></i> ${match.stadium}
                        </span>
                    </div>
                    <button class="match-details-btn" data-match-id="${match.id}">
                        <i class="fas fa-info-circle"></i> التفاصيل
                    </button>
                </div>
            </div>
        `;
    }

    getStatusText(status) {
        const statusMap = {
            'upcoming': 'قادمة',
            'live': 'مباشر',
            'halftime': 'شوط أول',
            'finished': 'منتهية',
            'postponed': 'مؤجلة',
            'cancelled': 'ملغاة'
        };
        return statusMap[status] || status;
    }

    setupMatchCardListeners() {
        document.querySelectorAll('.match-details-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const matchId = btn.dataset.matchId;
                this.viewMatchDetails(matchId);
            });
        });
    }

    viewMatchDetails(matchId) {
        window.location.href = `match-details.html?id=${matchId}`;
    }

    setupFilters() {
        const filterButtons = document.querySelectorAll('.filter-btn');
        filterButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                // Remove active class from all buttons
                filterButtons.forEach(b => b.classList.remove('active'));
                // Add active class to clicked button
                btn.classList.add('active');
                
                // Filter matches
                const filter = btn.dataset.filter;
                this.filterMatches(filter);
            });
        });
    }

    filterMatches(filter) {
        const matches = document.querySelectorAll('.match-card');
        matches.forEach(match => {
            switch(filter) {
                case 'today':
                    match.style.display = 'block';
                    break;
                case 'live':
                    match.style.display = match.classList.contains('live') ? 'block' : 'none';
                    break;
                case 'upcoming':
                    match.style.display = match.classList.contains('upcoming') ? 'block' : 'none';
                    break;
                case 'finished':
                    match.style.display = match.classList.contains('finished') ? 'block' : 'none';
                    break;
            }
        });
    }

    updateMatchStats() {
        const totalMatches = this.matches.length;
        const liveMatches = this.matches.filter(m => m.status === 'live').length;
        const upcomingMatches = this.matches.filter(m => m.status === 'upcoming').length;
        const finishedMatches = this.matches.filter(m => m.status === 'finished').length;

        // Update stats if elements exist
        const totalElement = document.getElementById('total-matches');
        const liveElement = document.getElementById('live-matches-count');
        const upcomingElement = document.getElementById('upcoming-matches');
        const finishedElement = document.getElementById('finished-matches');

        if (totalElement) totalElement.textContent = totalMatches;
        if (liveElement) liveElement.textContent = liveMatches;
        if (upcomingElement) upcomingElement.textContent = upcomingMatches;
        if (finishedElement) finishedElement.textContent = finishedMatches;
    }

    setupLiveUpdates() {
        // Only set up live updates on home page
        if (AppState.currentPage !== 'home') return;

        this.liveUpdateInterval = setInterval(async () => {
            await this.updateLiveMatches();
        }, CONFIG.UPDATE_INTERVAL);
    }

    async updateLiveMatches() {
        try {
            // Fetch live matches from API
            // const response = await fetch(`${CONFIG.API_BASE_URL}/matches/live`);
            // const liveMatches = await response.json();
            
            // For now, update sample data
            const liveMatches = this.matches.filter(m => m.status === 'live');
            
            // Update live matches container
            const liveContainer = document.getElementById('live-matches-container');
            if (liveContainer && liveMatches.length > 0) {
                liveContainer.innerHTML = liveMatches.map(match => `
                    <div class="live-match-item">
                        <div class="live-match-teams">
                            <span>${match.homeTeam}</span>
                            <span class="live-score">${match.homeScore} - ${match.awayScore}</span>
                            <span>${match.awayTeam}</span>
                        </div>
                        <div class="live-match-minute">
                            <i class="fas fa-clock"></i>
                            <span>${match.minute}'</span>
                        </div>
                    </div>
                `).join('');
            }
            
            // Update last update time
            AppState.lastUpdate = new Date();
            const lastUpdateElement = document.getElementById('last-update');
            if (lastUpdateElement) {
                lastUpdateElement.textContent = formatTime(AppState.lastUpdate);
            }
        } catch (error) {
            console.error('Failed to update live matches:', error);
        }
    }

    stopLiveUpdates() {
        if (this.liveUpdateInterval) {
            clearInterval(this.liveUpdateInterval);
            this.liveUpdateInterval = null;
        }
    }
}

// ===== UI HELPERS =====
function showNotification(message, type = 'info', duration = 5000) {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas fa-${getNotificationIcon(type)}"></i>
        <span>${message}</span>
        <button class="close-notification">
            <i class="fas fa-times"></i>
        </button>
    `;

    document.body.appendChild(notification);

    // Show notification
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);

    // Close button
    notification.querySelector('.close-notification').addEventListener('click', () => {
        notification.classList.remove('show');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    });

    // Auto remove
    setTimeout(() => {
        if (notification.parentNode) {
            notification.classList.remove('show');
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }
    }, duration);
}

function getNotificationIcon(type) {
    switch (type) {
        case 'success': return 'check-circle';
        case 'warning': return 'exclamation-triangle';
        case 'error': return 'times-circle';
        default: return 'info-circle';
    }
}

function hideLoadingScreen() {
    if (DOM.loadingScreen) {
        DOM.loadingScreen.style.opacity = '0';
        setTimeout(() => {
            DOM.loadingScreen.style.display = 'none';
        }, 500);
    }
}

function setupMobileMenu() {
    if (!DOM.mobileMenuToggle || !DOM.mobileMenu || !DOM.closeMenu) return;

    DOM.mobileMenuToggle.addEventListener('click', () => {
        DOM.mobileMenu.classList.add('active');
        document.body.style.overflow = 'hidden';
    });

    DOM.closeMenu.addEventListener('click', () => {
        DOM.mobileMenu.classList.remove('active');
        document.body.style.overflow = '';
    });

    // Close menu when clicking outside
    document.addEventListener('click', (e) => {
        if (DOM.mobileMenu.classList.contains('active') &&
            !DOM.mobileMenu.contains(e.target) &&
            !DOM.mobileMenuToggle.contains(e.target)) {
            DOM.mobileMenu.classList.remove('active');
            document.body.style.overflow = '';
        }
    });

    // Close menu when clicking on a link
    DOM.mobileMenu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            DOM.mobileMenu.classList.remove('active');
            document.body.style.overflow = '';
        });
    });
}

function setupResizeListener() {
    const handleResize = debounce(() => {
        AppState.isMobile = window.innerWidth <= 768;
        
        // Close mobile menu if switching to desktop
        if (!AppState.isMobile && DOM.mobileMenu?.classList.contains('active')) {
            DOM.mobileMenu.classList.remove('active');
            document.body.style.overflow = '';
        }
    }, 250);

    window.addEventListener('resize', handleResize);
}

function setupSessionTimeout() {
    let timeout;
    
    const resetTimeout = () => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
            showNotification('انتهت الجلسة بسبب عدم النشاط', 'warning');
            // Optionally redirect to login
            // window.location.href = 'admin/login.html';
        }, CONFIG.SESSION_TIMEOUT);
    };
    
    // Reset timeout on user activity
    ['click', 'mousemove', 'keypress'].forEach(event => {
        document.addEventListener(event, resetTimeout);
    });
    
    resetTimeout();
}

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', async () => {
    // Initialize managers
    const languageManager = new LanguageManager();
    const timeManager = new TimeManager();
    const notificationManager = new NotificationManager();
    const matchManager = new MatchManager();

    // Setup UI
    setupMobileMenu();
    setupResizeListener();
    setupSessionTimeout();

    // Hide loading screen after everything is loaded
    window.addEventListener('load', () => {
        setTimeout(hideLoadingScreen, 1000);
    });

    // Handle page-specific initialization
    switch (AppState.currentPage) {
        case 'home':
            // Home page specific setup
            break;
        case 'matches':
            // Matches page specific setup
            break;
        case 'standings':
            // Standings page specific setup
            break;
        case 'leagues':
            // Leagues page specific setup
            break;
        case 'teams':
            // Teams page specific setup
            break;
        case 'admin':
            // Admin page specific setup
            break;
    }

    // Add global event listeners
    document.addEventListener('keydown', (e) => {
        // Escape key closes modals
        if (e.key === 'Escape') {
            // Close mobile menu
            if (DOM.mobileMenu?.classList.contains('active')) {
                DOM.mobileMenu.classList.remove('active');
                document.body.style.overflow = '';
            }
            
            // Close notifications panel
            if (DOM.notificationsPanel?.classList.contains('active')) {
                DOM.notificationsPanel.classList.remove('active');
            }
        }
    });

    // Initialize service worker for PWA (optional)
    if ('serviceWorker' in navigator) {
        try {
            const registration = await navigator.serviceWorker.register('/sw.js');
            console.log('Service Worker registered:', registration);
        } catch (error) {
            console.log('Service Worker registration failed:', error);
        }
    }

    // Log initialization
    console.log('90+ كورة Application initialized');
    console.log('Current page:', AppState.currentPage);
    console.log('Language:', AppState.currentLanguage);
    console.log('Timezone:', AppState.userTimezone);
});

// ===== ERROR HANDLING =====
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
    showNotification('حدث خطأ غير متوقع', 'error');
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    showNotification('حدث خطأ في النظام', 'error');
});

// ===== EXPORTS (if using modules) =====
// export {
//     AppState,
//     LanguageManager,
//     TimeManager,
//     NotificationManager,
//     MatchManager,
//     showNotification,
//     formatDate,
//     formatTime
// };