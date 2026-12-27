import { APP_VERSION, GITHUB_REPO } from '../constants/index.js';

const compareVersions = (latest, current) => {
  const a = String(latest).replace(/^v/i, '').split('.').map(Number);
  const b = String(current).replace(/^v/i, '').split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
};

export const checkForAppUpdate = async () => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const latestTag = String(data?.tag_name || '').trim();
    if (!latestTag || compareVersions(latestTag, APP_VERSION) <= 0) return null;

    const apkAsset = data.assets?.find((a) => String(a.name || '').endsWith('.apk'));
    return {
      version: latestTag,
      downloadUrl: apkAsset?.browser_download_url || data.html_url,
    };
  } catch {
    return null; // Offline or network error — ignore silently
  }
};
