import { motion } from 'framer-motion';
import { getVaultroLogoPulseMotion, vaultroMotion, vaultroTransition, type PerformanceTier } from './tokens';

type VaultroLogoPulsePreset = 'hero' | 'loading' | 'modal';

export interface VaultroLogoPulseProps {
  src: string;
  preset?: VaultroLogoPulsePreset;
  className?: string;
  tier?: PerformanceTier;
  reduceMotion?: boolean;
  disableAmbientEffects?: boolean;
  alt?: string;
}

const PRESET_STYLES: Record<
  VaultroLogoPulsePreset,
  {
    containerClass: string;
    sizeClass: (tier: PerformanceTier) => string;
    primaryGlowFull: string;
    primaryGlowLite: string;
    secondaryGlowFull: string;
    secondaryGlowLite: string;
  }
> = {
  hero: {
    containerClass: 'w-64 h-52',
    sizeClass: () => 'w-48 h-48',
    primaryGlowFull: 'w-40 h-40 blur-[60px]',
    primaryGlowLite: 'w-32 h-32 blur-[40px]',
    secondaryGlowFull: 'w-36 h-36 blur-[50px]',
    secondaryGlowLite: 'w-28 h-28 blur-[32px]',
  },
  loading: {
    containerClass: 'w-80 h-64',
    sizeClass: (tier) => (tier === 'ultra-lite' ? 'w-48 h-48' : 'w-56 h-56'),
    primaryGlowFull: 'w-48 h-48 blur-[70px]',
    primaryGlowLite: 'w-40 h-40 blur-[48px]',
    secondaryGlowFull: 'w-40 h-40 blur-[60px]',
    secondaryGlowLite: 'w-32 h-32 blur-[38px]',
  },
  modal: {
    containerClass: 'w-48 h-40',
    sizeClass: () => 'w-32 h-32',
    primaryGlowFull: 'w-32 h-32 blur-[50px]',
    primaryGlowLite: 'w-24 h-24 blur-[30px]',
    secondaryGlowFull: 'w-28 h-28 blur-[42px]',
    secondaryGlowLite: 'w-20 h-20 blur-[24px]',
  },
};

export function VaultroLogoPulse({
  src,
  preset = 'hero',
  className = '',
  tier = 'full',
  reduceMotion = false,
  disableAmbientEffects = false,
  alt = 'Vaultro',
}: VaultroLogoPulseProps) {
  const logoPulse = getVaultroLogoPulseMotion(reduceMotion, tier);
  const presetStyle = PRESET_STYLES[preset];
  const primaryGlowClass = disableAmbientEffects ? presetStyle.primaryGlowLite : presetStyle.primaryGlowFull;
  const secondaryGlowClass = disableAmbientEffects ? presetStyle.secondaryGlowLite : presetStyle.secondaryGlowFull;

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={vaultroTransition.revealSlow}
      className={`relative flex items-center justify-center ${presetStyle.containerClass} ${className}`.trim()}
    >
      <motion.img
        src={src}
        alt={alt}
        width={192}
        height={192}
        fetchPriority="high"
        animate={logoPulse.animate}
        transition={logoPulse.transition}
        style={{ transformOrigin: 'center center' }}
        className={`${presetStyle.sizeClass(tier)} object-contain z-10 ${
          disableAmbientEffects ? 'drop-shadow-xl' : 'drop-shadow-2xl'
        }`}
      />
      <motion.div
        className={`absolute rounded-full bg-orange-500/20 -z-10 ${primaryGlowClass}`}
        animate={reduceMotion ? undefined : { scale: [0.8, 2, 0.8], opacity: [0.2, 0.6, 0.2] }}
        transition={{ duration: vaultroMotion.duration.ambient, repeat: Infinity, ease: vaultroMotion.ease.inOut }}
      />
      <motion.div
        className={`absolute rounded-full bg-blue-400/10 -z-10 ${secondaryGlowClass}`}
        animate={reduceMotion ? undefined : { scale: [1.4, 0.8, 1.4], opacity: [0.1, 0.4, 0.1] }}
        transition={{ duration: vaultroMotion.duration.ambientSlow, repeat: Infinity, ease: vaultroMotion.ease.inOut }}
      />
    </motion.div>
  );
}
