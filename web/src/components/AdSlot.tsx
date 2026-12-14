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
  const existing = document.querySelector('script[data-axon-adsense="1"]');
  if (existing) return;
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.setAttribute('data-axon-adsense', '1');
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
    <div className="rounded-2xl border-2 border-dashed border-[#FFF6E5]/20 bg-[#15130F] px-5 py-3.5 min-h-[84px] flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#D9FF00]/15 border border-[#D9FF00]/40 text-[#D9FF00] flex items-center justify-center shrink-0">
          <Megaphone className="w-4 h-4" />
        </div>
        <div>
          <div className="text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider text-[#FFF6E5]/85">
            Ad Placement · {placement}
          </div>
          <p className="text-xs text-[#FFF6E5]/55">
            Reserved AdSense &amp; Sponsor unit (automatically kept outside active game tests).
          </p>
        </div>
      </div>

      {onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate('/advertise')}
          className="px-3.5 py-1.5 rounded-xl bg-[#221E18] hover:bg-[#D9FF00] text-[#FFF6E5] hover:text-[#0E0D0B] border border-[#FFF6E5]/20 font-mono-tabular text-[11px] font-extrabold cursor-pointer transition"
        >
          Enable Ads / Sponsor →
        </button>
      )}
    </div>
  );
}
