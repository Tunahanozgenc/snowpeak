import { DIRECTIONAL_ICONS, ICON_PATHS, type IconName } from '../../lib/icons.ts';

export interface AdminIconProps {
  name: IconName;
  size?: number;
  className?: string;
  label?: string;
}

export default function AdminIcon({
  name,
  size = 20,
  className = '',
  label,
}: AdminIconProps) {
  const def = ICON_PATHS[name];
  const isDirectional = DIRECTIONAL_ICONS.has(name);
  const classes = [
    'inline-block shrink-0 align-middle',
    isDirectional ? 'rtl:scale-x-[-1]' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      width={size}
      height={size}
      viewBox={def.viewBox}
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={classes}
      aria-hidden={label ? undefined : 'true'}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {def.paths.map((d, idx) => (
        <path key={idx} d={d} />
      ))}
    </svg>
  );
}
