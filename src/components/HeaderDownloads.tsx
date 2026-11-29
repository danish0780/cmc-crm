import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Download, Smartphone, Monitor, CheckCircle, AlertCircle, RefreshCw, ChevronDown, ExternalLink } from 'lucide-react';
import { getRuntimePlatform } from '../utils/platform';

interface ReleaseAsset {
  name: string;
  downloadUrl: string;
  sizeBytes?: number;
}

interface ReleaseInfo {
  version: string;
  releaseDate: string;
  tagName: string;
  releaseNotes?: string;
  assets: {
    android?: ReleaseAsset;
    windows?: ReleaseAsset;
    web?: { url: string };
  };
}

export const HeaderDownloads: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [releaseInfo, setReleaseInfo] = useState<ReleaseInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingPlatform, setDownloadingPlatform] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const currentPlatform = getRuntimePlatform();

  // Platform Visibility Rules:
  // 1. Web Browser: show Android APK + Windows EXE
  // 2. Windows Electron App: show Android APK only (NEVER Windows EXE)
  // 3. Android Capacitor App: NO download options (hide entirely)
  const isVisible = currentPlatform !== 'capacitor';
  const showAndroid = currentPlatform === 'web' || currentPlatform === 'electron';
  const showWindows = currentPlatform === 'web';

  useEffect(() => {
    if (isVisible) {
      fetchReleases();
    }
  }, [isVisible]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const fetchReleases = async () => {
    setLoading(true);
    setDownloadError(null);
    try {
      const res = await axios.get('/api/releases/latest');
      setReleaseInfo(res.data);
    } catch (err: any) {
      console.warn('Could not load latest release metadata:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (platform: 'android' | 'windows', downloadUrl?: string, filename?: string) => {
    if (!downloadUrl) {
      setDownloadError(`The ${platform === 'android' ? 'Android APK' : 'Windows installer'} is currently being built or unavailable.`);
      return;
    }

    setDownloadingPlatform(platform);
    setDownloadError(null);

    try {
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', filename || (platform === 'android' ? 'CMC-Mobile-Care-1.0.0.apk' : 'CMC-Complete-Mobile-Care-Setup-1.0.0.exe'));
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      setDownloadError(`Failed to trigger download: ${err.message}`);
    } finally {
      setTimeout(() => setDownloadingPlatform(null), 2500);
    }
  };

  // If running on Android Capacitor, return null (completely hidden)
  if (!isVisible) {
    return null;
  }

  const androidAsset = releaseInfo?.assets?.android;
  const windowsAsset = releaseInfo?.assets?.windows;

  const androidUrl = androidAsset?.downloadUrl || 'https://github.com/danish0780/cmc-crm/releases/download/v1.0.0/CMC-Mobile-Care-1.0.0.apk';
  const windowsUrl = windowsAsset?.downloadUrl || 'https://github.com/danish0780/cmc-crm/releases/download/v1.0.0/CMC-Complete-Mobile-Care-Setup-1.0.0.exe';

  const formatSize = (bytes?: number) => {
    if (!bytes) return null;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="relative select-none" ref={dropdownRef}>
      {/* Downloads Button in Header */}
      <button
        id="header-downloads-btn"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
          isOpen
            ? 'bg-cmc-red text-white border-cmc-red shadow-md shadow-cmc-red/20'
            : 'bg-cmc-card border-cmc-border text-cmc-text hover:border-cmc-red/50 hover:bg-cmc-card-hover'
        }`}
        title="Download CMC Native Applications"
      >
        <Download className="w-3.5 h-3.5 text-cmc-red" />
        <span className="hidden sm:inline">Downloads</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          id="header-downloads-menu"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-cmc-card border border-cmc-border shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {/* Menu Header */}
          <div className="p-3.5 border-b border-cmc-border flex items-center justify-between bg-cmc-card">
            <div>
              <div className="text-xs font-bold text-cmc-text flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5 text-cmc-red" />
                <span>CMC Applications</span>
              </div>
              <div className="text-[10px] text-cmc-muted mt-0.5">
                Version {releaseInfo?.version || '1.0.0'}
              </div>
            </div>

            <button
              onClick={fetchReleases}
              disabled={loading}
              className="p-1 rounded-lg hover:bg-cmc-card-hover text-cmc-muted hover:text-cmc-text transition-colors"
              title="Refresh releases"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {downloadError && (
            <div className="p-3 bg-rose-500/10 border-b border-rose-500/30 text-[11px] text-rose-600 dark:text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0 mt-0.5" />
              <span>{downloadError}</span>
            </div>
          )}

          {/* Download Options List */}
          <div className="p-2 space-y-2">
            {/* Android Option */}
            {showAndroid && (
              <div
                id="header-download-android-item"
                className="p-3 rounded-xl bg-cmc-card border border-cmc-border hover:border-emerald-500/80 transition-all flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 flex-shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-cmc-text truncate">Android APK</div>
                    <div className="text-[10px] text-cmc-muted truncate">
                      Shop Floor Mobile & Tablet App {formatSize(androidAsset?.sizeBytes) && `(${formatSize(androidAsset?.sizeBytes)})`}
                    </div>
                  </div>
                </div>

                <button
                  id="header-btn-download-android"
                  onClick={() => handleDownload('android', androidUrl, androidAsset?.name || 'CMC-Mobile-Care-1.0.0.apk')}
                  disabled={downloadingPlatform === 'android'}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white text-xs font-bold flex items-center gap-1.5 flex-shrink-0 disabled:opacity-50 transition-all"
                >
                  <Download className="w-3 h-3" />
                  <span>{downloadingPlatform === 'android' ? 'Starting...' : 'Download APK'}</span>
                </button>
              </div>
            )}

            {/* Windows Option (Web Browser only) */}
            {showWindows && (
              <div
                id="header-download-windows-item"
                className="p-3 rounded-xl bg-cmc-card border border-cmc-border hover:border-blue-500/80 transition-all flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 flex-shrink-0">
                    <Monitor className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-cmc-text truncate">Windows Desktop (EXE)</div>
                    <div className="text-[10px] text-cmc-muted truncate">
                      Countertop POS Station {formatSize(windowsAsset?.sizeBytes) && `(${formatSize(windowsAsset?.sizeBytes)})`}
                    </div>
                  </div>
                </div>

                <button
                  id="header-btn-download-windows"
                  onClick={() => handleDownload('windows', windowsUrl, windowsAsset?.name || 'CMC-Complete-Mobile-Care-Setup-1.0.0.exe')}
                  disabled={downloadingPlatform === 'windows'}
                  className="px-3 py-1.5 rounded-xl bg-blue-950/70 border border-blue-800/80 text-blue-300 hover:bg-blue-900/80 text-xs font-bold flex items-center gap-1.5 flex-shrink-0 disabled:opacity-50 transition-all"
                >
                  <Download className="w-3 h-3" />
                  <span>{downloadingPlatform === 'windows' ? 'Starting...' : 'Download EXE'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Footer note */}
          <div className="px-3.5 py-2.5 bg-cmc-dark/60 border-t border-cmc-border/60 text-[10px] text-cmc-muted flex items-center justify-between">
            <span>Official CMC Ratlam CRM Releases</span>
            <span className="text-emerald-400 font-medium">Verified Free Distribution</span>
          </div>
        </div>
      )}
    </div>
  );
};
