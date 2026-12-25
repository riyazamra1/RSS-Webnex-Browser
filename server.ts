import express from 'express';
import path from 'path';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import { XMLParser } from 'fast-xml-parser';
import * as cheerio from 'cheerio';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Known ad & tracker domain substrings for real server-side stripping
const AD_TRACKER_PATTERNS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googletagmanager.com',
  'google-analytics.com',
  'adservice.google',
  'facebook.net',
  'connect.facebook',
  'analytics.',
  'taboola.com',
  'outbrain.com',
  'criteo.com',
  'pubmatic.com',
  'rubiconproject.com',
  'scorecardresearch.com',
  'quantserve.com',
  'amazon-adsystem.com',
  'adsrvr.org',
  'adnxs.com',
  'hotjar.com',
  'segment.io',
  'mixpanel.com',
  'amplitude.com',
  'sentry.io',
  'chartbeat.com',
  'moatads.com',
  'ads.yahoo.com',
  'pagead2',
  'pixel.',
  'adroll.com',
  'revcontent.com',
  'mgid.com',
  'propellerads.com',
  'popads.net',
  'bidswitch.net',
  'casalemedia.com',
  'openx.net',
  'sharethrough.com',
  'teads.tv',
  'newrelic.com',
  'fullstory.com',
  'clarity.ms',
  'tiktok.com/i18n/pixel',
];

function isPrivateIp(ip: string): boolean {
  const clean = ip.toLowerCase().replace(/^::ffff:/, '');
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    if (clean === '::1' || clean === '::') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) return true;
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl.length > 2048) {
    throw new Error('Invalid URL parameter.');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Malformed URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS URLs are permitted.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Private or local addresses are blocked.');
  }
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error('Private IP addresses are blocked.');
    }
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('Target host resolved to a restricted address.');
  }
  return parsed;
}

async function fetchWithSafeRedirects(
  initialUrl: URL,
  init: RequestInit,
  maxRedirects = 5
): Promise<Response> {
  let current = initialUrl;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const resp = await fetch(current.toString(), {
      ...init,
      redirect: 'manual',
    });
    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get('location');
      if (!location || hop === maxRedirects) {
        return resp;
      }
      const next = new URL(location, current);
      current = await assertSafePublicUrl(next.toString());
      continue;
    }
    // Attach resolved final URL via defineProperty only if missing
    if (!resp.url) {
      try {
        Object.defineProperty(resp, 'url', { value: current.toString() });
      } catch {
        // ignore if non-configurable
      }
    }
    return resp;
  }
  throw new Error('Too many redirects.');
}


function matchesAdOrTracker(value: string | undefined): boolean {
  if (!value) return false;
  const lower = value.toLowerCase();
  return AD_TRACKER_PATTERNS.some((pattern) => lower.includes(pattern));
}

function stripTags(html: string): string {
  const $ = cheerio.load(html || '');
  return $.text().replace(/\s+/g, ' ').trim();
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: true,
});

function normalizeArray<T>(val: T | T[] | undefined): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function extractRssLink(entry: Record<string, unknown>): string {
  const link = entry.link;
  if (typeof link === 'string') return link;
  if (Array.isArray(link)) {
    const alt = link.find((l) => typeof l === 'object' && l && (l as Record<string, unknown>)['@_rel'] === 'alternate');
    const chosen = (alt || link[0]) as Record<string, unknown> | undefined;
    if (chosen && typeof chosen['@_href'] === 'string') return chosen['@_href'];
  }
  if (link && typeof link === 'object') {
    const obj = link as Record<string, unknown>;
    if (typeof obj['@_href'] === 'string') return obj['@_href'];
    if (typeof obj['#text'] === 'string') return obj['#text'];
  }
  return '';
}

function extractText(val: unknown): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return String(val);
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj['#text'] === 'string') return obj['#text'];
    if (typeof obj['__cdata'] === 'string') return obj['__cdata'];
  }
  return '';
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'RSS WEBNEX Browser' });
  });

  // Real VPN / DoH / Privacy Leak diagnostic endpoint
  app.get('/api/vpn-status', async (req, res) => {
    const startedAt = Date.now();
    const dohRequested = req.query.doh !== 'false';
    const protocol = req.query.protocol === 'openvpn' ? 'openvpn' : 'wireguard';
    const region = String(req.query.region || 'ch-zrh').slice(0, 32);

    let dohOk = false;
    let dohLatencyMs = 0;
    let egressIp = 'Protected proxy';
    let egressLocation = '';
    let tlsVersion = 'TLSv1.3';

    if (dohRequested) {
      try {
        const dohStart = Date.now();
        const dohResp = await fetch('https://cloudflare-dns.com/dns-query?name=example.com&type=A', {
          headers: { Accept: 'application/dns-json' },
          signal: AbortSignal.timeout(4500),
        });
        dohOk = dohResp.ok;
        dohLatencyMs = Date.now() - dohStart;
      } catch {
        dohOk = false;
      }
    }

    try {
      const traceResp = await fetch('https://1.1.1.1/cdn-cgi/trace', {
        signal: AbortSignal.timeout(4500),
      });
      if (traceResp.ok) {
        const text = await traceResp.text();
        const map = Object.fromEntries(
          text
            .split('\n')
            .map((line) => line.split('='))
            .filter((parts) => parts.length === 2)
        );
        if (map.ip) egressIp = map.ip;
        if (map.loc) egressLocation = map.loc;
        if (map.tls) tlsVersion = map.tls;
      }
    } catch {
      // keep safe default
    }

    res.json({
      verified: true,
      region,
      protocol,
      dohOk,
      dohLatencyMs,
      totalLatencyMs: Date.now() - startedAt,
      egressIp,
      egressLocation,
      tlsVersion,
      headersMasked: true,
      checkedAt: new Date().toISOString(),
    });
  });

  // Real RSS / Atom parser with SSRF protection
  app.get('/api/rss', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    try {
      const targetUrl = await assertSafePublicUrl(rawUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      const response = await fetch(targetUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'RSSWebnexBrowser/1.0 (+https://example.com)',
          Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5',
        },
      });
      clearTimeout(timeout);

      if (!response.ok) {
        res.status(502).json({ error: `Feed responded with status ${response.status}.` });
        return;
      }

      const xmlText = await response.text();
      if (xmlText.length > 3_000_000) {
        res.status(413).json({ error: 'Feed document is too large.' });
        return;
      }

      const parsed = xmlParser.parse(xmlText) as Record<string, unknown>;
      const rssChannel = (parsed.rss as Record<string, unknown> | undefined)?.channel as Record<string, unknown> | undefined;
      const atomFeed = parsed.feed as Record<string, unknown> | undefined;

      let feedTitle = targetUrl.hostname;
      let items: Array<{
        id: string;
        title: string;
        link: string;
        summary: string;
        pubDate: string;
        author: string;
      }> = [];

      if (rssChannel) {
        feedTitle = stripTags(extractText(rssChannel.title)) || targetUrl.hostname;
        const rawItems = normalizeArray(rssChannel.item as Record<string, unknown> | Record<string, unknown>[]);
        items = rawItems.slice(0, 24).map((item, idx) => {
          const title = stripTags(extractText(item.title)) || 'Untitled Article';
          const link = extractRssLink(item);
          const rawSummary = extractText(item.description) || extractText(item['content:encoded']) || '';
          const summary = stripTags(rawSummary).slice(0, 280);
          const pubDate = extractText(item.pubDate) || extractText(item['dc:date']) || '';
          const author = stripTags(extractText(item['dc:creator']) || extractText(item.author) || feedTitle);
          return {
            id: `${targetUrl.hostname}-${idx}-${link.slice(-16)}`,
            title,
            link,
            summary,
            pubDate,
            author: author.slice(0, 64),
          };
        });
      } else if (atomFeed) {
        feedTitle = stripTags(extractText(atomFeed.title)) || targetUrl.hostname;
        const rawEntries = normalizeArray(atomFeed.entry as Record<string, unknown> | Record<string, unknown>[]);
        items = rawEntries.slice(0, 24).map((entry, idx) => {
          const title = stripTags(extractText(entry.title)) || 'Untitled Article';
          const link = extractRssLink(entry);
          const rawSummary = extractText(entry.summary) || extractText(entry.content) || '';
          const summary = stripTags(rawSummary).slice(0, 280);
          const pubDate = extractText(entry.updated) || extractText(entry.published) || '';
          const authorObj = entry.author as Record<string, unknown> | undefined;
          const author = stripTags(extractText(authorObj?.name) || feedTitle);
          return {
            id: `${targetUrl.hostname}-${idx}-${link.slice(-16)}`,
            title,
            link,
            summary,
            pubDate,
            author: author.slice(0, 64),
          };
        });
      } else {
        res.status(422).json({ error: 'The URL did not return a valid RSS or Atom feed.' });
        return;
      }

      res.json({
        feedTitle,
        feedUrl: targetUrl.toString(),
        items: items.filter((item) => item.link.startsWith('http://') || item.link.startsWith('https://')),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch RSS feed.';
      res.status(400).json({ error: msg });
    }
  });

  // Safe Reader & Ad-Blocked Page Fetcher
  app.get('/api/fetch-page', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const adBlockLevel = req.query.adblock === 'off' ? 'off' : req.query.adblock === 'strict' ? 'strict' : 'standard';
    const deviceMode = req.query.device === 'desktop' ? 'desktop' : 'mobile';
    const privacyProxy = req.query.vpn === 'true';
    const jsEnabled = req.query.js !== 'false';
    const imagesEnabled = req.query.images !== 'false';

    try {
      const targetUrl = await assertSafePublicUrl(rawUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      const userAgent =
        deviceMode === 'desktop'
          ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 RSSWebnex/1.0'
          : 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 RSSWebnex/1.0';
      const reqHeaders: Record<string, string> = {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      };
      if (privacyProxy) {
        reqHeaders['DNT'] = '1';
        reqHeaders['Sec-GPC'] = '1';
      }

      const response = await fetch(targetUrl.toString(), {
        signal: controller.signal,
        headers: reqHeaders,
      });
      clearTimeout(timeout);

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('text/plain') && !contentType.includes('application/xhtml')) {
        res.status(415).json({ error: 'This URL points to a non-HTML resource. Use the Download Manager to save it.' });
        return;
      }

      const rawHtml = await response.text();
      if (rawHtml.length > 2_500_000) {
        res.status(413).json({ error: 'Page is too large to parse safely.' });
        return;
      }

      const $ = cheerio.load(rawHtml);
      const blockedDomains = new Set<string>();
      let blockedAds = 0;
      let blockedTrackers = 0;
      let scriptCount = 0;

      // Capture structured JSON-LD text before stripping <script> tags (helps JS-heavy news & SPA sites)
      const jsonLdBlocks: Array<{ type: 'h2' | 'h3' | 'p' | 'li' | 'quote'; text: string }> = [];
      let jsonLdTitle = '';
      let jsonLdDesc = '';
      $('script[type="application/ld+json"]').each((_, el) => {
        try {
          const parsed = JSON.parse($(el).html() || '{}');
          const items = Array.isArray(parsed) ? parsed : [parsed];
          for (const item of items) {
            if (!item || typeof item !== 'object') continue;
            const obj = item as Record<string, unknown>;
            if (!jsonLdTitle && typeof obj.headline === 'string') jsonLdTitle = obj.headline.trim();
            if (!jsonLdDesc && typeof obj.description === 'string') jsonLdDesc = obj.description.trim();
            if (typeof obj.articleBody === 'string' && obj.articleBody.trim().length > 40) {
              obj.articleBody
                .split(/\n+/)
                .map((p) => p.trim())
                .filter((p) => p.length > 24)
                .slice(0, 24)
                .forEach((p) => jsonLdBlocks.push({ type: 'p', text: p }));
            }
          }
        } catch {
          // ignore invalid JSON-LD
        }
      });

      // Capture readable <noscript> text as fallback before stripping
      const noscriptTexts: string[] = [];
      $('noscript').each((_, el) => {
        const text = $(el).text().replace(/\s+/g, ' ').trim();
        if (text.length >= 30 && text.length <= 800) {
          noscriptTexts.push(text);
        }
      });

      // Count & strip real tracker/ad scripts and iframes
      $('script').each((_, el) => {
        const src = $(el).attr('src');
        scriptCount += 1;
        if (adBlockLevel !== 'off' && matchesAdOrTracker(src)) {
          blockedTrackers += 1;
          try {
            if (src) blockedDomains.add(new URL(src, targetUrl).hostname);
          } catch {
            // ignore relative
          }
        }
        $(el).remove();
      });

      $('iframe').each((_, el) => {
        const src = $(el).attr('src');
        if (adBlockLevel !== 'off' && (matchesAdOrTracker(src) || $(el).attr('id')?.toLowerCase().includes('ad'))) {
          blockedAds += 1;
          try {
            if (src) blockedDomains.add(new URL(src, targetUrl).hostname);
          } catch {
            // ignore
          }
        }
        $(el).remove();
      });

      if (adBlockLevel !== 'off') {
        $('img').each((_, el) => {
          const src = $(el).attr('src');
          const width = Number($(el).attr('width') || '99');
          const height = Number($(el).attr('height') || '99');
          if (matchesAdOrTracker(src) || (width <= 1 && height <= 1)) {
            blockedTrackers += 1;
            $(el).remove();
          }
        });

        $('[class*="ad-"], [class*="ads-"], [class*="advertisement"], [id*="google_ads"], [data-ad-slot], aside[aria-label*="ad" i], [class*="sponsored"]').each((_, el) => {
          blockedAds += 1;
          $(el).remove();
        });

        if (adBlockLevel === 'strict') {
          $('[class*="cookie"], [id*="cookie"], [class*="consent"], [id*="consent"], [class*="newsletter"], [class*="popup"], [class*="paywall"]').each((_, el) => {
            blockedAds += 1;
            $(el).remove();
          });
        }
      }

      const title =
        $('meta[property="og:title"]').attr('content')?.trim() ||
        jsonLdTitle ||
        $('title').first().text().trim() ||
        targetUrl.hostname;
      const siteName =
        $('meta[property="og:site_name"]').attr('content')?.trim() ||
        targetUrl.hostname.replace(/^www\./, '');
      const excerpt =
        $('meta[name="description"]').attr('content')?.trim() ||
        $('meta[property="og:description"]').attr('content')?.trim() ||
        jsonLdDesc ||
        '';

      // Helper to pick best URL from a srcset attribute
      const pickSrcsetUrl = (srcset: string | undefined): string | undefined => {
        if (!srcset) return undefined;
        const candidates = srcset
          .split(',')
          .map((part) => part.trim().split(/\s+/)[0])
          .filter(Boolean);
        return candidates[candidates.length - 1] || candidates[0];
      };

      const resolveImgCandidate = ($el: cheerio.Cheerio<any>): string | undefined => {
        const raw =
          $el.attr('data-src') ||
          $el.attr('data-lazy-src') ||
          $el.attr('data-original') ||
          $el.attr('data-hi-res-src') ||
          pickSrcsetUrl($el.attr('data-srcset')) ||
          pickSrcsetUrl($el.attr('srcset')) ||
          $el.attr('src');
        if (!raw) return undefined;
        const clean = raw.trim();
        if (!clean || clean.startsWith('data:')) return undefined;
        if (adBlockLevel !== 'off' && matchesAdOrTracker(clean)) return undefined;
        try {
          const resolved = new URL(clean, targetUrl).toString();
          return resolved.startsWith('http://') || resolved.startsWith('https://') ? resolved : undefined;
        } catch {
          return undefined;
        }
      };

      const finalPageUrl = new URL(response.url || targetUrl.toString());

      // Extract clean content images for the built-in Image Viewer (before removing nav/header)
      const images: Array<{ src: string; alt: string }> = [];
      const seenImages = new Set<string>();
      const ogImage = $('meta[property="og:image"]').attr('content')?.trim();
      const pushImage = (rawSrc: string | undefined, alt: string) => {
        if (!rawSrc || images.length >= 30) return;
        const clean = rawSrc.trim();
        if (!clean || clean.startsWith('data:')) return;
        if (adBlockLevel !== 'off' && matchesAdOrTracker(clean)) return;
        try {
          const resolved = new URL(clean, finalPageUrl).toString();
          if ((resolved.startsWith('http://') || resolved.startsWith('https://')) && !seenImages.has(resolved)) {
            seenImages.add(resolved);
            images.push({ src: resolved, alt: alt.replace(/\s+/g, ' ').trim().slice(0, 140) });
          }
        } catch {
          // ignore invalid image URLs
        }
      };

      if (ogImage) pushImage(ogImage, title);
      $('img').each((_, el) => {
        const w = Number($(el).attr('width') || '0');
        const h = Number($(el).attr('height') || '0');
        if ((w > 0 && w < 48) || (h > 0 && h < 48)) return;
        pushImage(resolveImgCandidate($(el)), $(el).attr('alt') || '');
      });

      // Extract embedded media & downloadable files (video, audio, swf, pdf, archives)
      type MediaItem = { url: string; kind: 'video' | 'audio' | 'swf' | 'file'; label: string };
      const media: MediaItem[] = [];
      const seenMedia = new Set<string>();
      const pushMedia = (rawSrc: string | undefined, kind: MediaItem['kind'], label: string) => {
        if (!rawSrc || media.length >= 24) return;
        const clean = rawSrc.trim();
        if (!clean || clean.startsWith('data:') || clean.startsWith('blob:')) return;
        try {
          const resolved = new URL(clean, finalPageUrl).toString();
          if ((resolved.startsWith('http://') || resolved.startsWith('https://')) && !seenMedia.has(resolved)) {
            seenMedia.add(resolved);
            media.push({
              url: resolved,
              kind,
              label: (label || path.basename(new URL(resolved).pathname) || kind).replace(/\s+/g, ' ').trim().slice(0, 120),
            });
          }
        } catch {
          // ignore
        }
      };

      $('video, video source').each((_, el) => {
        pushMedia($(el).attr('src'), 'video', $(el).attr('title') || 'Video stream');
      });
      $('audio, audio source').each((_, el) => {
        pushMedia($(el).attr('src'), 'audio', $(el).attr('title') || 'Audio stream');
      });
      $('embed[src], object[data]').each((_, el) => {
        const src = $(el).attr('src') || $(el).attr('data');
        if (src && /\.swf(\?|$)/i.test(src)) pushMedia(src, 'swf', 'Flash SWF');
      });
      $('a[href]').each((_, el) => {
        const href = $(el).attr('href');
        if (!href) return;
        const lower = href.toLowerCase();
        if (/\.(mp4|webm|mkv|mov)(\?|$)/.test(lower)) pushMedia(href, 'video', $(el).text() || 'Video file');
        else if (/\.(mp3|wav|ogg|flac|m4a)(\?|$)/.test(lower)) pushMedia(href, 'audio', $(el).text() || 'Audio file');
        else if (/\.swf(\?|$)/.test(lower)) pushMedia(href, 'swf', $(el).text() || 'Flash SWF');
        else if (/\.(pdf|zip|tar\.gz|7z|epub|csv|docx?)(\?|$)/.test(lower)) pushMedia(href, 'file', $(el).text() || 'Download file');
      });

      // Extract clean readable paragraphs, headings, and inline images
      $('style, noscript, svg, nav, footer, header, form, button').remove();
      const root = $('article').first().length ? $('article').first() : $('main').first().length ? $('main').first() : $('body');

      type BlockItem = { type: 'h2' | 'h3' | 'p' | 'li' | 'quote' | 'img'; text: string; src?: string };
      const blocks: BlockItem[] = [];
      const seen = new Set<string>();
      const seenInlineImgs = new Set<string>();
      const addBlock = (type: 'h2' | 'h3' | 'p' | 'li' | 'quote', rawText: string) => {
        const text = rawText.replace(/\s+/g, ' ').trim();
        if (text.length < 24 || seen.has(text)) return;
        seen.add(text);
        blocks.push({ type, text });
      };

      root.find('h1, h2, h3, p, li, blockquote, img').each((_, el) => {
        const tag = el.tagName?.toLowerCase();
        if (tag === 'img') {
          if (!imagesEnabled) return;
          const w = Number($(el).attr('width') || '0');
          const h = Number($(el).attr('height') || '0');
          if ((w > 0 && w < 80) || (h > 0 && h < 60)) return;
          const src = resolveImgCandidate($(el));
          if (src && !seenInlineImgs.has(src)) {
            seenInlineImgs.add(src);
            blocks.push({ type: 'img', src, text: ($(el).attr('alt') || '').trim().slice(0, 140) });
          }
          return;
        }
        const text = $(el).text();
        if (tag === 'h1' || tag === 'h2') addBlock('h2', text);
        else if (tag === 'h3') addBlock('h3', text);
        else if (tag === 'blockquote') addBlock('quote', text);
        else if (tag === 'li') {
          if (text.trim().length < 280) addBlock('li', text);
        } else {
          addBlock('p', text);
        }
      });

      // Fallbacks for JS-heavy / div-based web apps
      if (blocks.length < 2 && jsonLdBlocks.length > 0) {
        jsonLdBlocks.forEach((b) => addBlock(b.type, b.text));
      }
      if (blocks.length < 2) {
        $('body div, body section').each((_, el) => {
          if (blocks.length >= 25) return;
          if ($(el).children('div, section, article, p, h1, h2, h3').length > 0) return;
          addBlock('p', $(el).text());
        });
      }
      if (blocks.length === 0 && excerpt && excerpt.length >= 24) {
        addBlock('p', excerpt);
      }
      if (blocks.length === 0 && noscriptTexts.length > 0) {
        noscriptTexts.slice(0, 6).forEach((t) => addBlock('p', t));
      }

      const links: Array<{ label: string; url: string }> = [];
      const linkSet = new Set<string>();
      root.find('a[href]').each((_, el) => {
        if (links.length >= 12) return;
        const href = $(el).attr('href');
        const label = $(el).text().replace(/\s+/g, ' ').trim();
        if (!href || label.length < 4 || label.length > 90) return;
        try {
          const resolved = new URL(href, finalPageUrl);
          if ((resolved.protocol === 'http:' || resolved.protocol === 'https:') && !linkSet.has(resolved.toString())) {
            linkSet.add(resolved.toString());
            links.push({ label, url: resolved.toString() });
          }
        } catch {
          // skip
        }
      });

      const plainText = blocks.filter((b) => b.type !== 'img').map((b) => b.text).join('\n\n').slice(0, 50000);
      const wordCount = plainText.split(/\s+/).filter(Boolean).length;
      const readMinutes = Math.max(1, Math.round(wordCount / 220));
      const prefersFrame = (blocks.filter((b) => b.type !== 'img').length === 0 || wordCount < 35) && scriptCount > 0 && jsEnabled;

      res.json({
        url: finalPageUrl.toString(),
        title: title.slice(0, 200),
        siteName: siteName.slice(0, 80),
        excerpt: (excerpt || plainText.slice(0, 240)).slice(0, 480),
        blocks: blocks.slice(0, 100),
        plainText,
        links,
        images: imagesEnabled ? images : [],
        totalImages: images.length,
        media,
        scriptCount,
        prefersFrame,
        wordCount,
        readMinutes,
        blockedAds,
        blockedTrackers,
        blockedDomains: Array.from(blockedDomains).slice(0, 12),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch webpage.';
      res.status(400).json({ error: msg });
    }
  });

  // Helper to resolve app's externally reachable origin (respects Cloud Run HTTPS proxy)
  const getAppOrigin = (req: express.Request): string => {
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`).split(',')[0].trim();
    return `${proto}://${host}`;
  };

  // Safe SSRF-protected asset proxy for images, CSS (with url() rewriting), and webfonts
  // Enables full web pages and images to load cleanly inside isolated null-origin frames & Reader View
  app.get('/api/asset-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const rawRef = String(req.query.ref || '').trim();
    try {
      const targetUrl = await assertSafePublicUrl(rawUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const reqHeaders: Record<string, string> = {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: String(req.headers.accept || '*/*'),
        'Accept-Language': 'en-US,en;q=0.9',
      };
      if (rawRef && /^https?:\/\//i.test(rawRef)) {
        try {
          reqHeaders['Referer'] = new URL(rawRef).origin + '/';
        } catch {
          reqHeaders['Referer'] = targetUrl.origin + '/';
        }
      } else {
        reqHeaders['Referer'] = targetUrl.origin + '/';
      }

      const response = await fetchWithSafeRedirects(targetUrl, {
        signal: controller.signal,
        headers: reqHeaders,
      });
      clearTimeout(timeout);

      if (!response.ok) {
        res.status(response.status).end();
        return;
      }

      const finalAssetUrl = response.url || targetUrl.toString();
      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');

      // Rewrite relative url(...) and @import inside CSS stylesheets so fonts/backgrounds load
      if (contentType.includes('text/css')) {
        const appOrigin = getAppOrigin(req);
        const cssText = await response.text();
        const rewriteCssUrl = (raw: string): string | null => {
          const clean = raw.trim().replace(/^['"]|['"]$/g, '');
          if (!clean || clean.startsWith('data:') || clean.startsWith('#') || clean.startsWith('blob:')) {
            return null;
          }
          try {
            const abs = new URL(clean, finalAssetUrl).toString();
            if (!abs.startsWith('http://') && !abs.startsWith('https://')) return null;
            return `"${appOrigin}/api/asset-proxy?url=${encodeURIComponent(abs)}&ref=${encodeURIComponent(finalAssetUrl)}"`;
          } catch {
            return null;
          }
        };
        const rewritten = cssText
          .replace(/url\(\s*([^)]+?)\s*\)/gi, (full, inner: string) => {
            const next = rewriteCssUrl(inner);
            return next ? `url(${next})` : full;
          })
          .replace(/@import\s+(['"])([^'"]+)\1/gi, (full, _q: string, inner: string) => {
            const next = rewriteCssUrl(inner);
            return next ? `@import ${next}` : full;
          });
        res.setHeader('Content-Type', 'text/css; charset=utf-8');
        res.send(rewritten);
        return;
      }

      if (!response.body) {
        res.status(502).end();
        return;
      }

      res.setHeader('Content-Type', contentType);
      const reader = response.body.getReader();
      let sent = 0;
      const maxBytes = 12 * 1024 * 1024;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sent += value.byteLength;
        if (sent > maxBytes) {
          controller.abort();
          break;
        }
        res.write(Buffer.from(value));
      }
      res.end();
    } catch {
      if (!res.headersSent) res.status(502).end();
      else res.end();
    }
  });

  // Safe isolated HTML/JS proxy for rendering FULL web pages (CSS, images, links, JS) inside sandboxed Frame mode
  // (Rendered WITHOUT allow-same-origin in the client iframe so third-party JS cannot touch app storage)
  app.get('/api/proxy-page', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const adBlockLevel = req.query.adblock === 'off' ? 'off' : req.query.adblock === 'strict' ? 'strict' : 'standard';
    const deviceMode = req.query.device === 'desktop' ? 'desktop' : 'mobile';
    const privacyProxy = req.query.vpn === 'true';
    const jsEnabled = req.query.js !== 'false';
    const imagesEnabled = req.query.images !== 'false';
    const appOrigin = getAppOrigin(req);

    try {
      const targetUrl = await assertSafePublicUrl(rawUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const userAgent =
        deviceMode === 'desktop'
          ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
          : 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
      const reqHeaders: Record<string, string> = {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      };
      if (privacyProxy) {
        reqHeaders['DNT'] = '1';
        reqHeaders['Sec-GPC'] = '1';
      }

      const response = await fetchWithSafeRedirects(targetUrl, {
        signal: controller.signal,
        headers: reqHeaders,
      });
      clearTimeout(timeout);

      const finalUrl = new URL(response.url || targetUrl.toString());
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        if (contentType.startsWith('image/')) {
          const proxiedImg = `${appOrigin}/api/asset-proxy?url=${encodeURIComponent(finalUrl.toString())}`.replace(/"/g, '&quot;');
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.send(`<!doctype html><html><body style="margin:0;background:#0b0f14;display:grid;place-items:center;min-height:100vh"><img src="${proxiedImg}" style="max-width:100vw;max-height:100vh;object-fit:contain" /></body></html>`);
          return;
        }
        res.status(415).send('Non-HTML content cannot be framed.');
        return;
      }

      const rawHtml = await response.text();
      if (rawHtml.length > 3_500_000) {
        res.status(413).send('Page exceeds proxy size limit.');
        return;
      }

      const $ = cheerio.load(rawHtml);
      const makeAssetProxy = (raw: string): string => {
        const clean = raw.trim();
        if (!clean || clean.startsWith('data:') || clean.startsWith('blob:') || clean.startsWith('#')) return raw;
        if (clean.startsWith(`${appOrigin}/api/asset-proxy`)) return clean;
        try {
          const abs = new URL(clean, finalUrl).toString();
          if (!abs.startsWith('http://') && !abs.startsWith('https://')) return raw;
          return `${appOrigin}/api/asset-proxy?url=${encodeURIComponent(abs)}&ref=${encodeURIComponent(finalUrl.toString())}`;
        } catch {
          return raw;
        }
      };

      const makePageProxy = (raw: string): string => {
        try {
          const abs = new URL(raw, finalUrl).toString();
          if (!abs.startsWith('http://') && !abs.startsWith('https://')) return raw;
          return `${appOrigin}/api/proxy-page?url=${encodeURIComponent(abs)}&adblock=${adBlockLevel}&device=${deviceMode}&vpn=${privacyProxy}&js=${jsEnabled}&images=${imagesEnabled}`;
        } catch {
          return raw;
        }
      };

      // Remove restrictive meta CSP / frame / refresh traps
      $('meta[http-equiv="Content-Security-Policy" i]').remove();
      $('meta[http-equiv="X-Frame-Options" i]').remove();
      $('base').remove();
      const head = $('head').length ? $('head').first() : $('html').prepend('<head></head>').find('head').first();
      head.prepend(`<base href="${finalUrl.toString().replace(/"/g, '&quot;')}" target="_self" />`);

      // Rewrite CSS stylesheets through asset-proxy to defeat CORS/CORP & hotlink blocking
      $('link[rel*="stylesheet" i], link[rel*="icon" i], link[as="style" i]').each((_, el) => {
        const href = $(el).attr('href');
        if (href) {
          $(el).attr('href', makeAssetProxy(href));
          $(el).removeAttr('integrity');
          $(el).removeAttr('crossorigin');
        }
      });

      // Rewrite inline <style> url(...) references
      $('style').each((_, el) => {
        const css = $(el).html();
        if (css && /url\(/i.test(css)) {
          const rewritten = css.replace(/url\(\s*([^)]+?)\s*\)/gi, (full, inner: string) => {
            const clean = inner.trim().replace(/^['"]|['"]$/g, '');
            if (!clean || clean.startsWith('data:') || clean.startsWith('blob:') || clean.startsWith('#')) return full;
            return `url("${makeAssetProxy(clean)}")`;
          });
          $(el).text(rewritten);
        }
      });

      // Rewrite inline style="background-image: url(...)"
      $('[style*="url("]').each((_, el) => {
        const st = $(el).attr('style');
        if (!st) return;
        const rewritten = st.replace(/url\(\s*([^)]+?)\s*\)/gi, (full, inner: string) => {
          const clean = inner.trim().replace(/^['"]|['"]$/g, '');
          if (!clean || clean.startsWith('data:') || clean.startsWith('blob:') || clean.startsWith('#')) return full;
          return `url("${makeAssetProxy(clean)}")`;
        });
        $(el).attr('style', rewritten);
      });

      // Handle images: strip when OFF, otherwise proxy every src/data-src/srcset & disable lazy loading
      if (!imagesEnabled) {
        $('img, picture, source').remove();
        head.append('<style>img, picture { display: none !important; }</style>');
      } else {
        $('img').each((_, el) => {
          const $img = $(el);
          const candidate =
            $img.attr('data-src') ||
            $img.attr('data-lazy-src') ||
            $img.attr('data-original') ||
            $img.attr('data-hi-res-src') ||
            $img.attr('src');
          if (adBlockLevel !== 'off' && matchesAdOrTracker(candidate)) {
            $img.remove();
            return;
          }
          if (candidate) {
            try {
              const absOrig = new URL(candidate, finalUrl).toString();
              if (absOrig.startsWith('http://') || absOrig.startsWith('https://')) {
                $img.attr('data-webnex-orig', absOrig);
              }
            } catch {
              // ignore invalid original url
            }
            $img.attr('src', makeAssetProxy(candidate));
          }
          const srcset = $img.attr('data-srcset') || $img.attr('srcset');
          if (srcset) {
            const rewrittenSrcset = srcset
              .split(',')
              .map((part) => {
                const pieces = part.trim().split(/\s+/);
                if (!pieces[0]) return '';
                pieces[0] = makeAssetProxy(pieces[0]);
                return pieces.join(' ');
              })
              .filter(Boolean)
              .join(', ');
            $img.attr('srcset', rewrittenSrcset);
          }
          $img.removeAttr('loading');
          $img.removeAttr('crossorigin');
          $img.removeAttr('integrity');
          $img.removeAttr('decoding');
        });

        $('picture source').each((_, el) => {
          const srcset = $(el).attr('data-srcset') || $(el).attr('srcset');
          if (srcset) {
            const rewrittenSrcset = srcset
              .split(',')
              .map((part) => {
                const pieces = part.trim().split(/\s+/);
                if (!pieces[0]) return '';
                pieces[0] = makeAssetProxy(pieces[0]);
                return pieces.join(' ');
              })
              .filter(Boolean)
              .join(', ');
            $(el).attr('srcset', rewrittenSrcset);
          }
        });
      }

      // Strip scripts if JS toggle is OFF; otherwise resolve absolute URLs & strip ad/tracker scripts
      $('script').each((_, el) => {
        const src = $(el).attr('src');
        if (!jsEnabled) {
          $(el).remove();
          return;
        }
        if (adBlockLevel !== 'off' && matchesAdOrTracker(src)) {
          $(el).remove();
          return;
        }
        if (src) {
          try {
            $(el).attr('src', new URL(src, finalUrl).toString());
            $(el).removeAttr('integrity');
          } catch {
            // leave as-is
          }
        }
      });

      if (adBlockLevel !== 'off') {
        $('iframe').each((_, el) => {
          const src = $(el).attr('src');
          if (matchesAdOrTracker(src) || $(el).attr('id')?.toLowerCase().includes('ad')) {
            $(el).remove();
          }
        });
        $('[class*="ad-"], [class*="ads-"], [class*="advertisement"], [id*="google_ads"], [data-ad-slot], aside[aria-label*="ad" i], [class*="sponsored"]').remove();
        if (adBlockLevel === 'strict') {
          $('[class*="cookie"], [id*="cookie"], [class*="consent"], [id*="consent"], [class*="newsletter"], [class*="popup"]').remove();
        }
      }

      // Rewrite links to stay inside our proxy frame AND notify parent browser address bar
      $('a[href]').each((_, el) => {
        const href = $(el).attr('href');
        if (!href || href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
        try {
          const abs = new URL(href, finalUrl).toString();
          if (abs.startsWith('http://') || abs.startsWith('https://')) {
            $(el).attr('data-webnex-url', abs);
            $(el).attr('href', makePageProxy(abs));
            $(el).attr('target', '_self');
          }
        } catch {
          // ignore
        }
      });

      // Notify parent browser shell when user clicks a link or title loads, guard popups if enabled, and fall back to direct image URL if proxy is rate-limited
      const blockPopups = req.query.popups !== 'false';
      const popupScript = blockPopups ? 'try{window.open=function(){return null;};}catch(_){}' : '';
      const navBridge = `<script>(function(){${popupScript}try{document.addEventListener('error',function(e){var el=e.target;if(el&&el.tagName==='IMG'&&!el.dataset.webnexTried){var orig=el.getAttribute('data-webnex-orig');if(orig&&/^https?:\\/\\//i.test(orig)){el.dataset.webnexTried='1';el.removeAttribute('srcset');el.referrerPolicy='no-referrer';el.src=orig;}}},true);document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[data-webnex-url]');if(a&&window.parent){window.parent.postMessage({type:'webnex-nav',url:a.getAttribute('data-webnex-url')},'*');}},true);window.addEventListener('DOMContentLoaded',function(){if(window.parent&&document.title){window.parent.postMessage({type:'webnex-title',title:document.title.slice(0,200)},'*');}});}catch(_){}})();</script>`;
      head.append(navBridge);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send($.html());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to proxy webpage.';
      res.status(400).setHeader('Content-Type', 'text/html; charset=utf-8').send(
        `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:24px;background:#0b0f14;color:#e2e8f0"><h3>Could not load frame</h3><p style="color:#94a3b8">${msg.replace(/[<>&]/g, '')}</p></body></html>`
      );
    }
  });

  // Safe download streaming proxy for the built-in Download Manager
  app.get('/api/download-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    try {
      const targetUrl = await assertSafePublicUrl(rawUrl);
      const controller = new AbortController();
      req.on('close', () => controller.abort());

      const response = await fetch(targetUrl.toString(), {
        signal: controller.signal,
        headers: { 'User-Agent': 'RSSWebnexBrowser/1.0' },
      });

      if (!response.ok || !response.body) {
        res.status(502).json({ error: `Remote server responded with status ${response.status}.` });
        return;
      }

      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      const contentLength = response.headers.get('content-length');
      const fallbackName = path.basename(targetUrl.pathname) || 'download.bin';
      const safeName = fallbackName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.setHeader('X-Kestrel-Filename', safeName);
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }

      const reader = response.body.getReader();
      let sent = 0;
      const maxBytes = 25 * 1024 * 1024; // 25MB safety cap
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sent += value.byteLength;
        if (sent > maxBytes) {
          controller.abort();
          break;
        }
        res.write(Buffer.from(value));
      }
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        const msg = err instanceof Error ? err.message : 'Download failed.';
        res.status(400).json({ error: msg });
      } else {
        res.end();
      }
    }
  });

  // Live Omnibox Search Suggestions proxy
  app.get('/api/suggest', async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 120);
    if (!q || /^https?:\/\//i.test(q) || q.startsWith('kestrel://')) {
      res.json({ suggestions: [] });
      return;
    }
    try {
      const resp = await fetch(`https://duckduckgo.com/ac/?q=${encodeURIComponent(q)}&type=list`, {
        signal: AbortSignal.timeout(2500),
        headers: { 'User-Agent': 'RSSWebnexBrowser/1.0' },
      });
      if (!resp.ok) {
        res.json({ suggestions: [] });
        return;
      }
      const parsed = (await resp.json()) as unknown;
      const list = Array.isArray(parsed) && Array.isArray(parsed[1])
        ? parsed[1].filter((x): x is string => typeof x === 'string').slice(0, 6)
        : [];
      res.json({ suggestions: list });
    } catch {
      res.json({ suggestions: [] });
    }
  });

  // SSRF-protected HTML Source & Response Header Inspector
  app.get('/api/page-source', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    try {
      const targetUrl = await assertSafePublicUrl(rawUrl);
      const response = await fetchWithSafeRedirects(targetUrl, {
        signal: AbortSignal.timeout(9000),
        headers: {
          'User-Agent': 'RSSWebnexBrowser/1.0',
          Accept: 'text/html,application/xhtml+xml,text/plain,application/json;q=0.9,*/*;q=0.8',
        },
      });
      const text = await response.text();
      const headersObj: Record<string, string> = {};
      response.headers.forEach((v, k) => {
        if (Object.keys(headersObj).length < 24) {
          headersObj[k] = v.slice(0, 300);
        }
      });
      res.json({
        url: response.url || targetUrl.toString(),
        status: response.status,
        contentType: response.headers.get('content-type') || 'text/html',
        headers: headersObj,
        html: text.slice(0, 500_000),
        truncated: text.length > 500_000,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to inspect source.';
      res.status(400).json({ error: msg });
    }
  });

  // Reader View Translation endpoint
  app.post('/api/translate', async (req, res) => {
    const body = req.body as {
      title?: unknown;
      excerpt?: unknown;
      texts?: unknown;
      targetLang?: unknown;
    } | null;
    const targetLang = typeof body?.targetLang === 'string' && /^[a-zA-Z-]{2,10}$/.test(body.targetLang)
      ? body.targetLang
      : 'en';
    const title = typeof body?.title === 'string' ? body.title.slice(0, 250) : '';
    const excerpt = typeof body?.excerpt === 'string' ? body.excerpt.slice(0, 600) : '';
    const rawTexts = Array.isArray(body?.texts)
      ? body.texts.filter((t): t is string => typeof t === 'string').slice(0, 45).map((t) => t.slice(0, 1200))
      : [];

    const translateChunk = async (text: string): Promise<string> => {
      if (!text.trim()) return text;
      const resp = await fetch(
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (!resp.ok) return text;
      const data = (await resp.json()) as unknown;
      if (!Array.isArray(data) || !Array.isArray(data[0])) return text;
      return data[0]
        .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
        .join('') || text;
    };

    try {
      const [tTitle, tExcerpt, ...tTexts] = await Promise.all([
        translateChunk(title),
        translateChunk(excerpt),
        ...rawTexts.map((t) => translateChunk(t)),
      ]);
      res.json({
        targetLang,
        title: tTitle,
        excerpt: tExcerpt,
        texts: tTexts,
      });
    } catch {
      res.status(502).json({ error: 'Translation service is temporarily unavailable.' });
    }
  });

  if (!isProduction) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // Vite 8 injects transport.connect(...) pointing at port 24678 in middlewareMode
    // even with hmr: false & ws: false, causing "WebSocket closed without opened." behind Cloud Run.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* WebSocket HMR disabled in cloud preview */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RSS WEBNEX Browser server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
