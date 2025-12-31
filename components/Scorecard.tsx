import React from 'react';
import { MARSContext } from '../types';

interface Props {
  data: MARSContext;
}

const Scorecard: React.FC<Props> = ({ data }) => {
  const { context, events } = data;
  
  // Extract Action Date from events (Label: 'Action Taken')
  const actionDate = events.find(e => e.label === 'Action Taken')?.date || 'Unknown';

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 mb-6 relative overflow-hidden flex flex-col lg:flex-row min-h-[160px]">
      
      {/* 1. Left: Identity Block (The "Seal") */}
      <div className="flex-none p-6 lg:w-72 border-b lg:border-b-0 lg:border-r border-slate-100 bg-slate-50/50 flex flex-col justify-center relative">
         <div className="absolute top-0 left-0 w-1 h-full bg-indigo-600"></div>
         <div className="mb-2">
             <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                Parent ASIN Identifier
             </span>
         </div>
         <h1 className="text-4xl font-black text-slate-800 tracking-tighter mb-4">
            {context.asin}
         </h1>
         <div className="flex items-center gap-3 bg-white border border-slate-200 px-3 py-2 rounded-lg shadow-sm w-fit">
            <div className="p-1.5 bg-indigo-50 rounded text-indigo-600">
               <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            </div>
            <div className="flex flex-col">
                <span className="text-[10px] font-bold text-slate-400 uppercase leading-none mb-1">Action Date (Zero Point)</span>
                <span className="text-base font-bold font-mono text-indigo-900 leading-none">{actionDate}</span>
            </div>
         </div>
      </div>

      {/* 2. Middle: Period Matrix */}
      <div className="flex-1 p-4 lg:p-0 flex items-center justify-center relative">
         {/* Background VS Watermark */}
         <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-slate-100/50 text-8xl font-black pointer-events-none select-none italic">
            VS
         </div>

         <div className="flex w-full justify-around items-center gap-2 relative z-10 h-full">
            
            {/* Baseline Period */}
            <div className="flex-1 flex flex-col items-center justify-center py-6 border-r border-slate-50 h-full hover:bg-slate-50/50 transition-colors">
               <div className="flex items-center gap-2 mb-4">
                  <span className="w-2 h-2 rounded-full bg-slate-300"></span>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Baseline Period</span>
               </div>
               <div className="text-xl sm:text-3xl font-mono font-bold text-slate-700 mb-3 tracking-tight">
                  {context.baseline_period}
               </div>
               <div className="inline-flex items-center px-3 py-1 rounded-md text-xs font-bold bg-slate-100 text-slate-500 border border-slate-200 shadow-sm">
                  {context.baseline_days} Valid Days
               </div>
            </div>

            {/* Audit Period */}
            <div className="flex-1 flex flex-col items-center justify-center py-6 h-full bg-indigo-50/10 hover:bg-indigo-50/20 transition-colors">
               <div className="flex items-center gap-2 mb-4">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)] animate-pulse"></span>
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-500">Audit Period</span>
               </div>
               <div className="text-xl sm:text-3xl font-mono font-bold text-indigo-700 mb-3 tracking-tight">
                  {context.after_period}
               </div>
               <div className="inline-flex items-center px-3 py-1 rounded-md text-xs font-bold bg-indigo-100 text-indigo-600 border border-indigo-200 shadow-sm">
                  {context.after_days} Valid Days
               </div>
            </div>

         </div>
      </div>

      {/* 3. Right: Boundary Settings */}
      <div className="flex-none p-6 lg:w-64 border-t lg:border-t-0 lg:border-l border-slate-100 bg-slate-50/30 flex flex-col justify-center gap-4">
          
          {/* Exclusions Block */}
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center justify-between">
               <span>Scope Exclusions</span>
               {context.excluded_dates && context.excluded_dates.length > 0 && (
                   <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
               )}
            </div>
            
            {context.excluded_dates && context.excluded_dates.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                    {context.excluded_dates.map((d, i) => (
                        <div key={i} className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[10px] font-mono bg-white border border-rose-100 text-rose-600 shadow-sm">
                           <span className="shrink-0">🚫</span>
                           <span>{d}</span>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-[10px] font-bold bg-white border border-slate-200 text-emerald-600 shadow-sm opacity-80">
                    <span className="text-xs">🛡️</span> 
                    <span>No Exceptions</span>
                </div>
            )}
          </div>

          {/* Timestamp Footer */}
          <div className="pt-4 border-t border-slate-200/50 mt-auto lg:mt-0">
             <div className="flex justify-between items-center text-[10px] text-slate-400">
                <span className="uppercase tracking-wide opacity-70">Report Generated</span>
                <span className="font-mono font-medium text-slate-500">{new Date().toLocaleString()}</span>
             </div>
          </div>
      </div>

    </div>
  );
};

export default Scorecard;