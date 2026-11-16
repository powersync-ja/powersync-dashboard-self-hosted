/**
 * @fileoverview Whether the editor is still open, for work that finishes after it closed
 * @module sync-config/editor/useIsMountedRef
 *
 * An editor belongs to one instance: the app mounts a new one for another instance. Work that
 * finishes after the editor closed (a save, a discard, a deployment) still acts on its own
 * instance, but leaves the editor and its messages alone.
 */

import { useEffect, useRef } from 'react';

export function useIsMountedRef() {
  const isMountedRef = useRef(false);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  return isMountedRef;
}
