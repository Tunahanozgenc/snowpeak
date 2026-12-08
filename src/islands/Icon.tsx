import { DIRECTIONAL_ICONS, ICON_PATHS, type IconName } from '../lib/icons';

interface IconProps {
  name: IconName;
  size?: number;
  class?: string;
  label?: string;
}

export default function Icon({ name, size = 20, class: className = '', label }: IconProps) {
  const def = ICON_PATHS[name] ?? ICON_PATHS.info;
  const isDirectional = DIRECTIONAL_ICONS.has(name);
  const classes = [
    'inline-block shrink-0',
    isDirectional ? 'rtl:scale-x-[-1]' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox={def.viewBox}
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={classes}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    >
      {def.paths.map((d, idx) => (
        <path key={idx} d={d} />
      ))}
    </svg>
  );
}
