/**
 * Zero-dependency GPS geotag & timestamp extractor for JPEG and PNG photos.
 * Supports:
 * 1. JPEG APP1 Exif TIFF segments (both II little-endian and MM big-endian)
 * 2. JPEG APP1 XMP XML segments (exif:GPSLatitude / exif:GPSLongitude)
 * 3. PNG eXIf chunks and iTXt/tEXt XMP metadata
 */

const readUint16 = (view, offset, littleEndian) => {
  if (offset + 2 > view.byteLength) return 0;
  return view.getUint16(offset, littleEndian);
};

const readUint32 = (view, offset, littleEndian) => {
  if (offset + 4 > view.byteLength) return 0;
  return view.getUint32(offset, littleEndian);
};

const readAscii = (view, offset, length) => {
  let str = '';
  const end = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < end; i += 1) {
    const code = view.getUint8(i);
    if (code === 0) break;
    str += String.fromCharCode(code);
  }
  return str.trim();
};

const readRawUtf8 = (buffer, start, length) => {
  try {
    const slice = new Uint8Array(buffer, start, Math.min(length, buffer.byteLength - start));
    return new TextDecoder('utf-8', { fatal: false }).decode(slice);
  } catch {
    return '';
  }
};

const readRationalArray = (view, valueOffset, count, littleEndian) => {
  const values = [];
  for (let i = 0; i < count; i += 1) {
    const base = valueOffset + i * 8;
    if (base + 8 > view.byteLength) break;
    const num = readUint32(view, base, littleEndian);
    const den = readUint32(view, base + 4, littleEndian);
    values.push(den === 0 ? 0 : num / den);
  }
  return values;
};

const dmsToDecimal = (dms, ref) => {
  if (!Array.isArray(dms) || dms.length < 3) return null;
  const [deg, min, sec] = dms;
  if (![deg, min, sec].every((v) => Number.isFinite(v))) return null;
  let dec = deg + min / 60 + sec / 3600;
  if (ref === 'S' || ref === 'W') dec = -dec;
  if (!Number.isFinite(dec)) return null;
  return Number(dec.toFixed(6));
};

const isValidCoordinatePair = (lat, lng) =>
  lat !== null &&
  lng !== null &&
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180 &&
  !(lat === 0 && lng === 0);

const parseExifDate = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
};

/**
 * Parses XMP coordinate format like "12,58.296N", "12,58,17.76N", or "12.9716"
 */
const parseXmpCoord = (raw) => {
  if (!raw) return null;
  const trimmed = raw.trim();
  const dirMatch = trimmed.match(/([NSEW])$/i);
  const ref = dirMatch ? dirMatch[1].toUpperCase() : '';
  const body = ref ? trimmed.slice(0, -1).trim() : trimmed;

  if (body.includes(',')) {
    const parts = body.split(',').map((p) => Number(p.trim()));
    if (parts.some((n) => !Number.isFinite(n))) return null;
    const deg = parts[0] || 0;
    const min = parts[1] || 0;
    const sec = parts[2] || 0;
    let dec = deg + min / 60 + sec / 3600;
    if (ref === 'S' || ref === 'W') dec = -dec;
    return Number(dec.toFixed(6));
  }

  const num = Number(body);
  if (!Number.isFinite(num)) return null;
  const signed = ref === 'S' || ref === 'W' ? -Math.abs(num) : num;
  return Number(signed.toFixed(6));
};

const parseXmpString = (xmlText) => {
  if (!xmlText || !/GPSLatitude/i.test(xmlText)) return null;

  const latMatch =
    xmlText.match(/exif:GPSLatitude=["']([^"']+)["']/i) ||
    xmlText.match(/<exif:GPSLatitude>([^<]+)<\/exif:GPSLatitude>/i);
  const lonMatch =
    xmlText.match(/exif:GPSLongitude=["']([^"']+)["']/i) ||
    xmlText.match(/<exif:GPSLongitude>([^<]+)<\/exif:GPSLongitude>/i);

  if (!latMatch || !lonMatch) return null;

  const latitude = parseXmpCoord(latMatch[1]);
  const longitude = parseXmpCoord(lonMatch[1]);
  if (!isValidCoordinatePair(latitude, longitude)) return null;

  const dtMatch =
    xmlText.match(/(?:exif:DateTimeOriginal|xmp:CreateDate)=["']([^"']+)["']/i) ||
    xmlText.match(/<exif:DateTimeOriginal>([^<]+)<\/exif:DateTimeOriginal>/i);

  return {
    hasGps: true,
    latitude,
    longitude,
    altitude: null,
    dateTime: dtMatch ? parseExifDate(dtMatch[1].replace(/-/g, ':').replace('T', ' ')) : null,
    source: 'xmp',
  };
};

const parseTiffHeader = (buffer, tiffStart) => {
  const view = new DataView(buffer, tiffStart);
  if (view.byteLength < 8) return null;

  const byteOrder = readUint16(view, 0, false);
  const littleEndian = byteOrder === 0x4949; // 'II'
  if (!littleEndian && byteOrder !== 0x4d4d) return null; // 'MM'

  const magic = readUint16(view, 2, littleEndian);
  if (magic !== 42) return null;

  const ifd0Offset = readUint32(view, 4, littleEndian);
  if (ifd0Offset + 2 > view.byteLength) return null;

  let gpsIfdOffset = null;
  let exifIfdOffset = null;
  let dateTime = null;

  const scanIfd = (offset, onEntry) => {
    if (offset === null || offset + 2 > view.byteLength) return;
    const count = readUint16(view, offset, littleEndian);
    for (let i = 0; i < count; i += 1) {
      const entryOffset = offset + 2 + i * 12;
      if (entryOffset + 12 > view.byteLength) break;
      const tag = readUint16(view, entryOffset, littleEndian);
      const type = readUint16(view, entryOffset + 2, littleEndian);
      const valueCount = readUint32(view, entryOffset + 4, littleEndian);
      const valueFieldOffset = entryOffset + 8;
      onEntry(tag, type, valueCount, valueFieldOffset);
    }
  };

  scanIfd(ifd0Offset, (tag, type, valueCount, valueFieldOffset) => {
    if (tag === 0x8825) {
      gpsIfdOffset = readUint32(view, valueFieldOffset, littleEndian);
    } else if (tag === 0x8769) {
      exifIfdOffset = readUint32(view, valueFieldOffset, littleEndian);
    } else if (tag === 0x0132 && type === 2) {
      const strOffset = valueCount > 4 ? readUint32(view, valueFieldOffset, littleEndian) : valueFieldOffset;
      dateTime = parseExifDate(readAscii(view, strOffset, valueCount));
    }
  });

  if (exifIfdOffset) {
    scanIfd(exifIfdOffset, (tag, type, valueCount, valueFieldOffset) => {
      if (tag === 0x9003 && type === 2) {
        const strOffset = valueCount > 4 ? readUint32(view, valueFieldOffset, littleEndian) : valueFieldOffset;
        const parsed = parseExifDate(readAscii(view, strOffset, valueCount));
        if (parsed) dateTime = parsed;
      }
    });
  }

  if (!gpsIfdOffset) {
    return { hasGps: false, latitude: null, longitude: null, altitude: null, dateTime, source: null };
  }

  let latRef = 'N';
  let lonRef = 'E';
  let latDms = null;
  let lonDms = null;
  let altitude = null;

  scanIfd(gpsIfdOffset, (tag, type, valueCount, valueFieldOffset) => {
    if (tag === 0x0001 && type === 2) {
      latRef = readAscii(view, valueFieldOffset, Math.min(2, valueCount)).toUpperCase() || 'N';
    } else if (tag === 0x0003 && type === 2) {
      lonRef = readAscii(view, valueFieldOffset, Math.min(2, valueCount)).toUpperCase() || 'E';
    } else if (tag === 0x0002 && (type === 5 || type === 10) && valueCount >= 3) {
      const dataOffset = readUint32(view, valueFieldOffset, littleEndian);
      latDms = readRationalArray(view, dataOffset, 3, littleEndian);
    } else if (tag === 0x0004 && (type === 5 || type === 10) && valueCount >= 3) {
      const dataOffset = readUint32(view, valueFieldOffset, littleEndian);
      lonDms = readRationalArray(view, dataOffset, 3, littleEndian);
    } else if (tag === 0x0006 && type === 5 && valueCount >= 1) {
      const dataOffset = readUint32(view, valueFieldOffset, littleEndian);
      const arr = readRationalArray(view, dataOffset, 1, littleEndian);
      if (arr.length) altitude = Math.round(arr[0] * 10) / 10;
    }
  });

  const latitude = dmsToDecimal(latDms, latRef);
  const longitude = dmsToDecimal(lonDms, lonRef);
  const validGps = isValidCoordinatePair(latitude, longitude);

  return {
    hasGps: validGps,
    latitude: validGps ? latitude : null,
    longitude: validGps ? longitude : null,
    altitude: validGps ? altitude : null,
    dateTime,
    source: validGps ? 'exif' : null,
  };
};

const extractFromJpeg = (buffer) => {
  const view = new DataView(buffer);
  if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) return null;

  let offset = 2;
  let fallbackDate = null;

  while (offset + 4 <= view.byteLength) {
    // Skip any 0xFF padding bytes
    while (offset < view.byteLength && view.getUint8(offset) === 0xff) {
      offset += 1;
    }
    if (offset >= view.byteLength) break;
    const markerByte = view.getUint8(offset);
    offset += 1;

    if (markerByte === 0xda || markerByte === 0xd9) break; // SOS or EOI
    if (markerByte === 0x00 || (markerByte >= 0xd0 && markerByte <= 0xd8)) continue;
    if (offset + 2 > view.byteLength) break;

    const length = view.getUint16(offset, false);
    if (length < 2 || offset + length > view.byteLength) break;

    if (markerByte === 0xe1 && length >= 8) {
      const sig = readAscii(view, offset + 2, 6);
      if (sig === 'Exif') {
        const parsed = parseTiffHeader(buffer, offset + 8);
        if (parsed?.hasGps) return parsed;
        if (parsed?.dateTime) fallbackDate = parsed.dateTime;
      } else {
        // Check for XMP packet (http://ns.adobe.com/xap/1.0/)
        const xmpText = readRawUtf8(buffer, offset + 2, length - 2);
        const xmpParsed = parseXmpString(xmpText);
        if (xmpParsed?.hasGps) {
          return { ...xmpParsed, dateTime: xmpParsed.dateTime || fallbackDate };
        }
      }
    }

    offset += length;
  }

  return fallbackDate
    ? { hasGps: false, latitude: null, longitude: null, altitude: null, dateTime: fallbackDate, source: null }
    : null;
};

const extractFromPng = (buffer) => {
  const view = new DataView(buffer);
  if (
    view.byteLength < 12 ||
    view.getUint32(0, false) !== 0x89504e47 ||
    view.getUint32(4, false) !== 0x0d0a1a0a
  ) {
    return null;
  }

  let offset = 8;
  let fallbackDate = null;

  while (offset + 12 <= view.byteLength) {
    const length = view.getUint32(offset, false);
    const type = readAscii(view, offset + 4, 4);
    const dataStart = offset + 8;

    if (type === 'eXIf' && length >= 8 && dataStart + length <= view.byteLength) {
      const parsed = parseTiffHeader(buffer, dataStart);
      if (parsed?.hasGps) return parsed;
      if (parsed?.dateTime) fallbackDate = parsed.dateTime;
    } else if ((type === 'iTXt' || type === 'tEXt') && length >= 10 && dataStart + length <= view.byteLength) {
      const text = readRawUtf8(buffer, dataStart, length);
      const xmpParsed = parseXmpString(text);
      if (xmpParsed?.hasGps) {
        return { ...xmpParsed, dateTime: xmpParsed.dateTime || fallbackDate };
      }
    }

    if (type === 'IEND') break;
    offset = dataStart + length + 4;
  }

  return fallbackDate
    ? { hasGps: false, latitude: null, longitude: null, altitude: null, dateTime: fallbackDate, source: null }
    : null;
};

/**
 * Extracts GPS geotag (EXIF or XMP) and capture timestamp from a File or ArrayBuffer.
 */
export const extractPhotoGeotag = async (fileOrBuffer) => {
  try {
    const buffer =
      fileOrBuffer instanceof ArrayBuffer
        ? fileOrBuffer
        : await fileOrBuffer.arrayBuffer();

    const result = extractFromJpeg(buffer) || extractFromPng(buffer);
    if (!result) {
      return { hasGps: false, latitude: null, longitude: null, altitude: null, dateTime: null, source: null };
    }
    return result;
  } catch {
    return { hasGps: false, latitude: null, longitude: null, altitude: null, dateTime: null, source: null };
  }
};
