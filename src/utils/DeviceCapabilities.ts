export interface DeviceProfile {
  tier: 'low' | 'mid' | 'high';
  maxDpr: number;
  particleMultiplier: number;
  lightingScale: number;
  weatherDensity: number;
  isTouchDevice: boolean;
}

export function detectDeviceCapabilities(): DeviceProfile {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      tier: 'high',
      maxDpr: 2,
      particleMultiplier: 1,
      lightingScale: 1,
      weatherDensity: 1,
      isTouchDevice: false,
    };
  }

  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 520;

  if (cores <= 2 || mem <= 2) {
    return {
      tier: 'low',
      maxDpr: 1.5,
      particleMultiplier: 0.45,
      lightingScale: 0.5,
      weatherDensity: 0.5,
      isTouchDevice: isTouch,
    };
  }

  if (cores <= 4 || mem <= 4 || (isTouch && smallScreen)) {
    return {
      tier: 'mid',
      maxDpr: 2,
      particleMultiplier: 0.75,
      lightingScale: 0.75,
      weatherDensity: 0.75,
      isTouchDevice: isTouch,
    };
  }

  return {
    tier: 'high',
    maxDpr: 2,
    particleMultiplier: 1,
    lightingScale: 1,
    weatherDensity: 1,
    isTouchDevice: isTouch,
  };
}
