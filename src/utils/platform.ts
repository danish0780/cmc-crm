/**
 * Centralized runtime platform detection utility for CMC CRM.
 * Detects whether the app is executing inside:
 * 1. Windows Electron Desktop Application ('electron')
 * 2. Android / iOS Capacitor Native Application ('capacitor')
 * 3. Standard Web Browser ('web')
 */

export type AppPlatform = 'web' | 'electron' | 'capacitor';

export function getRuntimePlatform(customEnv?: { windowObj?: any; userAgent?: string }): AppPlatform {
  const win = customEnv?.windowObj !== undefined ? customEnv.windowObj : (typeof window !== 'undefined' ? window : undefined);
  const ua = customEnv?.userAgent !== undefined ? customEnv.userAgent : (typeof navigator !== 'undefined' ? navigator.userAgent : '');

  // Check for Electron via exposed preload bridge or user agent
  if (
    win &&
    (win.electronAPI?.isElectron === true || ua.toLowerCase().includes(' electron/'))
  ) {
    return 'electron';
  }

  // Check for Capacitor native runtime
  if (
    win &&
    (win.Capacitor?.isNativePlatform?.() === true ||
      win.Capacitor?.getPlatform?.() === 'android' ||
      win.Capacitor?.getPlatform?.() === 'ios' ||
      ua.toLowerCase().includes('capacitor'))
  ) {
    return 'capacitor';
  }

  // Default runtime is standard web browser
  return 'web';
}

export function isElectron(): boolean {
  return getRuntimePlatform() === 'electron';
}

export function isCapacitor(): boolean {
  return getRuntimePlatform() === 'capacitor';
}

export function isWeb(): boolean {
  return getRuntimePlatform() === 'web';
}
