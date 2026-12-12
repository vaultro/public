/** I06: locale-aware formatting helpers backed by the app's selected locale. */

import { getLocale, type Locale } from '@/locales';

export const LOCALE_TO_INTL: Record<Locale, string> = {
  en: 'en-US',
  pt: 'pt-BR',
  es: 'es-ES',
  fr: 'fr-FR',
  ru: 'ru-RU',
  hi: 'hi-IN',
  id: 'id-ID',
  ja: 'ja-JP',
  ko: 'ko-KR',
  tr: 'tr-TR',
  vi: 'vi-VN',
  zh: 'zh-CN',
};

export function intlLocaleFor(locale: Locale): string {
  return LOCALE_TO_INTL[locale] || LOCALE_TO_INTL.en;
}

export function currentIntlLocale(): string {
  return intlLocaleFor(getLocale());
}

export function formatLocalNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(currentIntlLocale(), options).format(value);
}

export function formatLocalDate(value: number | Date, options?: Intl.DateTimeFormatOptions): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(currentIntlLocale(), options).format(date);
}

export function formatLocalCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat(currentIntlLocale(), {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(value);
}
