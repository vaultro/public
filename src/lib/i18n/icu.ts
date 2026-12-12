/**
 * I01: a small ICU subset (plural/select/simple interpolation) built on
 * Intl.PluralRules, so the same key adapts to all 12 locales without
 * concatenating fragments in JSX. Interpolated values are HTML-escaped.
 */

export type IcuLocale =
  | 'en' | 'pt' | 'es' | 'fr' | 'ru' | 'hi' | 'id' | 'ja' | 'ko' | 'tr' | 'vi' | 'zh';

const VARIABLE_PATTERN = /\{(\w+)\}/g;
const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

/** Supports `{count, plural, one {…} other {…}}` and `{x, select, …}`. */
export function formatIcu(
  template: string,
  values: Record<string, string | number>,
  locale: string = 'en',
): string {
  let output = template;

  const complex = /\{(\w+),\s*(plural|select),\s*((?:[a-zA-Z]+\s*\{[^{}]*\}\s*)+)\}/g;
  output = output.replace(complex, (_whole, variable: string, kind: 'plural' | 'select', body: string) => {
    const raw = values[variable];
    if (raw === undefined) return '';
    const branches = new Map<string, string>();
    for (const match of body.matchAll(/([a-zA-Z]+)\s*\{([^{}]*)\}/g)) {
      branches.set(match[1], match[2]);
    }
    const selected =
      kind === 'plural'
        ? new Intl.PluralRules(locale).select(Number(raw) || 0)
        : String(raw);
    const chosen = branches.get(selected) ?? branches.get('other') ?? '';
    return chosen.replace(/#/g, String(raw));
  });

  return output.replace(VARIABLE_PATTERN, (_whole, name: string) => {
    const value = values[name];
    return value === undefined ? '' : escapeHtml(String(value));
  });
}

export const ICU_PRUNED_TICKETS: Record<IcuLocale, string> = {
  en: 'Pruned {count, plural, one {# stale jackpot ticket cache entry} other {# stale jackpot ticket cache entries}}',
  pt: 'Removidas {count, plural, one {# entrada de cache de ingresso obsoleta} other {# entradas de cache de ingressos obsoletas}}',
  es: 'Eliminadas {count, plural, one {# entrada de caché de boleto obsoleta} other {# entradas de caché de boletos obsoletas}}',
  fr: '{count, plural, one {# entrée de cache de ticket obsolète supprimée} other {# entrées de cache de tickets obsolètes supprimées}}',
  ru: '{count, plural, one {Удалена # устаревшая запись кэша билетов} few {Удалено # устаревшие записи кэша билетов} many {Удалено # устаревших записей кэша билетов} other {Удалено # устаревших записей кэша билетов}}',
  hi: '{count, plural, one {# पुराना जैकपॉट टिकट कैश प्रविष्टि हटाई गई} other {# पुरानी जैकपॉट टिकट कैश प्रविष्टियाँ हटाई गईं}}',
  id: '{count, plural, other {# entri cache tiket jackpot usang dihapus}}',
  ja: '{count, plural, other {古いジャックポットチケットのキャッシュ # 件を削除}}',
  ko: '{count, plural, other {오래된 잭팟 티켓 캐시 #건을 삭제했습니다}}',
  tr: '{count, plural, one {# eski jackpot bileti önbellek girişi temizlendi} other {# eski jackpot bileti önbellek girişi temizlendi}}',
  vi: '{count, plural, other {Đã xóa # mục bộ nhớ đệm vé jackpot cũ}}',
  zh: '{count, plural, other {已清理 # 条过期的 Jackpot 票据缓存}}',
};

export function formatPrunedTickets(count: number, locale: IcuLocale): string {
  return formatIcu(ICU_PRUNED_TICKETS[locale] ?? ICU_PRUNED_TICKETS.en, { count }, locale);
}
