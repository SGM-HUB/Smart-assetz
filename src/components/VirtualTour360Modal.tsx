import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Calendar,
  Compass,
  Eye,
  EyeOff,
  Info,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Listing, VirtualTourHotspot } from '../types/marketplace';
import {
  buildVirtualTourScenes,
  getCompassDirection,
  normalizeAngleDeg,
  projectSphericalHotspot,
} from '../utils/marketplace';
import { useMarketplace } from '../context/MarketplaceContext';

interface VirtualTour360ModalProps {
  listing: Listing;
  isOpen: boolean;
  onClose: () => void;
  onBookInspection?: () => void;
  onChatPartner?: () => void;
  initialSceneId?: string;
}

const MIN_FOV = 54;
const MAX_FOV = 104;
const DEFAULT_FOV = 82;
const MIN_PITCH = -20;
const MAX_PITCH = 20;

export const VirtualTour360Modal: React.FC<VirtualTour360ModalProps> = ({
  listing,
  isOpen,
  onClose,
  onBookInspection,
  onChatPartner,
  initialSceneId,
}) => {
  const { formatPrice } = useMarketplace();
  const scenes = useMemo(() => buildVirtualTourScenes(listing), [listing]);

  const [activeSceneId, setActiveSceneId] = useState<string>(
    () => initialSceneId || scenes[0]?.id || 'scene-0'
  );
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [showHotspots, setShowHotspots] = useState<boolean>(true);
  const [selectedHotspot, setSelectedHotspot] = useState<VirtualTourHotspot | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isSceneSwitching, setIsSceneSwitching] = useState<boolean>(false);
  const [imageReady, setImageReady] = useState<boolean>(false);
  const [hasDragged, setHasDragged] = useState<boolean>(false);
  const [viewState, setViewState] = useState<{ yaw: number; pitch: number; fov: number }>({
    yaw: scenes[0]?.defaultYaw ?? 0,
    pitch: scenes[0]?.defaultPitch ?? 0,
    fov: DEFAULT_FOV,
  });

  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  // Smooth camera refs (for 60fps rAF loop without React re-render overhead per mouse pixel)
  const camRef = useRef({
    yaw: scenes[0]?.defaultYaw ?? 0,
    pitch: scenes[0]?.defaultPitch ?? 0,
    fov: DEFAULT_FOV,
    targetFov: DEFAULT_FOV,
    velYaw: 0,
    velPitch: 0,
  });

  const dragRef = useRef({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
    movedPx: 0,
  });

  const activeScene = useMemo(
    () => scenes.find((s) => s.id === activeSceneId) || scenes[0],
    [scenes, activeSceneId]
  );

  // Reset modal state whenever opened for a listing
  useEffect(() => {
    if (!isOpen) return;
    const startScene =
      scenes.find((s) => s.id === initialSceneId) || scenes[0];
    if (startScene) {
      setActiveSceneId(startScene.id);
      camRef.current = {
        yaw: startScene.defaultYaw ?? 0,
        pitch: startScene.defaultPitch ?? 0,
        fov: DEFAULT_FOV,
        targetFov: DEFAULT_FOV,
        velYaw: 0,
        velPitch: 0,
      };
      setViewState({
        yaw: startScene.defaultYaw ?? 0,
        pitch: startScene.defaultPitch ?? 0,
        fov: DEFAULT_FOV,
      });
    }
    setSelectedHotspot(null);
    setHasDragged(false);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setAutoRotate(!prefersReduced);
  }, [isOpen, initialSceneId, scenes]);

  // Lock body scroll while open
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Listen for fullscreen changes
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, [isOpen]);

  // Switch scene smoothly
  const switchScene = useCallback(
    (sceneId: string) => {
      const target = scenes.find((s) => s.id === sceneId);
      if (!target || target.id === activeSceneId) return;
      setIsSceneSwitching(true);
      setSelectedHotspot(null);
      window.setTimeout(() => {
        setActiveSceneId(target.id);
        camRef.current.yaw = target.defaultYaw ?? 0;
        camRef.current.pitch = target.defaultPitch ?? 0;
        camRef.current.velYaw = 0;
        camRef.current.velPitch = 0;
        setViewState({
          yaw: camRef.current.yaw,
          pitch: camRef.current.pitch,
          fov: camRef.current.fov,
        });
        setIsSceneSwitching(false);
      }, 170);
    },
    [scenes, activeSceneId]
  );

  // Preload active scene image
  useEffect(() => {
    if (!isOpen || !activeScene) return;
    let cancelled = false;
    setImageReady(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled) return;
      loadedImageRef.current = img;
      setImageReady(true);
    };
    img.onerror = () => {
      if (cancelled) return;
      // Fallback to listing primary image if secondary failed
      const fallbackSrc = listing.images[0];
      if (fallbackSrc && fallbackSrc !== activeScene.imageUrl) {
        const fb = new Image();
        fb.onload = () => {
          if (cancelled) return;
          loadedImageRef.current = fb;
          setImageReady(true);
        };
        fb.src = fallbackSrc;
      } else {
        loadedImageRef.current = null;
        setImageReady(true);
      }
    };
    img.src = activeScene.imageUrl;

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeScene, listing.images]);

  // Keyboard navigation + Escape close
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (selectedHotspot) {
          setSelectedHotspot(null);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowLeft') {
        camRef.current.velYaw = -1.6;
        setAutoRotate(false);
      } else if (e.key === 'ArrowRight') {
        camRef.current.velYaw = 1.6;
        setAutoRotate(false);
      } else if (e.key === 'ArrowUp') {
        camRef.current.velPitch = 0.7;
      } else if (e.key === 'ArrowDown') {
        camRef.current.velPitch = -0.7;
      } else if (e.key === '+' || e.key === '=') {
        camRef.current.targetFov = Math.max(MIN_FOV, camRef.current.targetFov - 8);
      } else if (e.key === '-' || e.key === '_') {
        camRef.current.targetFov = Math.min(MAX_FOV, camRef.current.targetFov + 8);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, selectedHotspot]);

  // Main 60fps 360-degree cylindrical panoramic canvas renderer
  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;
    let lastTime = performance.now();
    let lastUiSync = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const cam = camRef.current;

      // Apply auto-orbit gently when idle
      if (autoRotate && !dragRef.current.active && !selectedHotspot) {
        cam.yaw = normalizeAngleDeg(cam.yaw + 6.8 * dt);
      } else if (!dragRef.current.active) {
        // Apply inertial velocity decay
        cam.yaw = normalizeAngleDeg(cam.yaw + cam.velYaw);
        cam.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, cam.pitch + cam.velPitch));
        cam.velYaw *= 0.9;
        cam.velPitch *= 0.88;
        if (Math.abs(cam.velYaw) < 0.01) cam.velYaw = 0;
        if (Math.abs(cam.velPitch) < 0.01) cam.velPitch = 0;
      }

      // Smooth FOV zoom interpolation
      cam.fov += (cam.targetFov - cam.fov) * 0.16;

      // Render panorama onto high-DPI canvas
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (canvas && stage) {
        const rect = stage.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.round(rect.width * dpr));
        const h = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.clearRect(0, 0, w, h);

          const img = loadedImageRef.current;
          if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
            // Cylindrical panoramic mapping with seamless mirrored-tile continuity
            const zoomFactor = DEFAULT_FOV / cam.fov;
            const overscanY = 1.32;
            const drawH = h * overscanY * zoomFactor;
            const aspect = img.naturalWidth / img.naturalHeight;
            const tileW = Math.max(w * 1.15 * zoomFactor, drawH * aspect);

            // Full 360° spans two mirrored tiles (2 * tileW) for zero visible vertical seams
            const cycleW = tileW * 2;
            const yawRatio = (((cam.yaw + 180) % 360) + 360) % 360 / 360;
            const worldX = yawRatio * cycleW;

            // Vertical tilt offset
            const maxPanY = Math.max(0, (drawH - h) / 2);
            const pitchNorm = cam.pitch / MAX_PITCH; // -1 to 1
            const drawY = (h - drawH) / 2 + pitchNorm * maxPanY * 0.88;

            const startTile = Math.floor((worldX - w * 0.5) / tileW) - 1;
            const endTile = Math.ceil((worldX + w * 1.5) / tileW) + 1;

            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            for (let t = startTile; t <= endTile; t++) {
              const screenX = t * tileW - worldX + w * 0.5;
              if (screenX + tileW < -2 || screenX > w + 2) continue;

              const isMirrored = Math.abs(t) % 2 === 1;
              ctx.save();
              if (isMirrored) {
                ctx.translate(screenX + tileW, drawY);
                ctx.scale(-1, 1);
                ctx.drawImage(img, 0, 0, tileW + 1.5, drawH);
              } else {
                ctx.drawImage(img, screenX, drawY, tileW + 1.5, drawH);
              }
              ctx.restore();
            }

            // Subtle cinema edge vignette for HUD readability
            const grad = ctx.createRadialGradient(
              w * 0.5,
              h * 0.5,
              Math.min(w, h) * 0.32,
              w * 0.5,
              h * 0.5,
              Math.max(w, h) * 0.72
            );
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(1, 'rgba(12, 4, 24, 0.42)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
          } else {
            // Deep royal purple placeholder gradient while loading
            const bg = ctx.createLinearGradient(0, 0, w, h);
            bg.addColorStop(0, '#1C0636');
            bg.addColorStop(0.5, '#3E0A6E');
            bg.addColorStop(1, '#120324');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, w, h);
          }
          ctx.restore();
        }
      }

      // Sync lightweight React state for hotspots + compass (~30fps max to keep DOM crisp)
      if (now - lastUiSync > 32) {
        lastUiSync = now;
        setViewState((prev) => {
          if (
            Math.abs(prev.yaw - cam.yaw) < 0.08 &&
            Math.abs(prev.pitch - cam.pitch) < 0.08 &&
            Math.abs(prev.fov - cam.fov) < 0.08
          ) {
            return prev;
          }
          return { yaw: cam.yaw, pitch: cam.pitch, fov: cam.fov };
        });
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [isOpen, autoRotate, selectedHotspot]);

  // Pointer drag handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastX: e.clientX,
      lastY: e.clientY,
      movedPx: 0,
    };
    camRef.current.velYaw = 0;
    camRef.current.velPitch = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    dragRef.current.movedPx += Math.abs(dx) + Math.abs(dy);

    if (dragRef.current.movedPx > 8) {
      if (!hasDragged) setHasDragged(true);
      if (autoRotate) setAutoRotate(false);
    }

    const sensitivity = (camRef.current.fov / DEFAULT_FOV) * 0.22;
    const dYaw = -dx * sensitivity;
    const dPitch = dy * sensitivity * 0.65;

    camRef.current.yaw = normalizeAngleDeg(camRef.current.yaw + dYaw);
    camRef.current.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, camRef.current.pitch + dPitch));
    camRef.current.velYaw = dYaw * 0.65;
    camRef.current.velPitch = dPitch * 0.55;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 5 : -5;
    camRef.current.targetFov = Math.max(
      MIN_FOV,
      Math.min(MAX_FOV, camRef.current.targetFov + delta)
    );
  };

  const handleZoom = (deltaFov: number) => {
    camRef.current.targetFov = Math.max(
      MIN_FOV,
      Math.min(MAX_FOV, camRef.current.targetFov + deltaFov)
    );
  };

  const handleResetView = () => {
    camRef.current.yaw = activeScene?.defaultYaw ?? 0;
    camRef.current.pitch = activeScene?.defaultPitch ?? 0;
    camRef.current.targetFov = DEFAULT_FOV;
    camRef.current.velYaw = 0;
    camRef.current.velPitch = 0;
    setSelectedHotspot(null);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && modalContainerRef.current) {
        await modalContainerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if fullscreen API blocked by iframe policy
    }
  };

  if (!isOpen || typeof document === 'undefined' || !activeScene) return null;

  const compass = getCompassDirection(viewState.yaw);
  const zoomPercent = Math.round(((MAX_FOV - viewState.fov) / (MAX_FOV - MIN_FOV)) * 100 + 100);

  return createPortal(
    <div
      ref={modalContainerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`360-degree virtual tour of ${listing.title}`}
      className="fixed inset-0 z-[130] flex flex-col bg-[#0D031A] text-white select-none"
    >
      {/* Top Bar HUD */}
      <header className="relative z-20 flex items-center justify-between gap-3 border-b border-white/10 bg-[#180530]/90 px-3.5 py-2.5 backdrop-blur-md sm:px-5 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3E0A6E] to-[#6B1FA2] px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-white ring-1 ring-[#F5A800]/55">
            <Compass className="h-3.5 w-3.5 text-[#F5A800]" />
            <span>360° TOUR</span>
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-bold text-white sm:text-base">
              {listing.title}
            </h2>
            <p className="flex items-center gap-1.5 truncate text-[11px] text-purple-100/75">
              <MapPin className="h-3 w-3 shrink-0 text-[#F5A800]" />
              <span className="truncate">
                {listing.location.neighbourhood}, {listing.location.city}
              </span>
              <span className="hidden sm:inline text-white/35">·</span>
              <span className="hidden sm:inline font-semibold text-[#F5A800] tabular-nums">
                {formatPrice(listing.price)} {listing.priceUnit}
              </span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Live Compass Heading */}
          <div
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-[11px] font-semibold text-purple-100 tabular-nums"
            title="Live 360-degree viewing compass"
          >
            <Compass
              className="h-3.5 w-3.5 text-[#F5A800] transition-transform duration-100"
              style={{ transform: `rotate(${-compass.degrees}deg)` }}
            />
            <span>{compass.cardinal}</span>
            <span className="font-mono text-white/75">
              {String(compass.degrees).padStart(3, '0')}°
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white transition hover:bg-white/15"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close 360 virtual tour"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-[#F5A800] hover:text-[#180530]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Interactive 360° Panoramic Viewport */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className="relative flex-1 overflow-hidden touch-none cursor-grab active:cursor-grabbing"
      >
        <canvas
          ref={canvasRef}
          className={`h-full w-full block transition-opacity duration-200 ${
            isSceneSwitching || !imageReady ? 'opacity-40' : 'opacity-100'
          }`}
        />

        {/* Loading indicator */}
        {!imageReady && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="rounded-xl border border-white/15 bg-[#180530]/90 px-4 py-2.5 text-xs font-semibold text-purple-100 shadow-xl backdrop-blur-md">
              Rendering 360° panorama...
            </div>
          </div>
        )}

        {/* Active Scene Caption (Top-Left inside viewport) */}
        <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-xs sm:top-4 sm:left-4 sm:max-w-sm">
          <div className="rounded-xl border border-white/15 bg-[#16042B]/80 px-3.5 py-2.5 backdrop-blur-md">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-[#F5A800]">
              <span>{activeScene.roomTag}</span>
              {activeScene.dimensionsLabel && (
                <>
                  <span className="text-white/35">·</span>
                  <span className="text-purple-100/90">{activeScene.dimensionsLabel}</span>
                </>
              )}
            </div>
            <div className="mt-0.5 font-display text-sm font-bold text-white">
              {activeScene.title}
            </div>
            <p className="mt-0.5 hidden sm:block text-[11px] leading-snug text-purple-100/80">
              {activeScene.description}
            </p>
          </div>
        </div>

        {/* Drag-to-Look Hint (disappears once user drags) */}
        {!hasDragged && (
          <div className="pointer-events-none absolute top-3 right-3 z-10 sm:top-4 sm:right-4">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F5A800]/40 bg-[#16042B]/80 px-3 py-1.5 text-[11px] font-semibold text-amber-200 backdrop-blur-md">
              <MoveHorizontal className="h-3.5 w-3.5 text-[#F5A800]" />
              <span>Drag to look 360°</span>
            </div>
          </div>
        )}

        {/* 3D Spherical Interactive Hotspots */}
        {showHotspots &&
          activeScene.hotspots.map((hotspot) => {
            const proj = projectSphericalHotspot(
              hotspot.yaw,
              hotspot.pitch,
              viewState.yaw,
              viewState.pitch,
              viewState.fov
            );
            if (!proj.visible) return null;

            const isNav = hotspot.kind === 'navigation';
            const isVerify = hotspot.kind === 'verification';
            const isSelected = selectedHotspot?.id === hotspot.id;

            return (
              <button
                key={hotspot.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isNav && hotspot.targetSceneId) {
                    switchScene(hotspot.targetSceneId);
                  } else {
                    setSelectedHotspot((prev) => (prev?.id === hotspot.id ? null : hotspot));
                  }
                }}
                style={{
                  left: `${proj.xPct}%`,
                  top: `${proj.yPct}%`,
                  opacity: proj.edgeOpacity,
                }}
                className="group absolute z-10 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 focus-visible:outline-none"
              >
                <span
                  className={`relative flex h-9 w-9 items-center justify-center rounded-full shadow-lg ring-2 transition-transform duration-150 group-hover:scale-110 ${
                    isNav
                      ? 'bg-[#F5A800] text-[#1C0636] ring-white/90'
                      : isVerify
                      ? 'bg-[#059669] text-white ring-emerald-200/90'
                      : 'bg-[#3E0A6E] text-[#F5A800] ring-[#F5A800]/80'
                  } ${isSelected ? 'scale-115' : ''}`}
                >
                  <span
                    className={`pointer-events-none absolute inset-0 rounded-full animate-ping opacity-35 ${
                      isNav ? 'bg-[#F5A800]' : isVerify ? 'bg-emerald-400' : 'bg-purple-400'
                    }`}
                  />
                  {isNav ? (
                    <ArrowRight className="relative h-4 w-4" />
                  ) : isVerify ? (
                    <ShieldCheck className="relative h-4 w-4" />
                  ) : (
                    <Sparkles className="relative h-4 w-4" />
                  )}
                </span>

                <span className="hidden sm:inline-flex max-w-[190px] truncate rounded-lg border border-white/20 bg-[#140426]/90 px-2.5 py-1 text-[11px] font-bold text-white shadow-md backdrop-blur-md">
                  {hotspot.label}
                </span>
              </button>
            );
          })}

        {/* Active Hotspot Detail Popover Card */}
        {selectedHotspot && (
          <div className="absolute bottom-4 left-1/2 z-20 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-2xl border border-[#F5A800]/40 bg-[#17052E]/95 p-4 shadow-2xl backdrop-blur-md">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    selectedHotspot.kind === 'verification'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-[#F5A800]/20 text-[#F5A800]'
                  }`}
                >
                  {selectedHotspot.kind === 'verification' ? (
                    <ShieldCheck className="h-4 w-4" />
                  ) : (
                    <Info className="h-4 w-4" />
                  )}
                </span>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#F5A800]">
                    {selectedHotspot.kind === 'verification'
                      ? 'SMART ASSETZ Anti-Scam Proof'
                      : 'Property Highlight'}
                  </div>
                  <h3 className="font-display text-sm font-bold text-white">
                    {selectedHotspot.label}
                  </h3>
                  {selectedHotspot.detail && (
                    <p className="mt-1 text-xs leading-relaxed text-purple-100/85">
                      {selectedHotspot.detail}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHotspot(null)}
                aria-label="Dismiss highlight"
                className="rounded-lg p-1 text-purple-200/75 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Right-Side Compact Viewer Control Dock */}
        <div className="absolute right-3 bottom-4 z-10 flex flex-col gap-1.5 sm:right-4">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            aria-label={autoRotate ? 'Pause 360 auto-orbit' : 'Start 360 auto-orbit'}
            title={autoRotate ? 'Pause Orbit' : 'Auto-Orbit 360°'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-md transition ${
              autoRotate
                ? 'border-[#F5A800] bg-[#F5A800] text-[#180530]'
                : 'border-white/20 bg-[#16042B]/80 text-white hover:bg-white/20'
            }`}
          >
            {autoRotate ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => handleZoom(-10)}
            aria-label="Zoom in"
            title={`Zoom in (${zoomPercent}%)`}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-[#16042B]/80 text-white backdrop-blur-md transition hover:bg-white/20"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => handleZoom(10)}
            aria-label="Zoom out"
            title={`Zoom out (${zoomPercent}%)`}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-[#16042B]/80 text-white backdrop-blur-md transition hover:bg-white/20"
          >
            <ZoomOut className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowHotspots((v) => !v)}
            aria-label={showHotspots ? 'Hide room hotspots' : 'Show room hotspots'}
            title={showHotspots ? 'Hide Hotspots' : 'Show Hotspots'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-md transition ${
              showHotspots
                ? 'border-white/25 bg-[#3E0A6E]/90 text-[#F5A800]'
                : 'border-white/20 bg-[#16042B]/80 text-white/70 hover:bg-white/20'
            }`}
          >
            {showHotspots ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset 360 camera view"
            title="Reset View"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-[#16042B]/80 text-white backdrop-blur-md transition hover:bg-white/20"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Room Switcher Strip & Direct Booking CTAs */}
      <footer className="relative z-20 border-t border-white/10 bg-[#16042B]/95 px-3.5 py-3 backdrop-blur-md sm:px-5">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Scene Thumbnails */}
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {scenes.map((scene, idx) => {
              const active = scene.id === activeScene.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => switchScene(scene.id)}
                  className={`group flex shrink-0 items-center gap-2.5 rounded-xl border p-1.5 pr-3 text-left transition ${
                    active
                      ? 'border-[#F5A800] bg-[#3E0A6E]/80 shadow-md'
                      : 'border-white/15 bg-white/5 hover:border-white/35 hover:bg-white/10'
                  }`}
                >
                  <div className="relative h-11 w-16 overflow-hidden rounded-lg bg-black/40 shrink-0">
                    <img
                      src={scene.imageUrl}
                      alt={scene.title}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[9px] font-bold text-[#F5A800] tabular-nums">
                      0{idx + 1}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#F5A800]">
                      {scene.roomTag}
                    </div>
                    <div className="max-w-[130px] truncate text-xs font-semibold text-white">
                      {scene.title}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Action Buttons */}
          {(onBookInspection || onChatPartner) && (
            <div className="flex shrink-0 items-center gap-2">
              {onChatPartner && (
                <button
                  type="button"
                  onClick={onChatPartner}
                  className="inline-flex h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20 whitespace-nowrap"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#F5A800]" />
                  <span>Chat Host</span>
                </button>
              )}
              {onBookInspection && (
                <button
                  type="button"
                  onClick={onBookInspection}
                  className="inline-flex h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-[#F5A800] px-4 text-xs font-extrabold text-[#180530] shadow-lg transition hover:brightness-110 whitespace-nowrap"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Book Live Inspection</span>
                </button>
              )}
            </div>
          )}
        </div>
      </footer>
    </div>,
    document.body
  );
};
