import { z } from 'zod';
import type { WalletSettings } from '@vaultro/domain/types';

export const walletCurrencySchema = z.enum([
  'USD',
  'EUR',
  'BRL',
  'GBP',
  'BTC',
  'ETH',
  'BNB',
  'POL',
  'AVAX',
  'FTM',
  'TRY',
  'MXN',
  'ARS',
  'IDR',
  'INR',
  'KRW',
  'JPY',
  'NGN',
  'ZAR',
]);

export const walletLanguageSchema = z.enum(['en', 'pt', 'es', 'hi', 'ru', 'zh', 'ja', 'ko', 'fr', 'tr', 'id', 'vi']);

export const walletThemeSchema = z.enum(['light', 'dark', 'system']);
export const walletPerformanceModeSchema = z.enum(['auto', 'full', 'lite', 'ultra-lite']);
export const walletAutoLockMinutesSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(5),
  z.literal(10),
  z.literal(15),
]);

const notificationPreferencesSchema = z.object({
  allowTransfers: z.boolean(),
  allowSwaps: z.boolean(),
  allowBridges: z.boolean(),
  allowRecovery: z.boolean(),
  allowJackpot: z.boolean(),
  allowStoreSales: z.boolean(),
  allowInvoiceStatus: z.boolean(),
  allowSecurityAlerts: z.boolean(),
});

const relayerUrlSchema = z
  .string()
  .trim()
  .refine((value) => value.length === 0 || /^https?:\/\/.+/i.test(value), 'Invalid relayer URL');

type WalletSettingsKey = keyof WalletSettings;

const validators: Partial<Record<WalletSettingsKey, z.ZodTypeAny>> = {
  currency: walletCurrencySchema,
  language: walletLanguageSchema,
  theme: walletThemeSchema,
  notificationsEnabled: z.boolean(),
  notificationPermission: z.enum(['unknown', 'prompt', 'granted', 'denied', 'unsupported']),
  notificationPreferences: notificationPreferencesSchema,
  notificationAccounts: z.record(z.string(), z.boolean()).optional(),
  showTestnets: z.boolean(),
  lockOnClose: z.boolean(),
  autoLockMinutes: walletAutoLockMinutesSchema,
  slippageTolerance: z.number().min(0).max(100),
  relayerUrl: relayerUrlSchema.optional(),
  allowBiometricRecovery: z.boolean(),
  performanceMode: walletPerformanceModeSchema,
};

/**
 * Validates partial settings updates field-by-field.
 * Invalid fields are discarded so one bad key never blocks all updates.
 */
export function sanitizeWalletSettingsUpdate(
  updates: Partial<WalletSettings>,
): { sanitized: Partial<WalletSettings>; invalidKeys: WalletSettingsKey[] } {
  const sanitized: Partial<WalletSettings> = {};
  const invalidKeys: WalletSettingsKey[] = [];

  (Object.keys(updates) as WalletSettingsKey[]).forEach((key) => {
    const validator = validators[key];
    if (!validator) return;

    const value = updates[key];
    const result = validator.safeParse(value);
    if (result.success) {
      if (key === 'relayerUrl') {
        const normalized = String(result.data ?? '').trim();
        (sanitized as any)[key] = normalized.length > 0 ? normalized : undefined;
      } else {
        (sanitized as any)[key] = result.data;
      }
      return;
    }

    invalidKeys.push(key);
  });

  return { sanitized, invalidKeys };
}
