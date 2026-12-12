export interface SkeletonProps {
  className?: string;
}

/** Bloco de carregamento único do sistema. */
export function Skeleton({ className = 'h-4 w-full' }: SkeletonProps) {
  return <div className={`${className} bg-muted/50 rounded animate-pulse`.trim()} aria-hidden="true" />;
}

export default Skeleton;
