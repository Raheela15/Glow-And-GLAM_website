import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
}

export function SmartImage({ src, alt, className = '', style }: SmartImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-light-surface-container to-light-surface-container-low text-light-secondary p-4 text-center ${className}`}
      >
        <Sparkles className="w-7 h-7 opacity-60 mb-1.5" aria-hidden="true" />
        <span className="font-body text-label-md text-light-on-surface-variant line-clamp-2 max-w-[16ch]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      style={style}
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
