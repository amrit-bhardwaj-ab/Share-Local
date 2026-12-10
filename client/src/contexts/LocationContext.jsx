/**
 * contexts/LocationContext.jsx
 *
 * Real location resolution for guests and logged-in users:
 * 1. Explicit GPS / manual / IP override chosen in the session
 * 2. Logged-in user's saved Profile location
 * 3. Current IP-based approximate location (via GET /api/v1/location/ip)
 * Never injects fake hardcoded cities when real location isn't resolved yet.
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../services/api.js';
import { useAuth } from './AuthContext.jsx';
import toast from 'react-hot-toast';

const LocationContext = createContext(null);

/**
 * Reusable GPS + Reverse Geocode helper that returns:
 * { coordinates: [lng, lat], city, neighbourhood, state, country, locationLabel, source }
 */
export async function captureLiveGpsAndAddress() {
  const getCoords = (highAccuracy) =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('GEOLOCATION_UNSUPPORTED'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        (err) => reject(err),
        {
          enableHighAccuracy: highAccuracy,
          timeout: highAccuracy ? 8000 : 6000,
          maximumAge: 60000,
        }
      );
    });

  let coords;
  try {
    // Try fast network/Wi-Fi accuracy first (most reliable on laptops & desktops)
    coords = await getCoords(false);
  } catch (err) {
    if (err?.code === 1) {
      throw new Error('PERMISSION_DENIED');
    }
    // Retry once with high accuracy if position unavailable / timed out
    try {
      coords = await getCoords(true);
    } catch (retryErr) {
      if (retryErr?.code === 1) throw new Error('PERMISSION_DENIED');
      throw new Error('GPS_UNAVAILABLE');
    }
  }

  const { latitude, longitude } = coords;

  try {
    const { data } = await api.get('/location/reverse', {
      params: { lat: latitude, lng: longitude },
    });
    const resolved = data?.data || {};
    return {
      coordinates: [longitude, latitude],
      city: resolved.city || '',
      neighbourhood: resolved.neighbourhood || '',
      state: resolved.state || '',
      country: resolved.country || '',
      locationLabel:
        resolved.locationLabel || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
      source: 'gps',
    };
  } catch {
    return {
      coordinates: [longitude, latitude],
      city: '',
      neighbourhood: '',
      state: '',
      country: '',
      locationLabel: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
      source: 'gps',
    };
  }
}

export function LocationProvider({ children }) {
  const { user, isLoading: authLoading } = useAuth();

  const [overrideLocation, setOverrideLocation] = useState(null);
  const [ipLocation, setIpLocation] = useState(null);
  const [radiusKm, setRadiusKm] = useState('25'); // '2', '5', '10', '25', 'city', 'all'
  const [isDetecting, setIsDetecting] = useState(false);

  const detectIP = useCallback(async (applyOverride = false) => {
    setIsDetecting(true);
    try {
      const { data } = await api.get('/location/ip');
      const loc = data?.data;
      if (loc?.detected && Array.isArray(loc.coordinates)) {
        const formatted = {
          city: loc.city || '',
          state: loc.state || '',
          country: loc.country || '',
          neighbourhood: '',
          coordinates: loc.coordinates,
          label: loc.locationLabel || loc.city || 'Detected Location',
          source: 'ip',
        };
        setIpLocation(formatted);
        if (applyOverride) {
          setOverrideLocation(formatted);
          toast.success(`Location updated to ${formatted.label} via IP`);
        }
        return formatted;
      }
      if (applyOverride) {
        toast.error('Could not detect your IP location automatically. Please set your city.');
      }
    } catch {
      if (applyOverride) {
        toast.error('Failed to detect IP location');
      }
    } finally {
      setIsDetecting(false);
    }
    return null;
  }, []);

  // Automatically fetch IP location once auth state settles (always ready for home/register/guests)
  useEffect(() => {
    if (authLoading) return;
    if (!ipLocation) {
      detectIP(false);
    }
  }, [authLoading, ipLocation, detectIP]);

  const detectGPS = useCallback(async () => {
    setIsDetecting(true);
    try {
      const gpsLoc = await captureLiveGpsAndAddress();
      const formatted = {
        city: gpsLoc.city || user?.city || '',
        state: gpsLoc.state || user?.state || '',
        country: gpsLoc.country || user?.country || '',
        neighbourhood: gpsLoc.neighbourhood || '',
        coordinates: gpsLoc.coordinates,
        label: gpsLoc.locationLabel,
        source: 'gps',
      };
      setOverrideLocation(formatted);
      toast.success(`Location set to ${formatted.label} via GPS`);
      return formatted;
    } catch (err) {
      if (err.message === 'PERMISSION_DENIED') {
        toast.error('Browser location permission was denied. Using IP / profile location instead.');
      } else {
        toast('Device GPS unavailable — falling back to IP location.');
        await detectIP(true);
      }
      return null;
    } finally {
      setIsDetecting(false);
    }
  }, [user, detectIP]);

  const useProfileLocation = useCallback(() => {
    setOverrideLocation(null);
    toast.success('Switched back to your saved profile location');
  }, []);

  const setManualCity = useCallback(async (cityName, neighbourhoodName = '') => {
    const query = [neighbourhoodName, cityName].filter(Boolean).join(', ');
    let coords = null;
    try {
      const { data } = await api.get('/location/geocode', { params: { q: query } });
      if (data?.data?.found && Array.isArray(data.data.coordinates)) {
        coords = data.data.coordinates;
      }
    } catch {
      // Continue with city name filter even if geocoding fails
    }

    setOverrideLocation({
      city: cityName,
      neighbourhood: neighbourhoodName,
      coordinates: coords,
      label: query,
      source: 'manual',
    });
  }, []);

  // Resolve active location in priority order without hardcoded city names
  let activeLocation;
  if (overrideLocation) {
    activeLocation = overrideLocation;
  } else if (user?.city && user?.location?.coordinates?.length === 2) {
    activeLocation = {
      city: user.city,
      state: user.state || '',
      country: user.country || '',
      neighbourhood: user.neighbourhood || '',
      coordinates: user.location.coordinates,
      label:
        [user.neighbourhood, user.city].filter(Boolean).join(', ') ||
        user.locationLabel ||
        user.city,
      source: 'profile',
    };
  } else if (ipLocation) {
    activeLocation = ipLocation;
  } else {
    activeLocation = {
      city: '',
      state: '',
      country: '',
      neighbourhood: '',
      coordinates: null,
      label: isDetecting ? 'Detecting location...' : 'All Locations',
      source: 'detecting',
    };
  }

  return (
    <LocationContext.Provider
      value={{
        activeLocation,
        ipLocation,
        radiusKm,
        setRadiusKm,
        isDetecting,
        detectGPS,
        detectIP,
        useProfileLocation,
        setManualCity,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export const useUserLocation = () => {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useUserLocation must be used within a LocationProvider');
  }
  return ctx;
};
