import type { DeviceKind } from '../components/icons';

export interface DeviceInfo {
  icon: DeviceKind;
  platform: string;
  app: string;
}

/** What a session's user-agent says about where it is signed in. Best effort: unknown agents say so. */
export function describeDevice(kind: 'web' | 'mod', ua: string | null): DeviceInfo {
  const u = ua ?? '';
  const os = /Windows/i.test(u) ? 'Windows' : /Android/i.test(u) ? 'Android' : /iPhone|iPad|iOS/i.test(u) ? 'iOS' : /Mac OS X|Macintosh|Darwin|macOS/i.test(u) ? 'macOS' : /Linux|X11/i.test(u) ? 'Linux' : null;
  const icon: DeviceKind = os === 'Windows' ? 'windows' : os === 'macOS' ? 'apple' : os === 'Linux' ? 'linux' : os === 'Android' ? 'android' : os === 'iOS' ? 'phone' : 'browser';
  if (kind === 'mod') return { icon: 'mod', platform: os ?? 'Unknown system', app: 'Minecraft mod' };
  const app = /Edg\//.test(u) ? 'Edge' : /OPR\/|Opera/.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'Browser';
  return { icon, platform: os ?? 'Unknown system', app };
}
