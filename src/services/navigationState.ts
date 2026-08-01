/**
 * Persistent Navigation, Deep Linking & State Management Service
 * Provides scroll restoration, view state memory, form draft auto-saving,
 * and deep linking URL sync across all application modules.
 */

const SCROLL_STORAGE_KEY = 'euss_nav_scroll_positions';
const VIEW_STATE_STORAGE_KEY = 'euss_nav_view_states';
const DRAFT_STORAGE_PREFIX = 'euss_form_draft_';

// Internal memory caches for high-speed synchronous reads
const scrollMemoryCache: Record<string, number> = {};
const viewStateMemoryCache: Record<string, Record<string, any>> = {};

// Restore initial state from sessionStorage
try {
  const savedScroll = sessionStorage.getItem(SCROLL_STORAGE_KEY);
  if (savedScroll) {
    Object.assign(scrollMemoryCache, JSON.parse(savedScroll));
  }
  const savedViewState = sessionStorage.getItem(VIEW_STATE_STORAGE_KEY);
  if (savedViewState) {
    Object.assign(viewStateMemoryCache, JSON.parse(savedViewState));
  }
} catch (e) {
  console.warn('Navigation state cache initialization warning:', e);
}

/**
 * Save scroll position for a specific view or view+substate key
 */
export function saveScrollPosition(key: string, scrollY: number): void {
  if (!key) return;
  scrollMemoryCache[key] = scrollY;
  try {
    sessionStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(scrollMemoryCache));
  } catch {}
}

/**
 * Get scroll position for a specific view key
 */
export function getScrollPosition(key: string): number {
  return scrollMemoryCache[key] || 0;
}

/**
 * Save view state (filters, active sub-tabs, search query, selected IDs)
 */
export function saveViewState(viewKey: string, statePartial: Record<string, any>): void {
  if (!viewKey) return;
  viewStateMemoryCache[viewKey] = {
    ...(viewStateMemoryCache[viewKey] || {}),
    ...statePartial,
  };
  try {
    sessionStorage.setItem(VIEW_STATE_STORAGE_KEY, JSON.stringify(viewStateMemoryCache));
  } catch {}
}

/**
 * Get view state for a specific view key
 */
export function getViewState<T extends Record<string, any> = Record<string, any>>(
  viewKey: string, 
  defaultState: T = {} as T
): Record<string, any> {
  const cached = viewStateMemoryCache[viewKey];
  if (!cached) return defaultState;
  return { ...defaultState, ...cached };
}

/**
 * Save form input draft to localStorage (preserves across refreshes & tab switches)
 */
export function saveFormDraft(formId: string, draftData: any): void {
  if (!formId) return;
  try {
    localStorage.setItem(`${DRAFT_STORAGE_PREFIX}${formId}`, JSON.stringify({
      data: draftData,
      updatedAt: Date.now(),
    }));
  } catch {}
}

/**
 * Retrieve form draft
 */
export function getFormDraft<T>(formId: string, defaultData?: T): T | null {
  if (!formId) return defaultData || null;
  try {
    const raw = localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${formId}`);
    if (!raw) return defaultData || null;
    const parsed = JSON.parse(raw);
    return parsed.data as T;
  } catch {
    return defaultData || null;
  }
}

/**
 * Clear form draft upon successful submission
 */
export function clearFormDraft(formId: string): void {
  if (!formId) return;
  try {
    localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${formId}`);
  } catch {}
}

/**
 * Parse current URL query parameters into a key-value object
 */
export function parseUrlParams(): Record<string, string> {
  const params: Record<string, string> = {};
  if (typeof window === 'undefined') return params;
  
  const searchParams = new URLSearchParams(window.location.search);
  searchParams.forEach((val, key) => {
    params[key] = val;
  });

  return params;
}

/**
 * Synchronize browser URL parameters without triggering full page reloads
 */
export function syncUrlParams(
  params: Record<string, string | number | boolean | null | undefined>,
  replace = false
): void {
  if (typeof window === 'undefined') return;

  const currentParams = new URLSearchParams(window.location.search);

  Object.entries(params).forEach(([key, val]) => {
    if (val === null || val === undefined || val === '') {
      currentParams.delete(key);
    } else {
      currentParams.set(key, String(val));
    }
  });

  const searchStr = currentParams.toString();
  const newUrl = `${window.location.pathname}${searchStr ? `?${searchStr}` : ''}`;

  try {
    if (replace) {
      window.history.replaceState(window.history.state, '', newUrl);
    } else {
      window.history.pushState(window.history.state, '', newUrl);
    }
  } catch (e) {
    console.warn('Url sync error:', e);
  }
}
