const GA_MEASUREMENT_ID = String(
  import.meta.env.VITE_GA_MEASUREMENT_ID || ''
).trim();
const GA_ENABLE_IN_DEV =
  String(import.meta.env.VITE_GA_ENABLE_IN_DEV || '').toLowerCase() === 'true';

let isInitialized = false;
let lastTrackedPagePath = null;

function isValidGa4MeasurementId(id) {
  return /^G-[A-Z0-9]+$/i.test(id);
}

export function isAnalyticsEnabled() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  if (!isValidGa4MeasurementId(GA_MEASUREMENT_ID)) {
    return false;
  }
  return Boolean(import.meta.env.PROD || GA_ENABLE_IN_DEV);
}

export function getDeviceCategory() {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth || 1024;
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

function sanitizeRouteForAnalytics(pathname) {
  const path = String(pathname || '/').split('?')[0].split('#')[0] || '/';
  if (path.startsWith('/join/')) return '/join';
  if (path.startsWith('/tree/')) return '/tree';
  if (path.startsWith('/ar/')) return '/ar';
  return path;
}

function getPageTitleForPath(sanitizedPath) {
  const titles = {
    '/': 'Home',
    '/explore': 'Explore',
    '/about': 'About',
    '/help': 'About - Help',
    '/terms': 'About - Terms',
    '/privacy': 'About - Privacy',
    '/contact': 'About - Contact',
    '/login': 'Login',
    '/signup': 'Signup',
    '/forgot-password': 'Forgot Password',
    '/reset-password': 'Reset Password',
    '/my-trees': 'My Trees',
    '/select-tree': 'Select Tree',
    '/create': 'Create',
    '/join': 'Join Shared Tree',
    '/tree': 'Shared Tree',
    '/ar': 'AR Studio',
    '/profile': 'Profile',
    '/settings': 'Settings',
    '/notifications': 'Notifications',
    '/memories': 'Memories',
  };
  return titles[sanitizedPath] || 'Christmas Tree Creator';
}

export function initAnalytics() {
  if (isInitialized || !isAnalyticsEnabled()) {
    return false;
  }

  try {
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function gtag() {
        window.dataLayer.push(arguments);
      };
    }

    if (!document.querySelector('script[data-ga4-gtag="true"]')) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
        GA_MEASUREMENT_ID
      )}`;
      script.dataset.ga4Gtag = 'true';
      document.head.appendChild(script);
    }

    window.gtag('js', new Date());
    window.gtag('config', GA_MEASUREMENT_ID, {
      send_page_view: false,
      anonymize_ip: true,
    });

    isInitialized = true;
    return true;
  } catch {
    return false;
  }
}

export function trackPageView(pathname) {
  if (!isAnalyticsEnabled()) return;
  if (!isInitialized && !initAnalytics()) return;

  const sanitizedPath = sanitizeRouteForAnalytics(pathname);
  if (lastTrackedPagePath === sanitizedPath) return;
  lastTrackedPagePath = sanitizedPath;

  try {
    window.gtag('event', 'page_view', {
      page_path: sanitizedPath,
      page_title: getPageTitleForPath(sanitizedPath),
      device_category: getDeviceCategory(),
    });
  } catch {
    // Ignore analytics transport errors
  }
}

const ALLOWED_PARAM_KEYS = new Set([
  'tree_type',
  'decoration_type',
  'device_category',
  'action_status',
  'method',
  'visibility',
]);

export function trackEvent(eventName, params = {}) {
  if (!eventName || !isAnalyticsEnabled()) return;
  if (!isInitialized && !initAnalytics()) return;

  const safeParams = {
    device_category: getDeviceCategory(),
    action_status: 'success',
  };

  if (params && typeof params === 'object') {
    for (const [key, value] of Object.entries(params)) {
      if (!ALLOWED_PARAM_KEYS.has(key)) continue;
      if (
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
      ) {
        safeParams[key] = value;
      }
    }
  }

  try {
    window.gtag('event', eventName, safeParams);
  } catch {
    // Ignore analytics transport errors
  }
}
