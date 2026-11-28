import { Router, Response } from 'express';
import axios from 'axios';
import { authenticateUser, requireEmployeeOrAdmin, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

const GITHUB_REPO = process.env.GITHUB_REPOSITORY || 'danish0780/cmc-crm';

export interface ReleaseAssetInfo {
  name: string;
  platform: 'web' | 'android' | 'windows';
  downloadUrl: string;
  sizeBytes: number;
  contentType: string;
}

export interface ReleaseMetadata {
  version: string;
  tagName: string;
  commitSha: string | null;
  releaseDate: string;
  releaseNotes: string;
  isLatest: boolean;
  assets: {
    web: {
      url: string;
      label: string;
      compatibility: string;
    };
    android: {
      name: string;
      downloadUrl: string;
      sizeBytes: number;
      version: string;
      compatibility: string;
    } | null;
    windows: {
      name: string;
      downloadUrl: string;
      sizeBytes: number;
      version: string;
      compatibility: string;
    } | null;
  };
}

// Fallback metadata based on verified current version
const DEFAULT_VERSION = 'v1.0.0';
const DEFAULT_FALLBACK: ReleaseMetadata = {
  version: '1.0.0',
  tagName: DEFAULT_VERSION,
  commitSha: null,
  releaseDate: '2026-11-28',
  releaseNotes: 'CMC Complete Mobile Care CRM initial production release (Unified Web, Android APK & Windows Desktop).',
  isLatest: true,
  assets: {
    web: {
      url: 'https://cmc-backend-qwjf.onrender.com/',
      label: 'Open Web Application',
      compatibility: 'Any modern desktop or mobile browser (Chrome, Edge, Safari, Firefox)'
    },
    android: {
      name: 'CMC-Mobile-Care-1.0.0.apk',
      downloadUrl: `https://github.com/${GITHUB_REPO}/releases/download/${DEFAULT_VERSION}/CMC-Mobile-Care-1.0.0.apk`,
      sizeBytes: 3995648,
      version: '1.0.0',
      compatibility: 'Android 8.0 (Oreo) and above (ARM64 & x86_64)'
    },
    windows: {
      name: 'CMC-Complete-Mobile-Care-Setup-1.0.0.exe',
      downloadUrl: `https://github.com/${GITHUB_REPO}/releases/download/${DEFAULT_VERSION}/CMC-Complete-Mobile-Care-Setup-1.0.0.exe`,
      sizeBytes: 78643200,
      version: '1.0.0',
      compatibility: 'Windows 10 / Windows 11 (64-bit)'
    }
  }
};

// GET /api/releases/latest - Authorized for both ADMIN and EMPLOYEE
router.get('/latest', authenticateUser, requireEmployeeOrAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  try {
    const headers: Record<string, string> = {
      'User-Agent': 'CMC-CRM-Backend'
    };
    if (process.env.GITHUB_TOKEN) {
      headers['Authorization'] = `token ${process.env.GITHUB_TOKEN}`;
    }

    const ghRes = await axios.get(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers,
      timeout: 5000
    });

    const release = ghRes.data;
    if (!release || !release.tag_name) {
      return res.json(DEFAULT_FALLBACK);
    }

    let apkAsset: any = null;
    let exeAsset: any = null;

    if (Array.isArray(release.assets)) {
      apkAsset = release.assets.find((a: any) => a.name.endsWith('.apk'));
      exeAsset = release.assets.find((a: any) => a.name.endsWith('.exe'));
    }

    const versionClean = release.tag_name.replace(/^v/, '');

    const responseData: ReleaseMetadata = {
      version: versionClean,
      tagName: release.tag_name,
      commitSha: release.target_commitish || null,
      releaseDate: release.published_at ? release.published_at.split('T')[0] : '2026-11-28',
      releaseNotes: release.body || DEFAULT_FALLBACK.releaseNotes,
      isLatest: true,
      assets: {
        web: {
          url: 'https://cmc-backend-qwjf.onrender.com/',
          label: 'Open Web Application',
          compatibility: 'Any modern desktop or mobile browser'
        },
        android: apkAsset ? {
          name: apkAsset.name,
          downloadUrl: apkAsset.browser_download_url,
          sizeBytes: apkAsset.size || 0,
          version: versionClean,
          compatibility: 'Android 8.0+ (ARM64, x86_64)'
        } : DEFAULT_FALLBACK.assets.android,
        windows: exeAsset ? {
          name: exeAsset.name,
          downloadUrl: exeAsset.browser_download_url,
          sizeBytes: exeAsset.size || 0,
          version: versionClean,
          compatibility: 'Windows 10 / Windows 11 (64-bit)'
        } : DEFAULT_FALLBACK.assets.windows
      }
    };

    return res.json(responseData);
  } catch (err: any) {
    // Return reliable cached fallback metadata if GitHub API is rate-limited or offline
    return res.json(DEFAULT_FALLBACK);
  }
});

export default router;
