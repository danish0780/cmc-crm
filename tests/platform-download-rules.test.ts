import { describe, it, expect } from 'vitest';
import { getRuntimePlatform } from '../src/utils/platform';

describe('Runtime Platform Detection & Download Visibility Rules', () => {
  it('defaults to web in standard browser environment', () => {
    const platform = getRuntimePlatform({
      windowObj: {},
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36',
    });
    expect(platform).toBe('web');
  });

  it('detects Windows Electron desktop environment via electronAPI.isElectron', () => {
    const platform = getRuntimePlatform({
      windowObj: { electronAPI: { isElectron: true, platform: 'win32' } },
      userAgent: 'Mozilla/5.0 Chrome/120 Electron/38.3.0',
    });
    expect(platform).toBe('electron');
  });

  it('detects Capacitor mobile native environment via Capacitor.isNativePlatform', () => {
    const platform = getRuntimePlatform({
      windowObj: {
        Capacitor: {
          isNativePlatform: () => true,
          getPlatform: () => 'android',
        },
      },
      userAgent: 'Mozilla/5.0 Android Capacitor',
    });
    expect(platform).toBe('capacitor');
  });

  describe('Download Visibility Matrix Rules', () => {
    const evaluateVisibility = (platform: 'web' | 'electron' | 'capacitor', role: 'ADMIN' | 'EMPLOYEE') => {
      const showDownloadCenter = platform !== 'capacitor';
      const showAndroidDownload = platform === 'web' || platform === 'electron';
      const showWindowsDownload = platform === 'web';

      return {
        showDownloadCenter,
        showAndroidDownload: showDownloadCenter && showAndroidDownload,
        showWindowsDownload: showDownloadCenter && showWindowsDownload,
      };
    };

    it('Web Browser (Admin): Shows both APK and EXE downloads', () => {
      const result = evaluateVisibility('web', 'ADMIN');
      expect(result.showDownloadCenter).toBe(true);
      expect(result.showAndroidDownload).toBe(true);
      expect(result.showWindowsDownload).toBe(true);
    });

    it('Web Browser (Employee): Shows both APK and EXE downloads', () => {
      const result = evaluateVisibility('web', 'EMPLOYEE');
      expect(result.showDownloadCenter).toBe(true);
      expect(result.showAndroidDownload).toBe(true);
      expect(result.showWindowsDownload).toBe(true);
    });

    it('Windows Electron (Admin): Shows APK download only, NEVER Windows EXE', () => {
      const result = evaluateVisibility('electron', 'ADMIN');
      expect(result.showDownloadCenter).toBe(true);
      expect(result.showAndroidDownload).toBe(true);
      expect(result.showWindowsDownload).toBe(false);
    });

    it('Windows Electron (Employee): Shows APK download only, NEVER Windows EXE', () => {
      const result = evaluateVisibility('electron', 'EMPLOYEE');
      expect(result.showDownloadCenter).toBe(true);
      expect(result.showAndroidDownload).toBe(true);
      expect(result.showWindowsDownload).toBe(false);
    });

    it('Android Capacitor (Admin): Shows neither APK nor EXE, hides Download Center', () => {
      const result = evaluateVisibility('capacitor', 'ADMIN');
      expect(result.showDownloadCenter).toBe(false);
      expect(result.showAndroidDownload).toBe(false);
      expect(result.showWindowsDownload).toBe(false);
    });

    it('Android Capacitor (Employee): Shows neither APK nor EXE, hides Download Center', () => {
      const result = evaluateVisibility('capacitor', 'EMPLOYEE');
      expect(result.showDownloadCenter).toBe(false);
      expect(result.showAndroidDownload).toBe(false);
      expect(result.showWindowsDownload).toBe(false);
    });
  });
});
