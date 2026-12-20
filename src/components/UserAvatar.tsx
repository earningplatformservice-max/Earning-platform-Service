import { useState } from 'react';
import avatarFiveImg from '../assets/images/avatar_cartoon_five_1797781879751.jpg';
import avatarFourImg from '../assets/images/avatar_cartoon_four_1797781878557.jpg';
import avatarOneImg from '../assets/images/avatar_cartoon_one_1797781877972.jpg';
import avatarSixImg from '../assets/images/avatar_cartoon_six_1797781879496.jpg';
import avatarThreeImg from '../assets/images/avatar_cartoon_three_1797781877961.jpg';
import avatarTwoImg from '../assets/images/avatar_cartoon_two_1797781878966.jpg';

export interface CartoonAvatarOption {
  id: string;
  label: string;
  src: string;
}

export const CARTOON_AVATARS: readonly CartoonAvatarOption[] = [
  { id: 'cartoon-1', label: 'Classic', src: avatarOneImg },
  { id: 'cartoon-2', label: 'Emerald', src: avatarTwoImg },
  { id: 'cartoon-3', label: 'Tech', src: avatarThreeImg },
  { id: 'cartoon-4', label: 'Style', src: avatarFourImg },
  { id: 'cartoon-5', label: 'Lion', src: avatarFiveImg },
  { id: 'cartoon-6', label: 'Owl', src: avatarSixImg },
];

interface UserAvatarProps {
  avatarId?: string;
  fullName: string;
  className?: string;
  textClassName?: string;
}

export function UserAvatar({
  avatarId,
  fullName,
  className = 'h-9 w-9 rounded-lg',
  textClassName = 'text-xs',
}: UserAvatarProps) {
  const [failed, setFailed] = useState(false);
  const option = avatarId
    ? CARTOON_AVATARS.find((item) => item.id === avatarId)
    : undefined;

  const initials =
    fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'IP';

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-br from-[#126BBA] to-[#087C52] ${className}`}
    >
      {option && !failed ? (
        <img
          src={option.src}
          alt={`${fullName} profile avatar`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className={`flex h-full w-full items-center justify-center font-display font-semibold text-white ${textClassName}`}
        >
          {initials}
        </div>
      )}
    </div>
  );
}
