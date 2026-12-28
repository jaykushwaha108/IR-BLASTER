import { Capacitor, registerPlugin } from '@capacitor/core';

export interface WifiConnectResult {
  connected: boolean;
  ssid?: string;
  cancelled?: boolean;
  openedSettings?: boolean;
  webFallback?: boolean;
}

interface WifiConnectorNative {
  connectToEsp(options: { ssid: string; password: string }): Promise<WifiConnectResult>;
  openWifiSettings(): Promise<{ opened: boolean }>;
  disconnectEspWifi(): Promise<{ disconnected: boolean }>;
}

const WifiConnector = registerPlugin<WifiConnectorNative>('WifiConnector');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function connectToEspWifi(
  ssid: string,
  password: string
): Promise<WifiConnectResult> {
  if (!isNativeAndroid()) {
    return { connected: false, webFallback: true };
  }
  return WifiConnector.connectToEsp({ ssid, password });
}

export async function openDeviceWifiSettings(): Promise<boolean> {
  if (!isNativeAndroid()) {
    return false;
  }
  const res = await WifiConnector.openWifiSettings();
  return Boolean(res?.opened);
}

export async function disconnectEspWifi(): Promise<void> {
  if (!isNativeAndroid()) return;
  await WifiConnector.disconnectEspWifi();
}
