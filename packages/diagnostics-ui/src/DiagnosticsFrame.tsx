import { BlockSkeleton, cn, useTheme } from '@powersync-dashboard/ui';
import { attachIframe, type SdkIntegration } from '@powersync/diagnostics/agent';
import { useEffect, useRef, useState } from 'react';
import { DIAGNOSTICS_UI_PAGE, DIAGNOSTICS_UI_THEME_MESSAGE } from './index';

interface DiagnosticsFrameProps {
  /** The live client the page inspects. Remount the frame (key it) to show a different one. */
  integration: SdkIntegration;
}

/**
 * The PowerSync DevTools page in an iframe, served by the dashboard itself and fed the client over a
 * MessagePort. `attachIframe` answers the page's request for the port, from the frame's own origin
 * only, and a skeleton covers the frame until the page has its port. The theme follows the dashboard's:
 * once through the page URL, then by message whenever it changes. The page hides its Reconnect and
 * Disconnect buttons, as the toolbar's Disconnect closes the whole client.
 */
export function DiagnosticsFrame({ integration }: DiagnosticsFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const { resolvedTheme } = useTheme();
  // A new src would reload the page and lose its state, so later theme changes go by message only.
  const [src] = useState(
    () => `${DIAGNOSTICS_UI_PAGE}?theme=${resolvedTheme}&sdks=web&hiddenActions=reconnect,disconnect`
  );
  const [isHandedOff, setIsHandedOff] = useState(false);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) {
      return;
    }
    return attachIframe(integration, frame, { onHandOff: () => setIsHandedOff(true) });
  }, [integration]);

  useEffect(() => {
    frameRef.current?.contentWindow?.postMessage(
      { type: DIAGNOSTICS_UI_THEME_MESSAGE, theme: resolvedTheme },
      window.location.origin
    );
  }, [resolvedTheme]);

  return (
    <div className="relative h-full w-full">
      {!isHandedOff && (
        <div role="status" aria-label="Loading PowerSync DevTools" className="absolute inset-0">
          <BlockSkeleton className="min-h-0 rounded-none" />
        </div>
      )}
      <iframe
        ref={frameRef}
        src={src}
        title="PowerSync DevTools"
        className={cn('block h-full w-full border-0', !isHandedOff && 'invisible')}
      />
    </div>
  );
}
