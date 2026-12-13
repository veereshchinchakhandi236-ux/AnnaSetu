import React, { useState } from 'react';
import {
  Navigation,
  MapPin,
  Clock,
  Route,
  CornerUpLeft,
  CornerUpRight,
  ArrowUp,
  Flag,
  RotateCw,
  X,
  AlertTriangle,
  LocateFixed,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Loader2,
  Play,
  Square,
} from 'lucide-react';
import {
  ActiveNavigationProgress,
  ComputedNavRoute,
  formatDurationMins,
  formatNavDistance,
  NavigationPoint,
} from '../../services/navigationService';

interface NavigationPanelProps {
  origin: NavigationPoint | null;
  destination: NavigationPoint | null;
  routes: ComputedNavRoute[];
  selectedRouteIndex: number;
  isRouting: boolean;
  routingError: string | null;
  isNavigating: boolean;
  navProgress: ActiveNavigationProgress | null;
  onSelectRouteIndex: (idx: number) => void;
  onStartNavigation: () => void;
  onEndNavigation: () => void;
  onClearDestination: () => void;
  onUseCurrentGpsAsOrigin: () => void;
  onRecenterGps?: () => void;
}

export function ManeuverIcon({
  type,
  modifier,
  className = 'w-6 h-6',
}: {
  type?: string;
  modifier?: string;
  className?: string;
}) {
  const mod = (modifier || '').toLowerCase();
  const tp = (type || '').toLowerCase();
  if (tp === 'destinationreached') return <Flag className={className} />;
  if (tp.includes('roundabout') || tp.includes('rotary')) return <RotateCw className={className} />;
  if (mod.includes('left')) return <CornerUpLeft className={className} />;
  if (mod.includes('right')) return <CornerUpRight className={className} />;
  return <ArrowUp className={className} />;
}

export const NavigationPanel: React.FC<NavigationPanelProps> = ({
  origin,
  destination,
  routes,
  selectedRouteIndex,
  isRouting,
  routingError,
  isNavigating,
  navProgress,
  onSelectRouteIndex,
  onStartNavigation,
  onEndNavigation,
  onClearDestination,
  onUseCurrentGpsAsOrigin,
  onRecenterGps,
}) => {
  const [stepsExpanded, setStepsExpanded] = useState<boolean>(true);
  const activeRoute = routes[selectedRouteIndex] || routes[0] || null;

  if (!destination && !activeRoute && !isRouting && !routingError) {
    return null;
  }

  return (
    <div className="bg-white dark:bg-dark-card rounded-2xl shadow-elevated dark:shadow-dark-elevated border border-[#17243A]/15 dark:border-dark-border overflow-hidden transition-colors">
      {/* Header Strip */}
      <div
        className={`p-4 sm:p-5 text-white flex flex-wrap items-center justify-between gap-3 ${
          isNavigating
            ? 'bg-gradient-to-r from-[#0F766E] to-[#17243A]'
            : 'bg-gradient-to-r from-[#17243A] to-[#1E3A8A]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-white/15 backdrop-blur-sm shrink-0">
            <Navigation className="w-5 h-5 text-accent" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">
              {isNavigating ? 'Live Turn-by-Turn Navigation Active' : 'Google Maps-Style Road Navigation'}
            </p>
            <h3 className="font-bold text-base sm:text-lg truncate">
              {destination ? `To: ${destination.name}` : 'Select Destination'}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isNavigating ? (
            <>
              <button
                type="button"
                onClick={onStartNavigation}
                disabled={!activeRoute || isRouting}
                className="px-4 py-2 rounded-xl bg-emerald hover:bg-emerald-dark disabled:opacity-50 text-white font-bold text-xs shadow-md flex items-center gap-1.5 transition-all"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Navigation</span>
              </button>
              <button
                type="button"
                onClick={onClearDestination}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Close Directions"
                aria-label="Close Directions"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              {onRecenterGps && (
                <button
                  type="button"
                  onClick={onRecenterGps}
                  className="px-3 py-2 rounded-xl bg-sky-500/25 hover:bg-sky-500/40 border border-sky-300/30 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>Recenter</span>
                </button>
              )}
              <button
                type="button"
                onClick={onEndNavigation}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md flex items-center gap-1.5"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>End Navigation</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 sm:p-5 space-y-4">
        {/* Origin & Destination Breadcrumb */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-surface dark:bg-dark-elevated p-3.5 rounded-xl border border-gray-200/70 dark:border-dark-border">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                A
              </span>
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-bold text-charcoal/50 dark:text-dark-muted block">
                  Starting Point
                </span>
                <p className="font-bold text-primary dark:text-dark-text truncate">
                  {origin ? origin.name : 'Detecting Your GPS Location...'}
                </p>
                {origin && (
                  <p className="text-[10px] font-mono text-charcoal/60 dark:text-dark-muted">
                    {origin.latitude.toFixed(4)}°N, {origin.longitude.toFixed(4)}°E
                  </p>
                )}
              </div>
            </div>
            {!isNavigating && (
              <button
                type="button"
                onClick={onUseCurrentGpsAsOrigin}
                className="px-2.5 py-1 rounded-lg bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 font-bold text-[11px] hover:bg-sky-200 shrink-0"
              >
                Use GPS
              </button>
            )}
          </div>

          <div className="flex items-start gap-2 min-w-0 border-t sm:border-t-0 sm:border-l border-gray-200 dark:border-dark-border pt-2 sm:pt-0 sm:pl-3">
            <span className="w-5 h-5 rounded-full bg-red-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
              B
            </span>
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold text-charcoal/50 dark:text-dark-muted block">
                Destination
              </span>
              <p className="font-bold text-primary dark:text-dark-text truncate">
                {destination?.name || '—'}
              </p>
              {destination?.address && (
                <p className="text-[11px] text-charcoal/65 dark:text-dark-muted truncate">
                  {destination.address}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Loading / Routing Errors */}
        {isRouting && (
          <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 flex items-center gap-3 text-xs text-blue-800 dark:text-blue-200 font-semibold">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Calculating real road route via OSRM &amp; Leaflet Routing Machine...</span>
          </div>
        )}

        {routingError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Routing Service Unavailable</p>
              <p className="mt-0.5">{routingError}</p>
            </div>
          </div>
        )}

        {/* Active Navigation Hero Turn Card */}
        {isNavigating && navProgress && (
          <div className="space-y-3">
            {navProgress.arrived ? (
              <div className="p-4 rounded-2xl bg-emerald text-white flex items-center justify-between gap-3 shadow-md">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-8 h-8 shrink-0" />
                  <div>
                    <p className="text-xs uppercase font-bold tracking-wider opacity-90">Arrival Confirmed</p>
                    <p className="text-base font-extrabold">
                      You have reached {destination?.name || 'your destination'}!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onEndNavigation}
                  className="px-3.5 py-2 rounded-xl bg-white text-emerald font-bold text-xs"
                >
                  Finish
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#0F766E] text-white shadow-md flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ManeuverIcon
                    type={navProgress.nextStep?.type || navProgress.currentStep?.type}
                    modifier={navProgress.nextStep?.modifier || navProgress.currentStep?.modifier}
                    className="w-7 h-7"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-teal-100 font-bold">
                    <span>In {formatNavDistance(navProgress.distanceToNextTurnMeters)}</span>
                    {(navProgress.nextStep?.road || navProgress.currentStep?.road) && (
                      <span>• {navProgress.nextStep?.road || navProgress.currentStep?.road}</span>
                    )}
                  </div>
                  <p className="text-sm sm:text-base font-extrabold leading-snug mt-0.5">
                    {navProgress.nextStep?.text || navProgress.currentStep?.text || 'Proceed along route'}
                  </p>
                </div>
              </div>
            )}

            {navProgress.isOffRoute && (
              <div className="px-3.5 py-2 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs font-bold flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>
                  Deviation detected ({navProgress.distanceFromRouteMeters} m off route) — recalculating driving route...
                </span>
              </div>
            )}
          </div>
        )}

        {/* Distance, Estimated Time & ETA Cards */}
        {activeRoute && (
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 sm:p-4 rounded-xl bg-surface dark:bg-dark-elevated border border-gray-200/70 dark:border-dark-border">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-charcoal/60 dark:text-dark-muted">
                <Route className="w-3.5 h-3.5 text-blue-600" />
                <span>{isNavigating ? 'Remaining Distance' : 'Total Distance'}</span>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-primary dark:text-dark-text font-serif mt-1">
                {isNavigating && navProgress
                  ? `${navProgress.remainingDistanceKm} km`
                  : `${activeRoute.totalDistanceKm} km`}
              </p>
            </div>

            <div className="p-3 sm:p-4 rounded-xl bg-surface dark:bg-dark-elevated border border-gray-200/70 dark:border-dark-border">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-charcoal/60 dark:text-dark-muted">
                <Clock className="w-3.5 h-3.5 text-secondary" />
                <span>{isNavigating ? 'Time Remaining' : 'Estimated Time'}</span>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-secondary font-serif mt-1">
                {isNavigating && navProgress
                  ? `${navProgress.remainingDurationMins} min`
                  : formatDurationMins(activeRoute.totalDurationSeconds)}
              </p>
            </div>

            <div className="p-3 sm:p-4 rounded-xl bg-surface dark:bg-dark-elevated border border-gray-200/70 dark:border-dark-border">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-charcoal/60 dark:text-dark-muted">
                <MapPin className="w-3.5 h-3.5 text-emerald" />
                <span>Estimated Arrival</span>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-emerald font-serif mt-1">
                {isNavigating && navProgress
                  ? navProgress.estimatedArrivalTime
                  : new Date(Date.now() + activeRoute.totalDurationSeconds * 1000).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
              </p>
            </div>
          </div>
        )}

        {/* Alternative Routes Selector */}
        {routes.length > 1 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-charcoal/60 dark:text-dark-muted">
              Available Driving Routes ({routes.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {routes.map((rt, idx) => {
                const selected = idx === selectedRouteIndex;
                return (
                  <button
                    type="button"
                    key={`route-choice-${idx}`}
                    onClick={() => onSelectRouteIndex(idx)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all text-left ${
                      selected
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-surface dark:bg-dark-elevated text-charcoal dark:text-dark-text border-gray-200 dark:border-dark-border hover:border-blue-400'
                    }`}
                  >
                    <div>{idx === 0 ? 'Fastest Route' : `Alternative ${idx}`}</div>
                    <div className={`text-[11px] ${selected ? 'text-blue-100' : 'text-charcoal/65 dark:text-dark-muted'}`}>
                      {rt.totalDistanceKm} km • {formatDurationMins(rt.totalDurationSeconds)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Turn-by-Turn Instructions List */}
        {activeRoute && activeRoute.steps.length > 0 && (
          <div className="border border-gray-200/80 dark:border-dark-border rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setStepsExpanded((prev) => !prev)}
              className="w-full px-4 py-2.5 bg-surface dark:bg-dark-elevated flex items-center justify-between text-xs font-bold text-primary dark:text-dark-text"
            >
              <span>Turn-by-Turn Driving Directions ({activeRoute.steps.length} steps)</span>
              {stepsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {stepsExpanded && (
              <ol className="max-h-60 overflow-y-auto divide-y divide-gray-100 dark:divide-dark-border bg-white dark:bg-dark-card">
                {activeRoute.steps.map((step, sIdx) => {
                  const isCurrent = isNavigating && navProgress?.currentStepIndex === sIdx;
                  const isCompleted = isNavigating && (navProgress?.currentStepIndex || 0) > sIdx;
                  return (
                    <li
                      key={`step-${sIdx}`}
                      className={`px-4 py-2.5 flex items-start gap-3 text-xs ${
                        isCurrent
                          ? 'bg-blue-50 dark:bg-blue-950/30 border-l-4 border-l-blue-600'
                          : isCompleted
                          ? 'opacity-55'
                          : ''
                      }`}
                    >
                      <div
                        className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                          isCurrent
                            ? 'bg-blue-600 text-white'
                            : 'bg-surface dark:bg-dark-elevated text-primary dark:text-dark-text'
                        }`}
                      >
                        <ManeuverIcon type={step.type} modifier={step.modifier} className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-primary dark:text-dark-text">{step.text}</p>
                        {step.road && (
                          <p className="text-[11px] text-charcoal/60 dark:text-dark-muted truncate">
                            {step.road}
                          </p>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-charcoal/60 dark:text-dark-muted shrink-0">
                        {formatNavDistance(step.distanceMeters)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
