import React from 'react';
import { Eye } from 'lucide-react';

export default function BrandLogo({ dark = false, compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
        <Eye className="h-5 w-5" strokeWidth={2.2} />
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-accent" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={`text-base font-extrabold tracking-tight ${dark ? 'text-white' : 'text-navy'}`}>
            CivicEye <span className={dark ? 'text-cyan-400' : 'text-brand'}>AI</span>
          </div>
          <div className={`text-[10px] font-medium uppercase tracking-wider ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            Smart City Platform
          </div>
        </div>
      )}
    </div>
  );
}
