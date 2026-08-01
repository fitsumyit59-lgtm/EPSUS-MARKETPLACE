import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { 
  saveViewState as saveStateToStorage, 
  getViewState as getStateFromStorage,
  saveScrollPosition,
  getScrollPosition,
  parseUrlParams,
  syncUrlParams
} from '../services/navigationState';

export interface ViewState {
  view: string;
  category?: string;
  searchQuery?: string;
  tab?: string;
  selectedItemId?: string | null;
  productId?: string | null;
  userId?: string | null;
  threadId?: string | null;
  filters?: Record<string, any>;
  modal?: string | null;
  modalData?: any;
}

interface NavigationContextType {
  activeView: string;
  currentParams: Record<string, any>;
  navigationHistory: ViewState[];
  activeModals: Record<string, boolean>;
  modalData: Record<string, any>;
  navigate: (view: string, data?: Record<string, any>, options?: { replace?: boolean }) => void;
  goBack: () => void;
  openModal: (modalName: string, data?: any) => void;
  closeModal: (modalName: string) => void;
  closeAllModals: () => void;
  saveViewSubState: (viewKey: string, key: string, value: any) => void;
  getViewSubState: <T>(viewKey: string, key: string, defaultValue: T) => T;
  getSavedScroll: (viewKey: string) => number;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export const NavigationStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Parse initial state from URL parameters
  const initialUrlParams = parseUrlParams();
  const initialPath = typeof window !== 'undefined' ? window.location.pathname.substring(1) : '';
  const validViews = [
    'home', 'search', 'explore', 'community', 'services', 
    'sell', 'chats', 'profile', 'orders', 'admin', 
    'notifications', 'settings', 'workspace', 'announcements', 'detail'
  ];

  const defaultView = initialUrlParams.view && validViews.includes(initialUrlParams.view)
    ? initialUrlParams.view
    : validViews.includes(initialPath) ? initialPath : 'home';

  const [activeView, setActiveView] = useState<string>(defaultView);
  const [currentParams, setCurrentParams] = useState<Record<string, any>>(() => {
    return {
      category: initialUrlParams.category || initialUrlParams.cat || 'All',
      searchQuery: initialUrlParams.search || initialUrlParams.q || '',
      tab: initialUrlParams.tab || 'all',
      productId: initialUrlParams.productId || initialUrlParams.id || null,
      userId: initialUrlParams.userId || null,
      threadId: initialUrlParams.threadId || null,
      ...initialUrlParams
    };
  });

  const [navigationHistory, setNavigationHistory] = useState<ViewState[]>([{
    view: defaultView,
    ...currentParams
  }]);

  const [activeModals, setActiveModals] = useState<Record<string, boolean>>(() => {
    const modals: Record<string, boolean> = {};
    if (initialUrlParams.modal) {
      modals[initialUrlParams.modal] = true;
    }
    return modals;
  });

  const [modalData, setModalData] = useState<Record<string, any>>({});

  // Sync state with URL search parameters
  const syncWithUrl = useCallback((view: string, params: Record<string, any>, replace = false) => {
    const cleanParams: Record<string, string | number | boolean | null | undefined> = {
      view: view === 'home' ? null : view,
      category: params.category && params.category !== 'All' ? params.category : null,
      search: params.searchQuery || params.search || null,
      tab: params.tab && params.tab !== 'all' ? params.tab : null,
      productId: params.productId || null,
      userId: params.userId || null,
      threadId: params.threadId || null,
      modal: params.modal || null
    };

    syncUrlParams(cleanParams, replace);
  }, []);

  // Update view & params
  const navigate = useCallback((view: string, data: Record<string, any> = {}, options: { replace?: boolean } = {}) => {
    setActiveView((prevView) => {
      // Save scroll position of previous view before navigating
      saveScrollPosition(prevView, window.scrollY || 0);

      const newParams = {
        category: data.category !== undefined ? data.category : (data.keepParams ? currentParams.category : 'All'),
        searchQuery: data.searchQuery !== undefined ? data.searchQuery : (data.keepParams ? currentParams.searchQuery : ''),
        tab: data.tab || 'all',
        productId: data.product?.id || data.productId || null,
        userId: data.userId || null,
        threadId: data.threadId || null,
        ...data
      };

      setCurrentParams(newParams);

      const nextState: ViewState = { view, ...newParams };

      setNavigationHistory((prevHistory) => {
        if (options.replace) {
          const updated = [...prevHistory];
          updated[updated.length - 1] = nextState;
          return updated;
        }
        return [...prevHistory, nextState];
      });

      // Update Browser History State
      if (options.replace) {
        window.history.replaceState(nextState, '', window.location.href);
      } else {
        window.history.pushState(nextState, '', window.location.href);
      }

      syncWithUrl(view, newParams, options.replace);

      // Save view state
      saveStateToStorage(view, newParams);

      // Reset scroll or let scroll restoration handle it
      if (data.scrollToTop !== false) {
        window.scrollTo(0, 0);
      }

      return view;
    });
  }, [currentParams, syncWithUrl]);

  // Open modal with history support
  const openModal = useCallback((modalName: string, data?: any) => {
    setActiveModals((prev) => ({ ...prev, [modalName]: true }));
    if (data) {
      setModalData((prev) => ({ ...prev, [modalName]: data }));
    }
    const state = { ...window.history.state, modal: modalName };
    window.history.pushState(state, '');
    syncWithUrl(activeView, { ...currentParams, modal: modalName });
  }, [activeView, currentParams, syncWithUrl]);

  // Close modal with history cleanup
  const closeModal = useCallback((modalName: string) => {
    setActiveModals((prev) => ({ ...prev, [modalName]: false }));
    if (window.history.state?.modal === modalName) {
      const state = { ...window.history.state };
      delete state.modal;
      window.history.replaceState(state, '');
    }
    syncWithUrl(activeView, { ...currentParams, modal: null }, true);
  }, [activeView, currentParams, syncWithUrl]);

  const closeAllModals = useCallback(() => {
    setActiveModals({});
    syncWithUrl(activeView, { ...currentParams, modal: null }, true);
  }, [activeView, currentParams, syncWithUrl]);

  // Handle back button (unwinds open modals first, then pops view stack)
  const goBack = useCallback(() => {
    const openModalKeys = Object.keys(activeModals).filter((k) => activeModals[k]);
    if (openModalKeys.length > 0) {
      closeModal(openModalKeys[openModalKeys.length - 1]);
      return;
    }

    if (navigationHistory.length > 1) {
      const newHistory = [...navigationHistory];
      newHistory.pop();
      const prevState = newHistory[newHistory.length - 1];
      setNavigationHistory(newHistory);
      setActiveView(prevState.view);
      setCurrentParams(prevState);
      syncWithUrl(prevState.view, prevState, true);
    } else {
      window.history.back();
    }
  }, [activeModals, closeModal, navigationHistory, syncWithUrl]);

  // Listen for popstate (browser back/forward, Android hardware back)
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      const state = e.state;
      if (state && state.view) {
        setActiveView(state.view);
        setCurrentParams(state);
      } else {
        const urlParams = parseUrlParams();
        const view = urlParams.view || 'home';
        setActiveView(view);
        setCurrentParams(urlParams);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const saveViewSubState = useCallback((viewKey: string, key: string, value: any) => {
    saveStateToStorage(viewKey, { [key]: value });
  }, []);

  const getViewSubState = useCallback(<T,>(viewKey: string, key: string, defaultValue: T): T => {
    const state = getStateFromStorage(viewKey, { [key]: defaultValue });
    return state[key] !== undefined ? state[key] : defaultValue;
  }, []);

  const getSavedScroll = useCallback((viewKey: string): number => {
    return getScrollPosition(viewKey);
  }, []);

  return (
    <NavigationContext.Provider
      value={{
        activeView,
        currentParams,
        navigationHistory,
        activeModals,
        modalData,
        navigate,
        goBack,
        openModal,
        closeModal,
        closeAllModals,
        saveViewSubState,
        getViewSubState,
        getSavedScroll,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
};

export const useNavigationState = () => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigationState must be used within a NavigationStateProvider');
  }
  return context;
};
