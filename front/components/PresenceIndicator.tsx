
import React from 'react';
import { UserStatus } from '../types/chat';

interface Props {
  status: UserStatus;
  size?: 'sm' | 'md' | 'lg';
}

const PresenceIndicator: React.FC<Props> = ({ status, size = 'md' }) => {
  const colors = {
    [UserStatus.ONLINE]: 'bg-green-500',
    [UserStatus.AWAY]: 'bg-yellow-500',
    [UserStatus.OFFLINE]: 'bg-gray-400',
  };

  const sizes = {
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
    lg: 'w-4 h-4',
  };

  return (
    <div className={`rounded-full border-2 border-white ${colors[status]} ${sizes[size]}`} />
  );
};

export default PresenceIndicator;
