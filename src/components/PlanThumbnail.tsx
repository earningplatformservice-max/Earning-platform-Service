import { useState } from 'react';
import planGoldImg from '../assets/images/plan_gold_1797775439960.jpg';
import planPlatinumImg from '../assets/images/plan_platinum_1797775440171.jpg';
import planPlusImg from '../assets/images/plan_plus_1797775438307.jpg';
import planSilverImg from '../assets/images/plan_silver_1797775439530.jpg';
import planStarterImg from '../assets/images/plan_starter_1797775438811.jpg';
import planVipImg from '../assets/images/plan_vip_1797775439231.jpg';

const PLAN_IMAGE_MAP: Record<string, { src: string; alt: string }> = {
  'plan-100': {
    src: planStarterImg,
    alt: 'Starter 100 plan brushed steel and emerald glass coin',
  },
  'plan-500': {
    src: planSilverImg,
    alt: 'Silver 500 plan stacked brushed sterling silver bars',
  },
  'plan-1000': {
    src: planPlusImg,
    alt: 'Plus 1,000 plan ascending cobalt sapphire glass prisms',
  },
  'plan-2000': {
    src: planGoldImg,
    alt: 'Gold 2,000 plan ascending satin-brushed gold bars',
  },
  'plan-3000': {
    src: planPlatinumImg,
    alt: 'Platinum 3,000 plan matte platinum blocks with emerald crystal',
  },
  'plan-5000': {
    src: planVipImg,
    alt: 'VIP 5,000 plan faceted diamond on navy obsidian plinth',
  },
};

interface PlanThumbnailProps {
  planId: string;
  planName: string;
  className?: string;
}

function BasicGeometricArtwork() {
  return (
    <svg
      viewBox="0 0 160 120"
      className="h-full w-full"
      role="img"
      aria-label="Basic 250 layered cobalt glass blocks"
    >
      <defs>
        <linearGradient id="basic-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EFF6FF" />
          <stop offset="60%" stopColor="#DBEAFE" />
          <stop offset="100%" stopColor="#C7D9EE" />
        </linearGradient>
        <linearGradient id="basic-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3B82C4" />
          <stop offset="100%" stopColor="#126BBA" />
        </linearGradient>
        <linearGradient id="basic-side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0F294A" />
          <stop offset="100%" stopColor="#0B1F38" />
        </linearGradient>
        <linearGradient id="basic-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1A497A" />
          <stop offset="100%" stopColor="#0F294A" />
        </linearGradient>
      </defs>
      <rect width="160" height="120" fill="url(#basic-bg)" />
      <ellipse cx="80" cy="96" rx="46" ry="8" fill="#0F294A" opacity="0.14" />
      <g transform="translate(0, 6)">
        <polygon points="80,26 112,42 80,58 48,42" fill="url(#basic-top)" />
        <polygon points="48,42 80,58 80,72 48,56" fill="url(#basic-front)" />
        <polygon points="112,42 80,58 80,72 112,56" fill="url(#basic-side)" />
        <polygon points="80,44 120,64 80,84 40,64" fill="#60A5D8" opacity="0.88" />
        <polygon points="40,64 80,84 80,94 40,74" fill="#126BBA" />
        <polygon points="120,64 80,84 80,94 120,74" fill="#0D4B82" />
      </g>
      <circle cx="122" cy="28" r="3" fill="#087C52" opacity="0.7" />
    </svg>
  );
}

function DiamondGeometricArtwork() {
  return (
    <svg
      viewBox="0 0 160 120"
      className="h-full w-full"
      role="img"
      aria-label="Diamond 4,000 faceted sapphire crystal on navy stone"
    >
      <defs>
        <linearGradient id="dia-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0A1E38" />
          <stop offset="55%" stopColor="#0F2C52" />
          <stop offset="100%" stopColor="#0B3D42" />
        </linearGradient>
        <linearGradient id="dia-light" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </linearGradient>
        <linearGradient id="dia-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0E5A9A" />
        </linearGradient>
        <linearGradient id="dia-dark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#126BBA" />
          <stop offset="100%" stopColor="#082F58" />
        </linearGradient>
      </defs>
      <rect width="160" height="120" fill="url(#dia-bg)" />
      <ellipse cx="80" cy="96" rx="44" ry="8" fill="#020812" opacity="0.55" />
      <polygon points="38,88 80,104 122,88 80,74" fill="#10253F" stroke="#38BDF8" strokeOpacity="0.3" strokeWidth="1" />
      <g transform="translate(0, -4)">
        <polygon points="56,30 104,30 118,48 42,48" fill="url(#dia-light)" />
        <polygon points="56,30 80,48 42,48" fill="#BAE6FD" />
        <polygon points="104,30 118,48 80,48" fill="#38BDF8" opacity="0.9" />
        <polygon points="42,48 80,48 80,92" fill="url(#dia-mid)" />
        <polygon points="80,48 118,48 80,92" fill="url(#dia-dark)" />
        <polygon points="62,48 80,48 80,92" fill="#7DD3FC" opacity="0.5" />
        <polygon points="80,48 98,48 80,92" fill="#0A3A6B" opacity="0.65" />
      </g>
    </svg>
  );
}

function DefaultFallbackArtwork({ planName }: { planName: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0B2240] via-[#126BBA] to-[#087C52] px-2 text-center">
      <span className="font-display text-xs font-semibold text-white/95 line-clamp-2">
        {planName}
      </span>
    </div>
  );
}

export function PlanThumbnail({
  planId,
  planName,
  className = 'h-20 w-28',
}: PlanThumbnailProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const photo = PLAN_IMAGE_MAP[planId];

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-900/5 ${className}`}
    >
      {photo && !imgFailed ? (
        <img
          src={photo.src}
          alt={photo.alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
      ) : planId === 'plan-250' ? (
        <BasicGeometricArtwork />
      ) : planId === 'plan-4000' ? (
        <DiamondGeometricArtwork />
      ) : (
        <DefaultFallbackArtwork planName={planName} />
      )}
    </div>
  );
}
