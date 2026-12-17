import { useEffect, useRef } from 'react';
import { ExternalLink, Megaphone } from 'lucide-react';
import type { PublicAdConfig } from '../types/api';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSlotProps {
  placement: 'home' | 'result' | 'board';
  config: PublicAdConfig | null;
  onNavigate?: (path: string) => void;
}

function ensureAdSenseScript(clientId: string) {
  if (typeof document === 'undefined') return;
  const existing = document.querySelector('script[data-hb2-adsense="1"]');
  if (existing) return;
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.setAttribute('data-hb2-adsense', '1');
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
  document.head.appendChild(s);
}

export function AdSlot({ placement, config, onNavigate }: AdSlotProps) {
  const insRef = useRef<HTMLModElement>(null);
  const pushedRef = useRef(false);

  const clientId = config?.adsense_client ?? null;
  const slotId = config?.slots[placement] ?? null;
  const hasAdSense = Boolean(config?.ads_enabled && clientId && slotId);

  useEffect(() => {
    if (!hasAdSense || !clientId || !insRef.current || pushedRef.current) return;
    ensureAdSenseScript(clientId);
    try {
      pushedRef.current = true;
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore duplicate push errors in dev strict mode
    }
  }, [hasAdSense, clientId, slotId]);

  if (config && !config.ads_enabled) {
    return null;
  }

  if (hasAdSense && clientId && slotId) {
    return (
      <div className="rounded-2xl border-2 border-[#FFF6E5]/15 bg-[#15130F] px-4 py-3 min-h-[108px] flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-widest text-[#FFF6E5]/45">
          <span>Advertisement</span>
          <span>Zero-Distraction Zone</span>
        </div>
        <div className="w-full overflow-hidden flex items-center justify-center min-h-[72px]">
          <ins
            ref={insRef}
            className="adsbygoogle"
            style={{ display: 'block', width: '100%' }}
            data-ad-client={clientId}
            data-ad-slot={slotId}
            data-ad-format="horizontal"
            data-full-width-responsive="true"
          />
        </div>
      </div>
    );
  }

  if (config?.direct_sponsor) {
    const { name, tagline, url } = config.direct_sponsor;
    return (
      <a
        href={url}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className="block rounded-2xl border-2 border-[#0E0D0B] bg-[#181612] hover:bg-[#221F19] text-[#FFF6E5] px-5 py-3.5 shadow-[4px_4px_0px_#D9FF00] transition min-h-[82px]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-[#D9FF00] text-[#0E0D0B] text-[10px] font-mono-tabular font-extrabold uppercase">
                Sponsored
              </span>
              <span className="font-display font-extrabold text-sm text-[#FFF6E5]">{name}</span>
            </div>
            <p className="text-xs text-[#FFF6E5]/70">{tagline}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF6E5] text-[#0E0D0B] font-mono-tabular text-xs font-extrabold border-2 border-[#0E0D0B]">
            Learn More <ExternalLink className="w-3.5 h-3.5" />
          </span>
        </div>
      </a>
    );
  }

  return (
    <div className="rounded-2xl border-2 border-[#D9FF00]/40 bg-[#181612] px-4 sm:px-5 py-3.5 min-h-[84px] flex flex-wrap items-center justify-between gap-3 shadow-[4px_4px_0px_rgba(217,255,0,0.18)]">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#D9FF00] border-2 border-[#0E0D0B] text-[#0E0D0B] flex items-center justify-center shrink-0">
          <Megaphone className="w-4 h-4 stroke-[2.5]" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 rounded bg-[#D9FF00] text-[#0E0D0B] text-[9px] font-mono-tabular font-extrabold uppercase">
              AD SPACE · {placement}
            </span>
            <span className="text-xs font-display font-extrabold text-[#FFF6E5]">
              Sponsored Placement Ready
            </span>
          </div>
          <p className="text-xs text-[#FFF6E5]/65 mt-0.5">
            Google AdSense or Direct Brand card renders here automatically (never blocks active games).
          </p>
        </div>
      </div>

      {onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate('/advertise')}
          className="px-3.5 py-2 rounded-xl bg-[#D9FF00] hover:bg-[#3DFFAE] text-[#0E0D0B] border-2 border-[#0E0D0B] font-mono-tabular text-[11px] font-extrabold cursor-pointer transition"
        >
          Advertise / Setup Ads →
        </button>
      )}
    </div>
  );
}
