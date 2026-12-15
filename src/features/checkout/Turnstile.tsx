import { useEffect, useRef, useState } from 'react';
import { loadTurnstile, type TurnstileApi } from './turnstile-loader';

interface Props {
  siteKey: string;
  /** Called with a fresh token, or `null` when the token expired, failed or was reset. */
  onToken: (token: string | null) => void;
  /** Increase this number to reset the widget (after any failed checkout). */
  resetCount: number;
}

/** The Turnstile human check. Rendered once the form is on screen and removed on cleanup. */
export function Turnstile({ siteKey, onToken, resetCount }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: TurnstileApi; id: string } | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const [loadFailed, setLoadFailed] = useState(false);
  const [errored, setErrored] = useState(false);

  function retry() {
    setErrored(false);
    widget.current?.api.reset(widget.current.id);
  }

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let cancelled = false;
    let rendered: { api: TurnstileApi; id: string } | null = null;

    loadTurnstile().then(
      (api) => {
        // StrictMode mounts effects twice: only the last mount may keep a widget.
        if (cancelled) return;
        const id = api.render(element, {
          sitekey: siteKey,
          callback: (token) => {
            setErrored(false);
            onTokenRef.current(token);
          },
          'expired-callback': () => onTokenRef.current(null),
          'error-callback': () => {
            setErrored(true);
            onTokenRef.current(null);
          },
        });
        rendered = { api, id };
        widget.current = rendered;
      },
      () => !cancelled && setLoadFailed(true),
    );

    return () => {
      cancelled = true;
      if (rendered) rendered.api.remove(rendered.id);
      widget.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetCount === 0) return;
    onTokenRef.current(null);
    setErrored(false);
    widget.current?.api.reset(widget.current.id);
  }, [resetCount]);

  return (
    <div>
      <div ref={container} />
      {errored && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          The human check failed.{' '}
          <button type="button" onClick={retry} className="underline">
            Try again
          </button>
        </p>
      )}
      {loadFailed && (
        <p role="alert" className="text-sm text-red-700">
          The human check could not load. Check your connection and reload the page.
        </p>
      )}
    </div>
  );
}
