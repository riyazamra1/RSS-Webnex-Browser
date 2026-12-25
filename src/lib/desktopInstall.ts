import { extractDomain } from './constants';

function sanitizeFileSlug(raw: string): string {
  return (
    raw
      .replace(/[^a-zA-Z0-9\s-_]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 48) || 'web-app'
  );
}

function triggerFileDownload(fileName: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}

function validateSafeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('kestrel://')) {
    return window.location.origin;
  }
  const parsed = new URL(
    trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`
  );
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS URLs can be installed.');
  }
  return parsed.toString();
}

export function downloadWindowsUrlShortcut(title: string, rawUrl: string): string {
  const url = validateSafeUrl(rawUrl);
  const fileName = `${sanitizeFileSlug(title || extractDomain(url))}.url`;
  const content = `[InternetShortcut]\r\nURL=${url}\r\nIconIndex=0\r\n`;
  triggerFileDownload(fileName, content, 'application/octet-stream');
  return fileName;
}

export function downloadLinuxDesktopShortcut(title: string, rawUrl: string): string {
  const url = validateSafeUrl(rawUrl);
  const safeTitle = (title || extractDomain(url)).replace(/[\r\n]+/g, ' ').slice(0, 64);
  const fileName = `${sanitizeFileSlug(safeTitle)}.desktop`;
  const content = `[Desktop Entry]\nVersion=1.0\nType=Link\nName=${safeTitle}\nComment=Shortcut created by RSS WEBNEX Browser\nURL=${url}\nIcon=web-browser\n`;
  triggerFileDownload(fileName, content, 'application/x-desktop;charset=utf-8');
  return fileName;
}

export function downloadLauncherHtml(title: string, rawUrl: string): string {
  const url = validateSafeUrl(rawUrl);
  const safeTitle = (title || extractDomain(url))
    .replace(/[<>&"]/g, '')
    .slice(0, 64);
  const fileName = `${sanitizeFileSlug(safeTitle)}.html`;
  const jsonUrl = JSON.stringify(url);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <meta http-equiv="refresh" content="0;url=${url.replace(/"/g, '&quot;')}" />
  <style>
    body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #0b0f14; color: #f8fafc; }
    a { color: #38bdf8; }
  </style>
</head>
<body>
  <p>Opening <a href=${jsonUrl}>${safeTitle}</a>…</p>
  <script>window.location.replace(${jsonUrl});</script>
</body>
</html>`;
  triggerFileDownload(fileName, html, 'text/html;charset=utf-8');
  return fileName;
}

export function downloadWebManifest(title: string, rawUrl: string): string {
  const url = validateSafeUrl(rawUrl);
  const cleanTitle = (title || extractDomain(url)).slice(0, 48);
  const shortName = cleanTitle.slice(0, 12);
  const fileName = `${sanitizeFileSlug(cleanTitle)}.webmanifest`;
  const manifest = {
    name: cleanTitle,
    short_name: shortName,
    start_url: url,
    display: 'standalone',
    background_color: '#0B0F14',
    theme_color: '#0B0F14',
    description: `Web app shortcut for ${extractDomain(url)} created by RSS WEBNEX Browser`,
  };
  triggerFileDownload(fileName, JSON.stringify(manifest, null, 2), 'application/manifest+json');
  return fileName;
}
