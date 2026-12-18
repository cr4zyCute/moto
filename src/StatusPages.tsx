import React from 'react';
import { SteeringWheelLoader } from './SteeringWheelLoader';

interface NotFoundPageProps {
  siteName?: string;
  logoUrl?: string;
  requestedPath: string;
  onGoHome: () => void;
  onBrowseCatalog: () => void;
  onGoBack: () => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({
  siteName = 'JMC CARMOTO',
  logoUrl = '/uploads/jmc-carmoto-logo.png',
  requestedPath,
  onGoHome,
  onBrowseCatalog,
  onGoBack,
}) => {
  return (
    <div className="min-h-[100dvh] w-full bg-[#0E0E10] text-white flex flex-col justify-between p-4 sm:p-6 carbon-speed-banner">
      {/* Top Bar */}
      <div className="max-w-[1200px] w-full mx-auto flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 group cursor-pointer"
        >
          <img
            src={logoUrl}
            alt={`${siteName} Logo`}
            className="w-9 h-9 rounded-full object-cover border border-white/25 bg-white shrink-0"
          />
          <span className="bg-primary-container text-white font-anton text-base sm:text-lg px-2.5 py-0.5 tracking-wider uppercase">
            {siteName}
          </span>
        </button>

        <button
          type="button"
          onClick={onGoHome}
          className="px-3.5 py-2 bg-white/10 hover:bg-primary-container border border-white/20 text-white font-space text-[10.5px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
        >
          ← BACK TO HOME
        </button>
      </div>

      {/* Main 404 Motorsport Card */}
      <div className="w-full max-w-[560px] mx-auto my-8 bg-[#141417] border-2 border-white/20 shadow-[8px_8px_0px_#DC2626] overflow-hidden">
        <div className="h-1.5 bg-primary-container w-full" />

        <div className="p-6 sm:p-8 text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary-container/20 border border-primary-container/60 text-red-300 font-space text-[10px] font-extrabold uppercase tracking-[0.2em]">
            <span className="material-symbols-outlined text-[15px] text-primary-container">
              wrong_location
            </span>
            <span>ERROR 404 • ROUTE NOT FOUND</span>
          </div>

          <div className="relative flex items-center justify-center py-1">
            <span
              className="font-anton text-[88px] sm:text-[116px] leading-none tracking-wider text-white select-none"
              style={{ textShadow: '5px 5px 0px #DC2626' }}
            >
              404
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="font-anton text-[26px] sm:text-[32px] uppercase tracking-wide text-white leading-tight">
              WRONG TURN — PAGE NOT FOUND
            </h1>
            <p className="font-hanken text-[13.5px] sm:text-[14px] text-[#A1A1AA] leading-relaxed max-w-md mx-auto">
              The page or vehicle listing you&apos;re looking for doesn&apos;t exist, was moved, or
              may have been sold out from the showroom.
            </p>
          </div>

          {requestedPath && (
            <div className="px-3.5 py-2 bg-[#0E0E10] border border-white/15 font-mono text-[11.5px] text-[#D4D4D8] truncate">
              <span className="text-[#71717A] mr-2">PATH:</span>
              {requestedPath}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={onGoHome}
              className="h-11 px-4 bg-primary-container hover:bg-[#B91C1C] text-white font-space font-extrabold text-[11.5px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">home</span>
              <span>BACK TO SHOWROOM</span>
            </button>
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="h-11 px-4 bg-white hover:bg-[#E4E4E7] text-[#111111] font-space font-extrabold text-[11.5px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">two_wheeler</span>
              <span>BROWSE VEHICLES</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onGoBack}
            className="inline-flex items-center gap-1.5 font-space text-[10.5px] font-bold uppercase tracking-wider text-[#A1A1AA] hover:text-white transition-colors cursor-pointer pt-1"
          >
            <span className="material-symbols-outlined text-[15px]">arrow_back</span>
            <span>GO BACK TO PREVIOUS PAGE</span>
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center font-space text-[10px] text-[#71717A] uppercase tracking-widest">
        © {siteName.toUpperCase()} • SHOWROOM NAVIGATION
      </div>
    </div>
  );
};

interface LostConnectionPageProps {
  siteName?: string;
  logoUrl?: string;
  isRetrying: boolean;
  reason?: 'offline' | 'server';
  onRetry: () => void;
  onReload: () => void;
}

export const LostConnectionPage: React.FC<LostConnectionPageProps> = ({
  siteName = 'JMC CARMOTO',
  logoUrl = '/uploads/jmc-carmoto-logo.png',
  isRetrying,
  reason = 'offline',
  onRetry,
  onReload,
}) => {
  return (
    <div className="fixed inset-0 z-[200] min-h-[100dvh] w-full bg-[#0E0E10] text-white flex flex-col justify-between p-4 sm:p-6 overflow-y-auto carbon-speed-banner">
      {/* Top Brand Strip */}
      <div className="max-w-[1200px] w-full mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <img
            src={logoUrl}
            alt={`${siteName} Logo`}
            className="w-9 h-9 rounded-full object-cover border border-white/25 bg-white shrink-0"
          />
          <span className="bg-primary-container text-white font-anton text-base sm:text-lg px-2.5 py-0.5 tracking-wider uppercase">
            {siteName}
          </span>
        </div>

        <span className="inline-flex items-center gap-2 px-3 py-1 bg-[#141417] border border-white/15 font-space text-[10px] font-bold uppercase tracking-wider text-[#D4D4D8]">
          <span
            className={`w-2 h-2 rounded-full ${
              isRetrying ? 'bg-amber-400 animate-ping' : 'bg-primary-container animate-pulse'
            }`}
          />
          <span>{isRetrying ? 'RECONNECTING...' : 'OFFLINE'}</span>
        </span>
      </div>

      {/* Main Lost Connection Card */}
      <div className="w-full max-w-[520px] mx-auto my-8 bg-[#141417] border-2 border-white/20 shadow-[8px_8px_0px_#DC2626] overflow-hidden">
        <div className="h-1.5 bg-primary-container w-full" />

        <div className="p-6 sm:p-8 text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary-container/20 border border-primary-container/60 text-red-300 font-space text-[10px] font-extrabold uppercase tracking-[0.2em]">
            <span className="material-symbols-outlined text-[15px] text-primary-container">
              wifi_off
            </span>
            <span>
              {reason === 'server' ? 'SERVER UNREACHABLE' : 'SIGNAL LOST • NO INTERNET CONNECTION'}
            </span>
          </div>

          <div className="flex items-center justify-center py-2">
            {isRetrying ? (
              <SteeringWheelLoader size={110} label="CHECKING CONNECTION..." />
            ) : (
              <div className="w-24 h-24 rounded-full bg-[#0E0E10] border-2 border-primary-container/70 flex items-center justify-center shadow-[0_0_32px_rgba(220,38,38,0.25)]">
                <span className="material-symbols-outlined text-[46px] text-primary-container">
                  cloud_off
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h1 className="font-anton text-[28px] sm:text-[34px] uppercase tracking-wide text-white leading-tight">
              CONNECTION LOST
            </h1>
            <p className="font-hanken text-[13.5px] sm:text-[14px] text-[#A1A1AA] leading-relaxed max-w-md mx-auto">
              {reason === 'server'
                ? 'We could not reach the JMC CarMoto showroom server right now. Please check your connection and try again.'
                : 'Your device appears to be offline. We will automatically restore your showroom session as soon as your connection returns.'}
            </p>
          </div>

          <div className="p-3.5 bg-[#0E0E10] border border-white/10 text-left space-y-1.5 font-hanken text-[12px] text-[#D4D4D8]">
            <div className="font-space text-[9.5px] font-extrabold uppercase tracking-wider text-[#A1A1AA] mb-1">
              QUICK TROUBLESHOOTING
            </div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[15px] text-primary-container">
                wifi
              </span>
              <span>Check that Wi-Fi or mobile data is turned on.</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[15px] text-primary-container">
                airplanemode_inactive
              </span>
              <span>Make sure Airplane Mode is disabled.</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[15px] text-primary-container">
                sync
              </span>
              <span>Click Retry below once your signal is back.</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={isRetrying}
              onClick={onRetry}
              className="h-11 px-4 bg-primary-container hover:bg-[#B91C1C] disabled:opacity-60 text-white font-space font-extrabold text-[11.5px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">refresh</span>
              <span>{isRetrying ? 'CHECKING...' : 'RETRY CONNECTION'}</span>
            </button>
            <button
              type="button"
              onClick={onReload}
              className="h-11 px-4 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-space font-extrabold text-[11.5px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">restart_alt</span>
              <span>RELOAD PAGE</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center font-space text-[10px] text-[#71717A] uppercase tracking-widest">
        © {siteName.toUpperCase()} • AUTO-RECONNECT READY
      </div>
    </div>
  );
};
