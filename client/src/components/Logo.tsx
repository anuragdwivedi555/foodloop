import { Link } from 'react-router-dom';

interface LogoProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
}

export function Logo({ to = '/', size = 'md', light = false }: LogoProps) {
  const iconSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  const content = (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 36 36"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
        fill="none"
      >
        <rect width="36" height="36" rx="10" fill={light ? '#A3E635' : '#143A2A'} />
        <path
          d="M18 8.5c-5.247 0-9.5 4.253-9.5 9.5s4.253 9.5 9.5 9.5c3.712 0 6.927-2.13 8.488-5.236l-3.165-1.584A5.998 5.998 0 0 1 18 24a6 6 0 1 1 4.65-9.79l-2.31 2.29H27.5V9.34l-2.29 2.29A9.47 9.47 0 0 0 18 8.5Z"
          fill={light ? '#143A2A' : '#A3E635'}
        />
        <circle cx="18" cy="18" r="2.2" fill={light ? '#143A2A' : '#FAF8F4'} />
      </svg>
      <span
        className={`font-display font-extrabold tracking-tight ${textSize} ${
          light ? 'text-white' : 'text-forest-900'
        }`}
      >
        Food<span className={light ? 'text-lime-400' : 'text-lime-600'}>Loop</span>
      </span>
    </span>
  );

  return to ? (
    <Link to={to} className="inline-flex items-center focus-visible:outline-forest-900 rounded-lg">
      {content}
    </Link>
  ) : (
    content
  );
}
