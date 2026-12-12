import { BerTlv } from './tlv.js';
import { TLV_CERTIFICATE } from './certificate.js';

const TLV_APPLICATION_TEMPLATE = 0xa4;
const TLV_STATUS = 0x8c;
const TLV_KEY_UID = 0x8e;
const TLV_CAPABILITIES = 0x8d;
const TLV_LEGACY_PUBKEY = 0x80;

export const CAPABILITY_SECURE_CHANNEL = 0x01;
export const CAPABILITY_KEY_MANAGEMENT = 0x02;
export const CAPABILITY_CREDENTIALS = 0x04;
export const APP_STATUS_INITIALIZED = 0x10;
export const APP_STATUS_LEE = 0x20;

export interface KeycardApplicationInfo {
  version: number;
  appStatus: number;
  initialized: boolean;
  pinRetries: number | null;
  keyUid: Uint8Array;
  capabilities: number;
  certificate: Uint8Array | null;
  legacyPublicKey: Uint8Array | null;
}

/** Interpreta o Application Info Template devolvido por SELECT. */
export function parseApplicationInfo(data: Uint8Array): KeycardApplicationInfo {
  const tlv = new BerTlv(data);
  if (tlv.nextTagIs(TLV_LEGACY_PUBKEY)) {
    return {
      version: 0x0300,
      appStatus: 0,
      initialized: false,
      pinRetries: null,
      keyUid: new Uint8Array(),
      capabilities: CAPABILITY_CREDENTIALS | CAPABILITY_SECURE_CHANNEL,
      certificate: null,
      legacyPublicKey: tlv.readPrimitive(TLV_LEGACY_PUBKEY),
    };
  }
  tlv.enterConstructed(TLV_APPLICATION_TEMPLATE);
  const version = tlv.readInt();
  let appStatus = APP_STATUS_INITIALIZED;
  if (tlv.nextTagIs(TLV_STATUS)) appStatus = tlv.readPrimitive(TLV_STATUS)[0] ?? 0;
  const keyUid = tlv.nextTagIs(TLV_KEY_UID) ? tlv.readPrimitive(TLV_KEY_UID) : new Uint8Array();
  let capabilities = 0x0f;
  if (tlv.nextTagIs(TLV_CAPABILITIES)) capabilities = tlv.readPrimitive(TLV_CAPABILITIES)[0] ?? 0;
  const certificate = tlv.nextTagIs(TLV_CERTIFICATE) ? tlv.readPrimitive(TLV_CERTIFICATE) : null;
  return {
    version,
    appStatus,
    initialized: (appStatus & APP_STATUS_INITIALIZED) !== 0,
    pinRetries: (appStatus & APP_STATUS_INITIALIZED) !== 0 && version >= 0x0400 ? appStatus & 0x0f : null,
    keyUid,
    capabilities,
    certificate,
    legacyPublicKey: null,
  };
}

export function hasCapability(info: KeycardApplicationInfo, capability: number): boolean {
  return (info.capabilities & capability) === capability;
}
