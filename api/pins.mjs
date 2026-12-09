/**
 * api/pins.mjs — Vercel function serving the owner's latest Pinterest pins as JSON.
 *
 * GET /api/pins → { profile, pins: [{ id, url, title, alt, src236, src564,
 *                   src736, width, height, date }] }
 *
 * Pinterest has no token-free API and its public RSS feed can't be read from
 * the browser (no CORS), so this function reads the feed on Vercel's side.
 * It also reads each pin's real pixel size from the small preview image so the
 * page can reserve the exact space (true ratio, no layout jump).
 * Vercel's CDN caches the answer for an hour (s-maxage); no packages are needed.
 */

const PINTEREST_USER = "panta_wizzy";
const PROFILE_URL = "https://www.pinterest.com/" + PINTEREST_USER + "/";
const FEED_URL = PROFILE_URL + "feed.rss";
/* Everything must finish inside Vercel's 10 s function limit: the feed gets up
   to 7 s, the size lookups get what is left (max 3 s), else they are skipped */
const DEADLINE = 9000;
const FEED_TIMEOUT = 7000;
const SIZE_TIMEOUT = 3000;
const MIN_SIZE_TIME = 500;
const DISPLAY_WIDTH = 736;

/* Vercel runs files in /api as functions; this one answers GET /api/pins */
export async function GET() {
    try {
        const start = Date.now();
        const xml = await fetchText(FEED_URL, FEED_TIMEOUT);
        const pins = parseFeed(xml);
        const left = Math.min(SIZE_TIMEOUT, DEADLINE - (Date.now() - start));
        if (left >= MIN_SIZE_TIME) await addSizes(pins, left);
        return json({ profile: PROFILE_URL, pins: pins }, 200, {
            "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400"
        });
    } catch (error) {
        return json({ error: "Could not load pins from Pinterest." }, 502, { "Cache-Control": "no-store" });
    }
}

function json(body, status, headers) {
    return new Response(JSON.stringify(body), {
        status: status,
        headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, headers)
    });
}

/* The timeout covers the whole request, body included (abort stops the stream too) */
async function fetchWithTimeout(url, timeout, read) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(url, {
            signal: controller.signal,
            headers: { "User-Agent": "Mozilla/5.0 (portfolio pins function)" }
        });
        if (!response.ok) throw new Error(url + " responded " + response.status);
        return await read(response);
    } finally {
        clearTimeout(timer);
    }
}

function fetchText(url, timeout) {
    return fetchWithTimeout(url, timeout, (response) => response.text());
}

/* ---- RSS parsing (the feed is small and regular; no XML library needed) --- */

function decodeEntities(text) {
    return text
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
        .replace(/&quot;/g, "\"")
        .replace(/&apos;|&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
}

function tag(item, name) {
    const match = item.match(new RegExp("<" + name + ">([\\s\\S]*?)</" + name + ">"));
    if (!match) return "";
    return decodeEntities(match[1].replace(/^<!\[CDATA\[|\]\]>$/g, "")).trim();
}

function shorten(text, max) {
    return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

/* Only accept Pinterest's own image host and pin pages */
function safeUrl(value, host) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" && url.hostname === host ? url : null;
    } catch (error) {
        return null;
    }
}

function parseFeed(xml) {
    const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    const pins = [];

    for (const item of items) {
        const link = safeUrl(tag(item, "link"), "www.pinterest.com");
        const description = tag(item, "description"); // decoded HTML: <a><img src=...></a>text
        const imageMatch = description.match(/<img[^>]+src="([^"]+)"/);
        const image = imageMatch && safeUrl(imageMatch[1], "i.pinimg.com");
        if (!link || !image || !/\/236x\//.test(image.pathname)) continue;

        const text = tag(item, "title").replace(/\s+\n/g, "\n").trim();
        const firstLine = (text.split("\n")[0] || "").trim();
        const idMatch = link.pathname.match(/\/pin\/(\d+)/);
        const date = new Date(tag(item, "pubDate"));

        pins.push({
            id: idMatch ? idMatch[1] : link.pathname,
            url: link.href,
            title: shorten(firstLine || "Pin by Emanuel Pantaleo", 100),
            alt: shorten(text.replace(/\s+/g, " ") || "Design by Emanuel Pantaleo", 220),
            src236: image.href,
            src564: image.href.replace("/236x/", "/564x/"),
            src736: image.href.replace("/236x/", "/736x/"),
            width: null,
            height: null,
            date: isNaN(date) ? null : date.toISOString()
        });
    }
    return pins;
}

/* ---- Image size from the file header (JPEG, PNG, GIF, WebP) -------------- */

function imageSize(buf) {
    // PNG: width/height in the IHDR chunk
    if (buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50) {
        return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // GIF
    if (buf.length > 10 && buf.toString("ascii", 0, 3) === "GIF") {
        return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    }
    // WebP (lossy VP8, lossless VP8L, extended VP8X)
    if (buf.length > 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
        const chunk = buf.toString("ascii", 12, 16);
        if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
        if (chunk === "VP8L") {
            const bits = buf.readUInt32LE(21);
            return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
        }
        if (chunk === "VP8X") return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
    }
    // JPEG: walk the segments to the first start-of-frame marker
    if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
        let i = 2;
        while (i + 9 < buf.length) {
            if (buf[i] !== 0xff) { i++; continue; }
            const marker = buf[i + 1];
            if (marker === 0xff) { i++; continue; }
            if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
            const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
            if (isFrame) return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
            i += 2 + buf.readUInt16BE(i + 2);
        }
    }
    return null;
}

async function addSizes(pins, timeout) {
    await Promise.all(pins.map(async (pin) => {
        try {
            const bytes = await fetchWithTimeout(pin.src236, timeout, (response) => response.arrayBuffer());
            const size = imageSize(Buffer.from(bytes));
            if (size && size.width > 0 && size.height > 0) {
                pin.width = DISPLAY_WIDTH;
                pin.height = Math.round((DISPLAY_WIDTH * size.height) / size.width);
            }
        } catch (error) {
            /* size unknown: the image still shows at its natural ratio */
        }
    }));
}
