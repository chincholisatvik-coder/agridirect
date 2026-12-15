import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Keyboard } from '@capacitor/keyboard';
import { Network, ConnectionStatus } from '@capacitor/network';
import { Browser } from '@capacitor/browser';

export interface MobileBridgeState {
  isNative: boolean;
  platform: 'ios' | 'android' | 'web';
  isOnline: boolean;
  connectionType: string;
}

// Global modal stack for Android hardware back button resolution
type BackButtonHandler = () => boolean | void; // returns true if handled
const backButtonHandlers: { id: string; handler: BackButtonHandler }[] = [];

/**
 * Register a back-button handler (e.g., when a modal opens).
 * Handlers are executed in LIFO (Last-In-First-Out) order.
 */
export function registerBackButtonHandler(id: string, handler: BackButtonHandler): () => void {
  // Remove existing with same id if any
  const existingIdx = backButtonHandlers.findIndex((h) => h.id === id);
  if (existingIdx !== -1) {
    backButtonHandlers.splice(existingIdx, 1);
  }

  backButtonHandlers.push({ id, handler });

  return () => {
    const idx = backButtonHandlers.findIndex((h) => h.id === id);
    if (idx !== -1) {
      backButtonHandlers.splice(idx, 1);
    }
  };
}

/**
 * Checks if running inside an iOS or Android Capacitor native shell
 */
export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Open external URLs safely inside in-app browser or native system browser
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;
  try {
    if (isNativePlatform()) {
      await Browser.open({
        url,
        windowName: '_system',
        toolbarColor: '#0c0a09',
        presentationStyle: 'popover',
      });
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  } catch (err) {
    console.warn('Failed to open URL via Browser plugin, falling back to window.open', err);
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

/**
 * Initialize all Capacitor mobile plugins: Status Bar, Splash Screen, Keyboard, Network, and App
 */
export async function initMobileBridge(options?: {
  onNetworkChange?: (status: ConnectionStatus) => void;
  onDeepLink?: (url: string) => void;
}): Promise<() => void> {
  const isNative = isNativePlatform();

  // 1. Status Bar Setup
  if (isNative) {
    try {
      await StatusBar.setStyle({ style: Style.Dark });
      if (Capacitor.getPlatform() === 'android') {
        await StatusBar.setBackgroundColor({ color: '#0c0a09' });
        await StatusBar.setOverlaysWebView({ overlay: false });
      }
    } catch (e) {
      console.warn('StatusBar initialization notice:', e);
    }
  }

  // 2. Splash Screen auto-dismiss
  if (isNative) {
    try {
      await SplashScreen.hide();
    } catch (e) {
      console.warn('SplashScreen hide notice:', e);
    }
  }

  // 3. Virtual Keyboard Handling
  if (isNative) {
    try {
      await Keyboard.setAccessoryBarVisible({ isVisible: true });
      await Keyboard.addListener('keyboardWillShow', () => {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl && typeof activeEl.scrollIntoView === 'function') {
          setTimeout(() => {
            activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 150);
        }
      });
    } catch (e) {
      console.warn('Keyboard plugin notice:', e);
    }
  }

  // 4. Hardware Back Button Listener (Android)
  let appListenerHandle: { remove: () => void } | null = null;
  if (isNative) {
    try {
      appListenerHandle = await App.addListener('backButton', ({ canGoBack }) => {
        // First priority: Close topmost open modal or drawer
        if (backButtonHandlers.length > 0) {
          const top = backButtonHandlers[backButtonHandlers.length - 1];
          const handled = top.handler();
          if (handled !== false) {
            return;
          }
        }

        // Second priority: If navigating through history or admin subroute
        const currentPath = window.location.pathname.toLowerCase() + window.location.hash.toLowerCase();
        if (currentPath.includes('/admin') && currentPath !== '/') {
          window.location.hash = '';
          return;
        }

        if (canGoBack) {
          window.history.back();
        } else {
          // At root screen with nothing in history -> safely exit app
          App.exitApp();
        }
      });

      // App Deep Link listener
      await App.addListener('appUrlOpen', (event) => {
        if (options?.onDeepLink && event.url) {
          options.onDeepLink(event.url);
        }
      });
    } catch (e) {
      console.warn('App backButton notice:', e);
    }
  }

  // 5. Network status monitor
  let networkListenerHandle: { remove: () => void } | null = null;
  try {
    networkListenerHandle = await Network.addListener('networkStatusChange', (status) => {
      if (options?.onNetworkChange) {
        options.onNetworkChange(status);
      }
    });
  } catch (e) {
    console.warn('Network listener notice:', e);
  }

  return () => {
    if (appListenerHandle) appListenerHandle.remove();
    if (networkListenerHandle) networkListenerHandle.remove();
  };
}

/**
 * Get current network connectivity
 */
export async function checkCurrentNetwork(): Promise<ConnectionStatus> {
  try {
    return await Network.getStatus();
  } catch {
    return {
      connected: typeof navigator !== 'undefined' ? navigator.onLine : true,
      connectionType: 'unknown',
    };
  }
}
