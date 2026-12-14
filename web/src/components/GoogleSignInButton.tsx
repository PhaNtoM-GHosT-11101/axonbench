import { useEffect, useRef, useState } from 'react';
import { googleLogin } from '../lib/api';
import type { UserRecord } from '../types/api';

interface GoogleAccountsId {
  initialize: (cfg: {
    client_id: string;
    callback: (resp: { credential?: string }) => void;
    auto_select?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_black' | 'filled_blue';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with';
      shape?: 'rectangular' | 'pill';
      width?: number;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

interface GoogleSignInButtonProps {
  clientId?: string | null;
  age?: number;
  onAuthenticated: (user: UserRecord) => void;
  onError?: (msg: string) => void;
}

export function GoogleSignInButton({
  clientId,
  age,
  onAuthenticated,
  onError,
}: GoogleSignInButtonProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [busy, setBusy] = useState(false);

  const ageRef = useRef(age);
  const onAuthRef = useRef(onAuthenticated);
  const onErrRef = useRef(onError);
  ageRef.current = age;
  onAuthRef.current = onAuthenticated;
  onErrRef.current = onError;

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;

    const mountButton = () => {
      if (cancelled || !hostRef.current) return;
      const gsi = window.google?.accounts?.id;
      if (!gsi) return;

      hostRef.current.innerHTML = '';
      gsi.initialize({
        client_id: clientId,
        callback: (resp) => {
          const token = resp?.credential;
          if (!token) {
            onErrRef.current?.('Google did not return a sign-in credential.');
            return;
          }
          setBusy(true);
          void googleLogin(token, ageRef.current)
            .then((res) => {
              onAuthRef.current(res.user);
            })
            .catch((err) => {
              onErrRef.current?.(err instanceof Error ? err.message : 'Google Sign-In failed');
            })
            .finally(() => {
              setBusy(false);
            });
        },
      });

      gsi.renderButton(hostRef.current, {
        theme: 'filled_black',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: Math.min(hostRef.current.clientWidth || 320, 360),
      });
    };

    if (window.google?.accounts?.id) {
      mountButton();
      return () => {
        cancelled = true;
      };
    }

    const scriptId = 'google-gsi-client-script';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const onLoad = () => mountButton();
    const onErr = () => onErrRef.current?.('Unable to load Google Sign-In script.');
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onErr);

    return () => {
      cancelled = true;
      script?.removeEventListener('load', onLoad);
      script?.removeEventListener('error', onErr);
    };
  }, [clientId]);

  if (!clientId) {
    return null;
  }

  return (
    <div className="space-y-1.5">
      <div
        ref={hostRef}
        className={`min-h-[42px] flex items-center justify-center rounded-full overflow-hidden ${
          busy ? 'opacity-60 pointer-events-none' : ''
        }`}
      />
      {busy && (
        <div className="text-center text-[11px] font-mono-tabular font-bold text-[#2E5BFF]">
          Verifying Google session...
        </div>
      )}
    </div>
  );
}
