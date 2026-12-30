import { Play, Pause, RotateCcw, Settings, Volume2, VolumeX, Music, Clock, Target, Infinity as InfinityIcon } from 'lucide-react';
import { MODES, SPRINT_DURATION } from './config';
import { formatClock } from './helper';

const MODE_ICONS = {
  untimed: InfinityIcon,
  sprint: Clock,
  weak: Target
};

const NavBar = (
    {
        mode,
        onSelectMode,
        sprintStatus,
        sprintRemaining,
        onStartSprint,
        onPauseSprint,
        onResetSprint,
        audioEnabled,
        onToggleAudio,
        midiStatus,
        onOpenSettings
    }
) => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-700 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
            <Music className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-base sm:text-lg tracking-tight text-slate-900 leading-none">
              Amate
            </h1>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">
              Sight-Reading Studio
            </p>
          </div>
        </div>
        {/* Horizontal Mode Navigation Tabs */}
        <nav
          aria-label="Practice Modes"
          className="order-3 lg:order-2 w-full lg:w-auto flex items-center justify-center bg-slate-100 p-1 rounded-xl border border-slate-200/70"
        >
          {MODES.map((m) => {
            const Icon = MODE_ICONS[m.id];
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMode(m.id)}
                className={`flex-1 lg:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                  active
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </nav>
        {/* Right Controls */}
        <div className="order-2 lg:order-3 flex items-center gap-2">
          {mode === 'sprint' && (
            <div className="flex items-center gap-1.5 bg-indigo-50/90 border border-indigo-200 px-2.5 py-1.5 rounded-xl">
              <span
                className={`font-mono font-extrabold text-sm px-1.5 ${
                  sprintRemaining <= 10 && sprintStatus === 'RUNNING'
                    ? 'text-rose-600 animate-pulse'
                    : 'text-indigo-900'
                }`}
              >
                {formatClock(sprintRemaining)}
              </span>
              {(sprintStatus === 'IDLE' || sprintStatus === 'PAUSED') && (
                <button
                  type="button"
                  onClick={onStartSprint}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition active:scale-95"
                  title={sprintStatus === 'PAUSED' ? 'Resume Sprint' : 'Start Sprint'}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{sprintStatus === 'PAUSED' ? 'Resume' : 'Start'}</span>
                </button>
              )}
              {sprintStatus === 'RUNNING' && (
                <button
                  type="button"
                  onClick={onPauseSprint}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-2xs transition active:scale-95"
                  title="Pause Sprint"
                >
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>Pause</span>
                </button>
              )}
              {sprintStatus !== 'IDLE' && (
                <button
                  type="button"
                  onClick={onResetSprint}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition active:scale-95"
                  title={`Reset Sprint to ${SPRINT_DURATION}s`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}
            </div>
          )}
          {/* MIDI Status Pill */}
          <div
            className={`hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
              midiStatus.connected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
            title="Connect a USB/Bluetooth MIDI keyboard"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                midiStatus.connected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
              }`}
            />
            <span>{midiStatus.label}</span>
          </div>
          {/* Audio Toggle */}
          <button
            type="button"
            onClick={onToggleAudio}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
            title={audioEnabled ? 'Mute Piano Audio' : 'Unmute Piano Audio'}
          >
            {audioEnabled ? (
              <Volume2 className="w-4 h-4 text-indigo-600" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>
          {/* Settings Modal Trigger */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition active:scale-95"
          >
            <Settings className="w-4 h-4" />
            <span>Setup</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default NavBar;