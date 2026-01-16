import React, { useState, useMemo } from 'react';

interface Props {
  name: string;
  avatar?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const Avatar: React.FC<Props> = ({ name, avatar, size = 'md', className = '' }) => {
  const [imageError, setImageError] = useState(false);
  const shouldShowInitials = !avatar || imageError;

  // Generate initials from name (first letter of first two words, max 2)
  const initials = useMemo(() => {
    if (!name) return '?';
    const words = name.trim().split(/\s+/);
    if (words.length === 0) return '?';
    if (words.length === 1) return words[0].charAt(0).toUpperCase();
    return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
  }, [name]);

  // Generate consistent color based on name hash
  const backgroundColor = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hue = Math.abs(hash % 360);
    return `hsl(${hue}, 65%, 50%)`;
  }, [name]);

  const sizeClasses = {
    sm: 'w-4 h-4 text-[8px]',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
  };

  const sizeClass = sizeClasses[size];

  if (shouldShowInitials) {
    return (
      <div
        className={`${sizeClass} rounded-full flex items-center justify-center font-semibold text-white ${className}`}
        style={{ backgroundColor }}
        title={name}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={avatar}
      alt={name}
      className={`${sizeClass} rounded-full object-cover ${className}`}
      onError={() => setImageError(true)}
      title={name}
    />
  );
};

export default Avatar;
