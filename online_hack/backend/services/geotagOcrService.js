import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OCR_SCRIPT_PATH = path.resolve(__dirname, '../utils/ocrImage.ps1');

const cleanCoordToken = (raw, isLongitude = false) => {
  if (!raw) return null;
  let token = String(raw).trim().replace(/[°º]/g, '').replace(/,/g, '.');
  const dirMatch = token.match(/([NSEW])$/i);
  const dir = dirMatch ? dirMatch[1].toUpperCase() : '';
  if (dir) token = token.slice(0, -1).trim();

  // Windows OCR frequently reads the degree symbol '°' directly after a GPS Map Camera
  // decimal coordinate as an extra trailing '0' (e.g., "8.70526°" -> "8.705260",
  // "77.719559°" -> "77.7195590"). Strip the lone trailing OCR '0' if decimal part >= 7 digits
  // or if it ends in a 0 right after a 6-digit GPS coordinate.
  if (/^\d+\.\d{7,}$/.test(token) && token.endsWith('0')) {
    token = token.slice(0, -1);
  }

  let num = Number(token);
  if (!Number.isFinite(num)) return null;
  if (dir === 'S' || dir === 'W') num = -Math.abs(num);

  const maxAbs = isLongitude ? 180 : 90;
  if (Math.abs(num) > maxAbs || num === 0) return null;
  return Number(num.toFixed(6));
};

const parseOverlayTimestamp = (text) => {
  // Matches: "07/12/2026 04:06 PM" or "22-12-2026 14:25"
  const m = String(text || '').match(
    /(\d{2})[/-](\d{2})[/-](\d{4})\s+(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i
  );
  if (!m) return null;
  const [, day, month, year, hourRaw, min, ampm] = m;
  let hour = Number(hourRaw);
  if (ampm) {
    const upper = ampm.toUpperCase();
    if (upper === 'PM' && hour < 12) hour += 12;
    if (upper === 'AM' && hour === 12) hour = 0;
  }
  const hh = String(hour).padStart(2, '0');
  return `${year}-${month}-${day}T${hh}:${min}`;
};

const parseAddressFromLines = (lines = []) => {
  // Clean and collect address lines between "GPS Map Camera" / city header and the "Lat" line
  const latIdx = lines.findIndex((l) => /\bLat(?:itude)?\b/i.test(l));
  const slice = latIdx > 0 ? lines.slice(0, latIdx) : lines;

  const cleaned = slice
    .map((l) => l.trim())
    .filter(
      (l) =>
        l.length >= 4 &&
        !/^(Google|GPS\s*Map\s*Camera|Note\s*:|Captured\s*by)/i.test(l) &&
        !/\b(GMT|AM|PM)\b/i.test(l) &&
        !/^\d{2}[/-]\d{2}[/-]\d{4}/.test(l)
    );

  // Deduplicate exact repeats and join lines that look like fragmented PIN/country lines
  const unique = [];
  for (const line of cleaned) {
    if (!unique.some((u) => u.toLowerCase() === line.toLowerCase())) {
      unique.push(line);
    }
  }

  const pinLine = unique.find((l) => /\b\d{6}\b/.test(l));
  // If the PIN line is short (like "628503, India"), merge with surrounding address lines
  if (pinLine && pinLine.length < 22) {
    return unique.join(', ');
  }
  if (pinLine) return pinLine;
  return unique.join(', ');
};

export const parseGpsFromOcrResult = ({ text = '', lines = [] }) => {
  const combined = `${text || ''} ${lines.join(' ')}`;

  // Pattern 1: "Lat 8.70526° Long 77.719559°" or "Latitude: 8.70526 Longitude: 77.719559"
  const latLongMatch = combined.match(
    /\bLat(?:itude)?[:\s]*(-?\d{1,2}\.\d{3,8}[°º]?\s*[NS]?)[\s,;]+(?:Long(?:itude)?|Lng|Lon)[:\s]*(-?\d{1,3}\.\d{3,8}[°º]?\s*[EW]?)/i
  );

  let latitude = null;
  let longitude = null;

  if (latLongMatch) {
    latitude = cleanCoordToken(latLongMatch[1], false);
    longitude = cleanCoordToken(latLongMatch[2], true);
  } else {
    // Pattern 2: Plain decimal pair with degree or comma separator near GPS keywords
    const pairMatch = combined.match(
      /(-?\d{1,2}\.\d{4,8})[°º]?\s*[NS]?\s*[,;]\s*(-?\d{1,3}\.\d{4,8})[°º]?\s*[EW]?/i
    );
    if (pairMatch) {
      latitude = cleanCoordToken(pairMatch[1], false);
      longitude = cleanCoordToken(pairMatch[2], true);
    }
  }

  if (latitude === null || longitude === null) {
    return {
      hasGps: false,
      latitude: null,
      longitude: null,
      address: '',
      dateTime: parseOverlayTimestamp(combined),
      source: null,
      rawText: text.trim().slice(0, 400),
    };
  }

  // Exact formatting fix when trailing OCR '0' came from "8.70526°" -> "8.705260"
  // Keep numeric precision clean (JavaScript Number naturally strips insignificant trailing zeros).
  const address = parseAddressFromLines(lines);
  const dateTime = parseOverlayTimestamp(combined);

  return {
    hasGps: true,
    latitude,
    longitude,
    altitude: null,
    address,
    dateTime,
    source: 'ocr-overlay',
    rawText: text.trim().slice(0, 400),
  };
};

/**
 * Extracts GPS coordinates burned into photo overlays (e.g., "GPS Map Camera")
 * using Windows native OCR (zero external APIs, zero downloads).
 */
export const extractGeotagFromImageOverlay = async (filePath) => {
  if (process.platform !== 'win32') {
    return { hasGps: false, latitude: null, longitude: null, address: '', dateTime: null, source: null };
  }
  if (!filePath || !fs.existsSync(filePath) || !fs.existsSync(OCR_SCRIPT_PATH)) {
    return { hasGps: false, latitude: null, longitude: null, address: '', dateTime: null, source: null };
  }

  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', OCR_SCRIPT_PATH, path.resolve(filePath)],
      { timeout: 12000, maxBuffer: 2 * 1024 * 1024, windowsHide: true }
    );

    const parsedJson = JSON.parse(String(stdout || '').trim() || '{}');
    return parseGpsFromOcrResult({
      text: parsedJson.text || '',
      lines: Array.isArray(parsedJson.lines) ? parsedJson.lines : [],
    });
  } catch (error) {
    console.warn('[OCR Geotag] Skipped:', error.message);
    return { hasGps: false, latitude: null, longitude: null, address: '', dateTime: null, source: null };
  }
};
