/**
 * modules/location/location.controller.js
 *
 * Real location services:
 * - GET /location/ip: Multi-provider IP geolocation (never fakes a hardcoded city)
 * - GET /location/reverse: Reverse geocode [lat, lng] to neighbourhood/city/state/country
 * - GET /location/geocode: Forward geocode a city/area query into coordinates
 */

import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';

function isPrivateOrLocalIp(ip = '') {
  const cleaned = String(ip).replace(/^::ffff:/, '').trim();
  return (
    !cleaned ||
    cleaned === '127.0.0.1' ||
    cleaned === '::1' ||
    cleaned.startsWith('10.') ||
    cleaned.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(cleaned)
  );
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 3500) {
  const resp = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  return resp.json();
}

export class LocationController {
  /**
   * GET /api/v1/location/ip
   */
  static detectFromIp = asyncHandler(async (req, res) => {
    const forwarded = req.headers['x-forwarded-for'];
    const rawIp = forwarded ? forwarded.split(',')[0].trim() : req.ip || req.socket?.remoteAddress;
    const cleanedIp = String(rawIp || '').replace(/^::ffff:/, '').trim();
    const publicIpParam = isPrivateOrLocalIp(cleanedIp) ? '' : encodeURIComponent(cleanedIp);

    let detected = null;

    // Provider 1: ipwho.is
    try {
      const json = await fetchJsonWithTimeout(`https://ipwho.is/${publicIpParam}`);
      if (json?.success && typeof json.latitude === 'number' && typeof json.longitude === 'number') {
        detected = {
          detected: true,
          source: 'ip',
          city: json.city || '',
          state: json.region || '',
          country: json.country || '',
          coordinates: [json.longitude, json.latitude],
          locationLabel: [json.city, json.region].filter(Boolean).join(', '),
        };
      }
    } catch {
      // Try next provider
    }

    // Provider 2: ipapi.co
    if (!detected) {
      try {
        const path = publicIpParam ? `${publicIpParam}/json/` : 'json/';
        const json = await fetchJsonWithTimeout(`https://ipapi.co/${path}`);
        if (typeof json?.latitude === 'number' && typeof json?.longitude === 'number') {
          detected = {
            detected: true,
            source: 'ip',
            city: json.city || '',
            state: json.region || '',
            country: json.country_name || '',
            coordinates: [json.longitude, json.latitude],
            locationLabel: [json.city, json.region].filter(Boolean).join(', '),
          };
        }
      } catch {
        // Try next provider
      }
    }

    // Provider 3: ip-api.com
    if (!detected) {
      try {
        const json = await fetchJsonWithTimeout(
          `http://ip-api.com/json/${publicIpParam}?fields=status,city,regionName,country,lat,lon`
        );
        if (json?.status === 'success' && typeof json.lat === 'number' && typeof json.lon === 'number') {
          detected = {
            detected: true,
            source: 'ip',
            city: json.city || '',
            state: json.regionName || '',
            country: json.country || '',
            coordinates: [json.lon, json.lat],
            locationLabel: [json.city, json.regionName].filter(Boolean).join(', '),
          };
        }
      } catch {
        // All IP providers unavailable
      }
    }

    if (!detected) {
      return sendSuccess(res, 200, 'Could not auto-detect location from IP', {
        detected: false,
        source: 'unavailable',
        city: '',
        state: '',
        country: '',
        coordinates: null,
        locationLabel: '',
      });
    }

    return sendSuccess(res, 200, 'Location detected from IP', detected);
  });

  /**
   * GET /api/v1/location/reverse?lat=26.91&lng=75.78
   */
  static reverseGeocode = asyncHandler(async (req, res) => {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw ApiError.badRequest('Valid latitude (lat) and longitude (lng) are required');
    }

    let result = {
      city: '',
      neighbourhood: '',
      state: '',
      country: '',
      coordinates: [lng, lat],
      locationLabel: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    };

    try {
      const json = await fetchJsonWithTimeout(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
        {
          headers: {
            'User-Agent': 'ShareLocal-CommunityPlatform/1.0',
            'Accept-Language': 'en',
          },
        },
        4500
      );

      const addr = json?.address || {};
      const neighbourhood =
        addr.neighbourhood ||
        addr.suburb ||
        addr.quarter ||
        addr.residential ||
        addr.city_district ||
        addr.town ||
        '';
      const city =
        addr.city ||
        addr.town ||
        addr.municipality ||
        addr.state_district ||
        addr.county ||
        '';
      const state = addr.state || '';
      const country = addr.country || '';

      result = {
        city,
        neighbourhood,
        state,
        country,
        coordinates: [lng, lat],
        locationLabel: [neighbourhood, city, state].filter(Boolean).join(', ') || result.locationLabel,
      };
    } catch {
      // Return coordinates even if reverse geocoder times out
    }

    return sendSuccess(res, 200, 'Coordinates resolved', result);
  });

  /**
   * GET /api/v1/location/geocode?q=Malviya+Nagar,+Jaipur
   */
  static forwardGeocode = asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q || q.length < 2) {
      throw ApiError.badRequest('Location search query is required');
    }

    try {
      const results = await fetchJsonWithTimeout(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(q)}`,
        {
          headers: {
            'User-Agent': 'ShareLocal-CommunityPlatform/1.0',
            'Accept-Language': 'en',
          },
        },
        4500
      );

      if (Array.isArray(results) && results.length > 0) {
        const hit = results[0];
        const lat = parseFloat(hit.lat);
        const lng = parseFloat(hit.lon);
        const addr = hit.address || {};
        return sendSuccess(res, 200, 'Location geocoded', {
          found: true,
          coordinates: [lng, lat],
          city: addr.city || addr.town || addr.state_district || '',
          neighbourhood: addr.neighbourhood || addr.suburb || '',
          state: addr.state || '',
          country: addr.country || '',
          locationLabel: hit.display_name,
        });
      }
    } catch {
      // Gracefully report not found
    }

    return sendSuccess(res, 200, 'Could not find coordinates for that place', {
      found: false,
      coordinates: null,
    });
  });
}
