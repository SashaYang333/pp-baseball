"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import type { GlossaryTerm, StadiumSceneJson } from "@/data/glossary";
import type { PitchLabCameraAngle } from "./Glossary3DCanvas";
import type { StatSliderValues } from "./scoreboardAnalytics";

const Glossary3DCanvas = dynamic(
  () => import("./Glossary3DCanvas").then((mod) => mod.Glossary3DCanvas),
  {
    ssr: false,
    loading: () => (
      <BaseballLoading
        visible
        className="z-20 bg-sky-50"
        textClassName="text-[#1D3557]"
      />
    ),
  }
);

export interface Glossary3DStageProps {
  term: GlossaryTerm;
  scene?: StadiumSceneJson;
  replayTrigger: number;
  pitchLabAngle: PitchLabCameraAngle;
  pitchLabSlowMo: boolean;
  statSliders: StatSliderValues;
  enableWheelZoom?: boolean;
}

interface ActiveStageState extends Glossary3DStageProps {
  claimId: number;
  paused: boolean;
}

interface Glossary3DStageHostContextValue {
  claimStage: (claimId: number, slotEl: HTMLDivElement, props: Glossary3DStageProps) => void;
  updateStage: (claimId: number, props: Glossary3DStageProps) => void;
  releaseStage: (claimId: number) => void;
}

const Glossary3DStageHostContext = createContext<Glossary3DStageHostContextValue | null>(null);

let nextClaimSeq = 1;

/**
 * Hosts a single lazily-mounted, persistent WebGL Glossary3DCanvas across all /glossary/[id] routes.
 * Re-parents one stable DOM box into the active term's 3D viewport slot so switching terms reuses
 * the warm WebGL context, stadium field, bleachers, and compiled shaders instead of recreating them.
 */
export function Glossary3DStageProvider({ children }: { children: ReactNode }) {
  const parkingRef = useRef<HTMLDivElement | null>(null);
  const persistentBoxRef = useRef<HTMLDivElement | null>(null);
  const activeClaimIdRef = useRef<number | null>(null);
  const [portalBox, setPortalBox] = useState<HTMLDivElement | null>(null);
  const [stageState, setStageState] = useState<ActiveStageState | null>(null);

  const ensurePersistentBox = useCallback(() => {
    if (persistentBoxRef.current) return persistentBoxRef.current;
    const box = document.createElement("div");
    box.className = "h-full w-full";
    persistentBoxRef.current = box;
    setPortalBox(box);
    return box;
  }, []);

  const claimStage = useCallback(
    (claimId: number, slotEl: HTMLDivElement, props: Glossary3DStageProps) => {
      activeClaimIdRef.current = claimId;
      const box = ensurePersistentBox();
      if (box.parentElement !== slotEl) {
        slotEl.appendChild(box);
      }
      setStageState({ ...props, claimId, paused: false });
    },
    [ensurePersistentBox]
  );

  const updateStage = useCallback((claimId: number, props: Glossary3DStageProps) => {
    if (activeClaimIdRef.current !== claimId) return;
    setStageState((prev) => {
      if (!prev || prev.claimId !== claimId) return prev;
      return { ...props, claimId, paused: false };
    });
  }, []);

  const releaseStage = useCallback((claimId: number) => {
    if (activeClaimIdRef.current !== claimId) return;
    activeClaimIdRef.current = null;
    const box = persistentBoxRef.current;
    const parking = parkingRef.current;
    if (box && parking && box.parentElement !== parking) {
      parking.appendChild(box);
    }
    setStageState((prev) => (prev ? { ...prev, paused: true } : null));
  }, []);

  useEffect(() => {
    return () => {
      activeClaimIdRef.current = null;
      const box = persistentBoxRef.current;
      if (box && box.parentElement) {
        box.parentElement.removeChild(box);
      }
      persistentBoxRef.current = null;
    };
  }, []);

  const ctxValue = useMemo<Glossary3DStageHostContextValue>(
    () => ({ claimStage, updateStage, releaseStage }),
    [claimStage, updateStage, releaseStage]
  );

  return (
    <Glossary3DStageHostContext.Provider value={ctxValue}>
      {children}
      {/* Offscreen parking slot keeps the warm WebGL canvas intact while paused on non-3D pages */}
      <div
        ref={parkingRef}
        aria-hidden="true"
        className="pointer-events-none fixed -top-[9999px] -left-[9999px] h-[360px] w-[640px] overflow-hidden opacity-0"
      />
      {portalBox &&
        stageState &&
        createPortal(
          <Glossary3DCanvas
            term={stageState.term}
            scene={stageState.scene}
            claimId={stageState.claimId}
            paused={stageState.paused}
            replayTrigger={stageState.replayTrigger}
            pitchLabAngle={stageState.pitchLabAngle}
            pitchLabSlowMo={stageState.pitchLabSlowMo}
            statSliders={stageState.statSliders}
            enableWheelZoom={stageState.enableWheelZoom}
          />,
          portalBox
        )}
    </Glossary3DStageHostContext.Provider>
  );
}

/**
 * Low-priority 3D viewport slot: yields to the browser so the term title, one-liner,
 * static diagrams, and explanation paint first, then claims the shared 3D stage.
 */
export function Glossary3DStageSlot(props: Glossary3DStageProps) {
  const {
    term,
    scene,
    replayTrigger,
    pitchLabAngle,
    pitchLabSlowMo,
    statSliders,
    enableWheelZoom,
  } = props;
  const host = useContext(Glossary3DStageHostContext);
  const slotRef = useRef<HTMLDivElement | null>(null);
  const claimIdRef = useRef<number | null>(null);
  const latestPropsRef = useRef(props);
  useLayoutEffect(() => {
    latestPropsRef.current = props;
  });

  const [attachedTermId, setAttachedTermId] = useState<string | null>(null);
  const isAttached = attachedTermId === term.id;

  // Defer 3D stage claiming until after initial text & static layout have painted
  useEffect(() => {
    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    let idleId: number | null = null;
    let timeoutId: number | null = null;

    const claimId = nextClaimSeq++;
    claimIdRef.current = claimId;

    const activate = () => {
      if (cancelled) return;
      if (host && slotRef.current) {
        host.claimStage(claimId, slotRef.current, latestPropsRef.current);
      }
      setAttachedTermId(term.id);
    };

    // Wait 2 animation frames so React commit + browser first paint of text/diagrams completes first
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (cancelled) return;
        const win = window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          cancelIdleCallback?: (id: number) => void;
        };
        if (typeof win.requestIdleCallback === "function") {
          idleId = win.requestIdleCallback(activate, { timeout: 120 });
        } else {
          timeoutId = window.setTimeout(activate, 24);
        }
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      if (idleId !== null) {
        const win = window as Window & { cancelIdleCallback?: (id: number) => void };
        win.cancelIdleCallback?.(idleId);
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      setAttachedTermId(null);
      if (host && claimIdRef.current === claimId) {
        host.releaseStage(claimId);
      }
      if (claimIdRef.current === claimId) {
        claimIdRef.current = null;
      }
    };
  }, [host, term.id]);

  // Synchronously forward interactive updates (replay, case switch, pitch lab, sliders, fullscreen) once attached
  useEffect(() => {
    if (!host || !isAttached || claimIdRef.current === null) return;
    host.updateStage(claimIdRef.current, {
      term,
      scene,
      replayTrigger,
      pitchLabAngle,
      pitchLabSlowMo,
      statSliders,
      enableWheelZoom,
    });
  }, [
    host,
    isAttached,
    term,
    scene,
    replayTrigger,
    pitchLabAngle,
    pitchLabSlowMo,
    statSliders,
    enableWheelZoom,
  ]);

  if (!host) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-sky-50">
        {isAttached ? (
          <Glossary3DCanvas {...props} />
        ) : (
          <BaseballLoading
            visible
            className="z-20 bg-sky-50"
            textClassName="text-[#1D3557]"
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-50">
      {!isAttached && (
        <BaseballLoading
          visible
          className="z-20 bg-sky-50"
          textClassName="text-[#1D3557]"
        />
      )}
      <div ref={slotRef} className="h-full w-full" />
    </div>
  );
}
