import React from 'react';
import { Maximize2 } from 'lucide-react';

interface FullscreenHintProps {
  visible: boolean;
}

export const FullscreenHint: React.FC<FullscreenHintProps> = ({ visible }) => {
  return (
    <div
      aria-live="polite"
      className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none select-none transition-all duration-300 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
      }`}
    >
      <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/90 dark:bg-slate-800/95 text-white text-xs font-medium shadow-lg border border-slate-700/80 backdrop-blur-sm">
        <Maximize2 className="w-3.5 h-3.5 text-indigo-400" />
        <span>
          Press <kbd className="px-1.5 py-0.5 mx-0.5 rounded bg-slate-700 font-mono text-[11px]">F11</kbd> to exit fullscreen
        </span>
      </div>
    </div>
  );
};
