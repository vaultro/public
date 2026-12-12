/** Fonte única de tokens visuais e de motion para o design system. */

export type PerformanceTier = 'full' | 'lite' | 'ultra-lite';

export const vaultroMotion = {
  ease: {
    standard: [0.22, 1, 0.36, 1] as const,
    smooth: [0.33, 1, 0.68, 1] as const,
    inOut: [0.45, 0, 0.55, 1] as const,
  },
  duration: {
    micro: 0.14,
    fast: 0.18,
    standard: 0.22,
    slow: 0.36,
    ambient: 2.4,
    ambientSlow: 3.2,
  },
};

export const vaultroTransition = {
  reveal: { duration: vaultroMotion.duration.standard, ease: vaultroMotion.ease.standard },
  revealSlow: { duration: vaultroMotion.duration.slow, ease: vaultroMotion.ease.smooth },
  dropdown: { duration: vaultroMotion.duration.fast, ease: vaultroMotion.ease.standard },
  pulse: { duration: vaultroMotion.duration.ambient, repeat: Infinity, ease: vaultroMotion.ease.inOut },
  pulseSlow: { duration: vaultroMotion.duration.ambientSlow, repeat: Infinity, ease: vaultroMotion.ease.inOut },
};

export function getVaultroLogoPulseMotion(reduceMotion: boolean, tier: PerformanceTier = 'full') {
  if (reduceMotion || tier === 'ultra-lite') return { animate: undefined, transition: undefined };
  const peakScale = tier === 'full' ? 1.125 : 1.075;
  const peakLift = tier === 'full' ? -2 : -1;
  const baseOpacity = tier === 'full' ? 0.93 : 0.965;
  return {
    animate: {
      scale: [1, peakScale, 1],
      y: [0, peakLift, 0],
      opacity: [baseOpacity, 1, baseOpacity],
    },
    transition: vaultroTransition.pulse,
  };
}

/** Classes semânticas — os valores px vivem apenas no tailwind.config.cjs. */
export const textToken = {
  nano: 'text-nano',
  micro: 'text-micro',
  caption: 'text-caption',
  detail: 'text-detail',
  compact: 'text-compact',
  label: 'text-label',
  heading: 'text-heading',
} as const;

export const sizeToken = {
  dot: 'size-dot',
  filter: 'w-filter',
  tokenName: 'w-token-name',
  copy: 'max-w-copy',
  note: 'max-w-note',
  panelSm: 'max-w-panel-sm',
  panelMd: 'max-w-panel-md',
  panelLg: 'max-w-panel-lg',
  modalSm: 'max-w-modal-sm',
  modalMd: 'max-w-panel',
  modalWide: 'max-w-modal-wide',
  modalLg: 'max-w-modal-lg',
} as const;
