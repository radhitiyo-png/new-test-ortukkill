import { STORE_INFO } from '../data/brandConfig';
import {
  computeShippingFee,
  computeTravelDurationMinutes,
  estimateFallbackDelivery,
} from '../utils/ortukillLogic';
import type { DeliveryEstimate } from '../types';

export async function getDeliveryEstimate(
  destLat: number,
  destLng: number
): Promise<DeliveryEstimate> {
  const originLat = STORE_INFO.origin.lat;
  const originLng = STORE_INFO.origin.lng;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=false`;
    const response = await fetch(osrmUrl, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (data?.routes?.length > 0) {
        const routeDistanceKm = Math.round((data.routes[0].distance / 1000) * 10) / 10;
        const durationMinutes = computeTravelDurationMinutes(routeDistanceKm);
        const { isFree, fee } = computeShippingFee(routeDistanceKm, durationMinutes);
        return {
          distanceKm: routeDistanceKm,
          durationMinutes,
          isFreeShipping: isFree,
          shippingFee: fee,
          isDirectRoute: true,
          source: 'osrm',
        };
      }
    }
  } catch {
    // Graceful fallback to Haversine road-factor estimation
  }

  return estimateFallbackDelivery(destLat, destLng);
}
