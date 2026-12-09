import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Gift,
  Lightbulb,
  Snowflake,
  Sparkles,
  Star,
  TreePine,
} from 'lucide-react';

export default function TreeInfoPanel({
  ornamentCount = 0,
  lightsEnabled = false,
  giftCount = 0,
  topperActive = false,
  frostAmount = 0,
  snowAtmosphereOn = false,
  defaultExpanded = false,
}) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const rows = [
    {
      label: 'Ornaments',
      value: `${ornamentCount}`,
      Icon: Sparkles,
      active: ornamentCount > 0,
    },
    {
      label: 'Lights',
      value: lightsEnabled ? '1/1' : '0/1',
      Icon: Lightbulb,
      active: lightsEnabled,
    },
    {
      label: 'Gifts',
      value: `${giftCount}`,
      Icon: Gift,
      active: giftCount > 0,
    },
    {
      label: 'Topper',
      value: topperActive ? '1/1' : '0/1',
      Icon: Star,
      active: topperActive,
    },
    {
      label: 'Snow',
      value: snowAtmosphereOn
        ? 'On'
        : `${Math.round(Number(frostAmount || 0) * 100)}%`,
      Icon: Snowflake,
      active: snowAtmosphereOn || frostAmount > 0,
    },
  ];

  return (
    <aside
      aria-label="Tree decoration summary"
      className="ct-emerald-glass pointer-events-auto hidden lg:block w-[236px] rounded-2xl p-3"
    >
      <button
        type="button"
        onClick={() => setIsExpanded((v) => !v)}
        aria-expanded={isExpanded}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="flex items-center gap-2">
          <TreePine className="h-4 w-4 text-[#D6AD43]" />
          <span className="font-editorial text-sm font-semibold tracking-wide text-[#F5D78E]">
            Tree Info
          </span>
        </span>
        {isExpanded ? (
          <ChevronUp className="h-4 w-4 text-[#D6AD43]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#D6AD43]" />
        )}
      </button>

      {isExpanded && (
        <ul className="mt-2.5 space-y-1.5 border-t border-[#D6AD43]/20 pt-2.5">
          {rows.map(({ label, value, Icon, active }) => (
            <li
              key={label}
              className="flex items-center justify-between text-xs"
            >
              <span className="flex items-center gap-2 text-[#D8E5DF]">
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active ? 'text-[#D6AD43]' : 'text-[#8BA399]'
                  }`}
                />
                <span>{label}</span>
              </span>
              <span
                className={`font-mono text-[11px] font-semibold ${
                  active ? 'text-[#F5D78E]' : 'text-[#8BA399]'
                }`}
              >
                {value}
              </span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
