import { motion } from 'framer-motion';
import { vaultroMotion } from './tokens';

interface ThreeDotsProps {
  className?: string;
  dotSize?: string;
  color?: string;
}

export default function ThreeDots({
  className = 'flex items-center justify-center gap-1',
  dotSize = 'w-2 h-2',
  color = 'bg-orange-500',
}: ThreeDotsProps) {
  return (
    <div className={className}>
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className={`${dotSize} rounded-full ${color} shrink-0`}
          initial={{ scale: 1, opacity: 0.5 }}
          animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
          transition={{
            duration: vaultroMotion.duration.ambient * 0.45,
            repeat: Infinity,
            repeatType: 'loop',
            ease: vaultroMotion.ease.inOut,
            delay: i * 0.16,
          }}
          style={{ willChange: 'transform, opacity' }}
        />
      ))}
    </div>
  );
}
