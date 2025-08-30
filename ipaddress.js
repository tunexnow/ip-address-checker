// © 2025 Abdulrasaq Babatunde (aka TuNeX)

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const ProxyChain = require('proxy-chain');

// Read proxies, ignoring blanks/comments
async function readProxies(file) {
  const out = [];
  const rl = readline.createInterface({
    input: fs.createReadStream(file),
    crlfDelay: Infinity,
  });
  for await (const raw of rl) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    out.push(line);
  }
  return out;
}

// Parse one line into { scheme, host, port, user, pass }
function parseProxyLine(line) {
  // Allow optional scheme prefix
  // Examples:
  //   1) 198.51.100.10:8000
  //   2) 203.0.113.25:3128:user:pass
  //   3) http://203.0.113.25:3128:user:pass
  //   4) socks5://203.0.113.25:1080
  let scheme = 'http';
  let rest = line;

  if (line.includes('://')) {
    const [sch, after] = line.split('://');
    scheme = sch.toLowerCase();
    rest = after;
  }

  const parts = rest.split(':');
  const [host, port, user, pass] = parts;
  return { scheme, host, port, user, pass };
}

async function launchWithProxy(p, index) {
  const { scheme, host, port, user, pass } = parseProxyLine(p);

  // Build a source proxy URL for proxy-chain
  // Note: proxy-chain works with HTTP(S) proxies best. SOCKS5 *with auth* via Chromium is limited.
  // If you're sure it's SOCKS5 without auth, Chromium can use it directly,
  // but many providers are HTTP(s), which we anonymize here.
  const isSocks = scheme.startsWith('socks');
  const sourceUrl = user && pass
    ? `${scheme}://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}:${port}`
    : `${scheme}://${host}:${port}`;

  let anonymizedUrl = null;
  let browser;

  try {
    console.log(`[${index}] Proxy: ${p}`);

    let launchProxyArg;

    if (!isSocks) {
      // HTTP(S) proxies → anonymize to avoid CONNECT auth race issues
      anonymizedUrl = await ProxyChain.anonymizeProxy(sourceUrl);
      launchProxyArg = anonymizedUrl; // looks like http://127.0.0.1:XXXXX
    } else {
      // SOCKS proxies → pass through directly (Chromium supports socks5, but auth support is limited)
      launchProxyArg = sourceUrl; // e.g., socks5://ip:port
    }

    browser = await puppeteer.launch({
      args: [
        `--proxy-server=${launchProxyArg}`,
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--window-size=375,812',
      ],
      headless: true,
    });

    const page = await browser.newPage();

    // Do NOT call page.authenticate when using proxy-chain for HTTP auth —
    // the creds are already baked into the proxy URL. For SOCKS without auth, nothing to do.
    // For origin-site HTTP auth, you'd call page.authenticate, but not needed here.

    await page.setViewport({ width: 375, height: 812, isMobile: true, hasTouch: true });

    const timeout = 700000;
    console.log(`[${index}] GET https://ipinfo.io/json`);
    await page.goto('https://ipinfo.io/json', { waitUntil: 'networkidle2', timeout });

    const ipInfo = await page.evaluate(() => {
      try {
        return JSON.parse(document.body.innerText);
      } catch {
        return null;
      }
    });
    if (!ipInfo || !ipInfo.ip) throw new Error('Invalid or missing JSON from ipinfo.io');

    const ipAddress = ipInfo.ip || 'N/A';
    const city = ipInfo.city || 'N/A';
    const country = ipInfo.country || 'N/A';
    console.log(`[${index}] OK: IP=${ipAddress} City=${city} Country=${country}`);

    const sanitizedCountry = String(country).replace(/\s+/g, '').toLowerCase();
    const resultFileName = `result${sanitizedCountry}.txt`;
    fs.appendFileSync(
      resultFileName,
      `Proxy: ${p}, IP: ${ipAddress}, Location: ${city}, ${country}\n`
    );
    console.log(`[${index}] Saved -> ${resultFileName}`);
  } catch (err) {
    // Improve diagnostics
    if (/TUNNEL|CONNECTION_FAILED/i.test(String(err))) {
      console.error(`[${index}] ❌ TUNNEL FAILED — likely wrong proxy type or auth method: ${p}`);
    } else if (/ECONNREFUSED|ETIMEDOUT|ENETUNREACH/i.test(String(err))) {
      console.error(`[${index}] ❌ DEAD/UNREACHABLE NODE: ${p}`);
    } else if (/407|proxy authentication/i.test(String(err))) {
      console.error(`[${index}] ❌ PROXY AUTH REJECTED — check user/pass or IP allowlist: ${p}`);
    } else {
      console.error(`[${index}] ❌ Error: ${err.message}`);
    }
  } finally {
    if (browser) await browser.close();
    if (anonymizedUrl) await ProxyChain.closeAnonymizedProxy(anonymizedUrl, true);
  }
}

(async () => {
  const proxies = await readProxies('proxies.txt');

  // Run sequentially if you want to be gentler on providers:
  // for (let i = 0; i < proxies.length; i++) await launchWithProxy(proxies[i], i + 1);

  // Or run concurrently (fast, but heavier on CPU/network)
  await Promise.all(proxies.map((p, i) => launchWithProxy(p, i + 1)));

  // Graceful exit on Ctrl+C
  process.on('SIGINT', () => process.exit());
})();
