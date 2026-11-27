// Real device location + distance (the web app used a fixed 5 km placeholder).
import * as Location from "expo-location";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Coords = { latitude: number; longitude: number };

interface LocationValue {
  coords: Coords | null;
  status: "unknown" | "granted" | "denied";
  locating: boolean;
  requestLocation: () => Promise<Coords | null>;
  distanceKm: (p: { latitude: number; longitude: number }) => number | null;
}

const Ctx = createContext<LocationValue | null>(null);

export function haversineKm(a: Coords, b: Coords) {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const la1 = (a.latitude * Math.PI) / 180;
  const la2 = (b.latitude * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [status, setStatus] = useState<LocationValue["status"]>("unknown");
  const [locating, setLocating] = useState(false);

  const read = useCallback(async () => {
    setLocating(true);
    try {
      const last = await Location.getLastKnownPositionAsync();
      if (last) setCoords({ latitude: last.coords.latitude, longitude: last.coords.longitude });
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const c = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setCoords(c);
      return c;
    } catch {
      return null;
    } finally {
      setLocating(false);
    }
  }, []);

  // If permission was granted before, read the location quietly on start (no prompt).
  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then((p) => {
        if (p.granted) {
          setStatus("granted");
          void read();
        } else if (!p.canAskAgain) setStatus("denied");
      })
      .catch(() => {});
  }, [read]);

  const requestLocation = useCallback(async () => {
    const p = await Location.requestForegroundPermissionsAsync();
    if (!p.granted) {
      setStatus("denied");
      return null;
    }
    setStatus("granted");
    return read();
  }, [read]);

  const distanceKm = useCallback(
    (p: Coords) => {
      if (!coords || (!p.latitude && !p.longitude)) return null;
      const d = haversineKm(coords, p);
      return d < 10 ? Math.round(d * 10) / 10 : Math.round(d);
    },
    [coords],
  );

  return <Ctx.Provider value={{ coords, status, locating, requestLocation, distanceKm }}>{children}</Ctx.Provider>;
}

export function useLocation() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useLocation must be used inside LocationProvider");
  return c;
}
