import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { sanitizeSafeUrl } from './security-client';

export function isNativeCapacitor(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Initializes native Android Status Bar (#191919 / light icons) and hides Splash Screen
 * cleanly after the first React frame hydrates.
 */
export async function initNativeCapacitorShell(): Promise<void> {
  if (!isNativeCapacitor()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#191919' });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    // StatusBar unavailable on non-Android/web platforms
  }
  try {
    await SplashScreen.hide({ fadeOutDuration: 250 });
  } catch {
    // Ignore if splash already hidden
  }
}

/**
 * Registers the Android hardware back button listener.
 * Callback returns `true` when it handled navigation or closed a drawer,
 * or `false` when at the root screen so the app can exit cleanly.
 */
export function registerAndroidBackHandler(
  onBack: (canGoBack: boolean) => boolean
): () => void {
  if (!isNativeCapacitor()) {
    return () => {};
  }

  let removeFn: (() => Promise<void>) | null = null;
  let disposed = false;

  void CapApp.addListener('backButton', ({ canGoBack }) => {
    const handled = onBack(canGoBack);
    if (!handled) {
      void CapApp.exitApp();
    }
  }).then((handle) => {
    if (disposed) {
      void handle.remove();
    } else {
      removeFn = () => handle.remove();
    }
  });

  return () => {
    disposed = true;
    if (removeFn) {
      void removeFn();
    }
  };
}

/**
 * Subtle native tactile feedback on cart, wishlist, and primary navigation interactions.
 */
export async function triggerHaptic(
  kind: 'light' | 'medium' | 'selection' = 'light'
): Promise<void> {
  if (!isNativeCapacitor()) return;
  try {
    if (kind === 'selection') {
      await Haptics.selectionChanged();
    } else if (kind === 'medium') {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } else {
      await Haptics.impact({ style: ImpactStyle.Light });
    }
  } catch {
    // Ignore haptic errors on devices without vibration motors
  }
}

/**
 * Opens authoritative Shopify Checkout or external concierge links inside
 * Android Chrome Custom Tabs / iOS SFSafariViewController when running inside Capacitor,
 * ensuring Apple Pay / Mada / 3DS payment redirects never break.
 */
export async function openCheckoutOrExternal(rawUrl: string): Promise<void> {
  const safeUrl = sanitizeSafeUrl(rawUrl);
  if (!safeUrl) return;

  if (isNativeCapacitor()) {
    await Browser.open({
      url: safeUrl,
      presentationStyle: 'popover',
      toolbarColor: '#191919',
    });
    return;
  }

  window.location.assign(safeUrl);
}
