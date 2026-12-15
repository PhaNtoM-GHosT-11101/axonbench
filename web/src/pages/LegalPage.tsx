import { ArrowLeft, CheckCircle2, FileText, Megaphone, Shield } from 'lucide-react';
import type { PublicAdConfig } from '../types/api';

interface LegalPageProps {
  mode: 'privacy' | 'terms' | 'advertise';
  config: PublicAdConfig | null;
  onNavigate: (path: string) => void;
}

export function LegalPage({ mode, config, onNavigate }: LegalPageProps) {
  const email = config?.contact_email ?? 'contact@humanbenchmarkv2.app';

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-stage-enter">
      <div className="rounded-3xl p-5 bg-[#FFF6E5] text-[#0E0D0B] border-[2.5px] border-[#0E0D0B] shadow-[6px_6px_0px_#D9FF00] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('/')}
            className="w-10 h-10 bg-white border-2 border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B] rounded-xl hover:bg-[#D9FF00] flex items-center justify-center text-[#0E0D0B] cursor-pointer transition"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          </button>
          <div>
            <h1 className="font-display font-extrabold text-xl text-[#0E0D0B] flex items-center gap-2">
              {mode === 'privacy' && (
                <>
                  <Shield className="w-5 h-5" /> Privacy Policy
                </>
              )}
              {mode === 'terms' && (
                <>
                  <FileText className="w-5 h-5" /> Terms of Service
                </>
              )}
              {mode === 'advertise' && (
                <>
                  <Megaphone className="w-5 h-5" /> Advertising &amp; Monetization
                </>
              )}
            </h1>
            <p className="text-xs font-medium text-[#0E0D0B]/70">
              {mode === 'advertise'
                ? 'AdSense setup, /ads.txt verification & direct sponsor slots'
                : 'Human Benchmark v2 · Public Cognitive & Perceptual Benchmark Platform'}
            </p>
          </div>
        </div>
      </div>

      {mode === 'privacy' && (
        <div className="arena-stage rounded-3xl p-6 sm:p-8 space-y-5 text-sm text-[#FFF6E5]/85 leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display font-extrabold text-base text-[#D9FF00]">
              1. Information You Provide
            </h2>
            <p>
              When participating in Human Benchmark v2 leaderboards or community polls, you may optionally enter a display name, age, username, and password. Display names, ages (grouped into brackets such as 18–24), scores, and poll votes are stored in our SQLite database to render rankings and population statistics. Passwords are hashed using Argon2id and never stored in plaintext.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-extrabold text-base text-[#D9FF00]">
              2. Browser Storage &amp; Session Tokens
            </h2>
            <p>
              Human Benchmark v2 stores a randomly generated session token in your browser&apos;s <code>localStorage</code> so your personal best scores, recent history, and daily calibration streaks persist across visits.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-extrabold text-base text-[#D9FF00]">
              3. Third-Party Advertising &amp; Cookies
            </h2>
            <p>
              When Google AdSense is enabled on this domain, third-party vendors (including Google) may use cookies or device identifiers to serve ads based on prior visits to this or other websites. You can opt out of personalized advertising at{' '}
              <a
                href="https://adssettings.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-[#3DFFAE]"
              >
                Google Ads Settings
              </a>
              . Ads are strictly never injected inside active gameplay canvases.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-extrabold text-base text-[#D9FF00]">
              4. Contact
            </h2>
            <p>
              For data removal or privacy inquiries, contact{' '}
              <a href={`mailto:${email}`} className="underline text-[#D9FF00]">
                {email}
              </a>
              .
            </p>
          </section>
        </div>
      )}

      {mode === 'terms' && (
        <div className="arena-stage rounded-3xl p-6 sm:p-8 space-y-5 text-sm text-[#FFF6E5]/85 leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display font-extrabold text-base text-[#D9FF00]">
              1. Fair Play &amp; Telemetry Verification
            </h2>
            <p>
              All ranked runs are protected by HMAC single-use challenge tokens and plausibility bounds. Automated scripts, replay attacks, or score tampering are blocked and rejected by the server.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-extrabold text-base text-[#D9FF00]">
              2. Community Names &amp; Conduct
            </h2>
            <p>
              Keep display names and public usernames appropriate for a general audience. Offensive handles may be removed from public leaderboards.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-extrabold text-base text-[#D9FF00]">
              3. Informational Entertainment Only
            </h2>
            <p>
              Human Benchmark v2 provides cognitive reaction, memory, and perceptual games for benchmarking and entertainment purposes only—not clinical or medical diagnosis.
            </p>
          </section>
        </div>
      )}

      {mode === 'advertise' && (
        <div className="arena-stage rounded-3xl p-6 sm:p-8 space-y-6 text-sm text-[#FFF6E5]/85">
          <div className="space-y-2">
            <h2 className="font-display font-extrabold text-lg text-[#D9FF00]">
              Runtime AdSense &amp; Sponsor Status
            </h2>
            <div className="grid sm:grid-cols-3 gap-3 font-mono-tabular text-xs">
              <div className="p-3.5 rounded-2xl bg-[#0E0D0B] border border-[#FFF6E5]/15">
                <div className="text-[#FFF6E5]/55">AdSense Client</div>
                <div className="font-extrabold text-[#3DFFAE] mt-1">
                  {config?.adsense_client ?? 'Not configured yet'}
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#0E0D0B] border border-[#FFF6E5]/15">
                <div className="text-[#FFF6E5]/55">Verification File</div>
                <div className="font-extrabold text-[#D9FF00] mt-1">
                  <a href="/ads.txt" target="_blank" rel="noopener noreferrer" className="underline">
                    /ads.txt
                  </a>{' '}
                  &amp;{' '}
                  <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="underline">
                    /robots.txt
                  </a>
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#0E0D0B] border border-[#FFF6E5]/15">
                <div className="text-[#FFF6E5]/55">Safe Placements</div>
                <div className="font-extrabold text-[#FF73E6] mt-1">
                  Home · Results · Ranks
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="font-display font-extrabold text-base text-[#FFF6E5]">
              How to Enable Google AdSense (No Recompile Needed)
            </h3>
            <p className="text-xs text-[#FFF6E5]/70">
              Set these environment variables on your host (Render, Fly.io, Railway, or Docker) and restart the binary:
            </p>
            <pre className="p-4 rounded-2xl bg-[#0E0D0B] border border-[#FFF6E5]/15 font-mono-tabular text-xs text-[#3DFFAE] overflow-x-auto">
{`ADS_ENABLED=1
ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX
ADSENSE_SLOT_HOME=1234567890
ADSENSE_SLOT_RESULT=2345678901
ADSENSE_SLOT_BOARD=3456789012
CONTACT_EMAIL=${email}`}
            </pre>
            <p className="text-xs text-[#FFF6E5]/65">
              Or run direct sponsorships without AdSense using <code>SPONSOR_NAME</code>, <code>SPONSOR_TAGLINE</code>, and <code>SPONSOR_URL</code>.
            </p>
          </div>

          <div className="rounded-2xl bg-[#0E0D0B] border border-[#FFF6E5]/15 p-4 space-y-1.5 text-xs">
            <div className="font-bold text-[#3DFFAE] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Focus Mode Protected
            </div>
            <p className="text-[#FFF6E5]/70">
              Ad placements render on the Home page, Post-Game scorecard footer, and Global Standings—never on top of active Reflex, Aim, or Memory gameplay stages. Sponsor inquiries: <a href={`mailto:${email}`} className="underline text-[#D9FF00]">{email}</a>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
