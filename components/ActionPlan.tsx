
import React from 'react';
import { MARSContext } from '../types';

interface Props {
  data: MARSContext;
}

const ActionPlan: React.FC<Props> = ({ data }) => {
  const plan = data.strategic_plan || [];

  return (
    <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-xl p-6 text-white relative overflow-hidden flex flex-col">
      {/* 装饰圆圈 - Adjusted for COSMO theme (Purple hints) */}
      <div className="absolute top-0 right-0 -mt-16 -mr-16 w-64 h-64 bg-purple-500 opacity-10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 -mb-16 -ml-16 w-64 h-64 bg-indigo-500 opacity-10 rounded-full blur-3xl pointer-events-none"></div>
      
      <h3 className="text-lg font-bold mb-5 flex items-center gap-2 relative z-10 shrink-0">
        <span className="p-1.5 bg-yellow-500/20 rounded-lg text-yellow-400">
           <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
        </span>
        战术指令清单 (Strategic Directives)
      </h3>
      
      <div className="relative z-10">
        <div className="space-y-4">
          {plan.length === 0 ? (
            <div className="text-slate-400 text-sm text-center py-12 flex flex-col items-center gap-2 border border-dashed border-slate-700 rounded-xl">
               <span className="text-2xl opacity-50">🤖</span>
               <span>Connecting to A9 + COSMO Engine...</span>
            </div>
          ) : (
            plan.map((item, idx) => {
               // Determine visual style based on strategy type
               // Optimization = A9 (Blue/Indigo)
               // Prevention = Defense (Red/Rose)
               // Expansion = COSMO (Purple/Violet)
               let borderColor = 'border-slate-700/50';
               let badgeClass = 'bg-slate-700 text-slate-300';
               let icon = '🔧';

               if (item.type === 'optimization') {
                   borderColor = 'hover:border-indigo-500/30';
                   badgeClass = 'bg-indigo-900/40 text-indigo-300 border-indigo-700/50';
                   icon = '⚡ A9 优化';
               } else if (item.type === 'prevention') {
                   borderColor = 'hover:border-rose-500/30';
                   badgeClass = 'bg-rose-900/40 text-rose-300 border-rose-700/50';
                   icon = '🛡️ A9 防御';
               } else if (item.type === 'expansion') {
                   borderColor = 'hover:border-purple-500/50';
                   badgeClass = 'bg-purple-900/40 text-purple-300 border-purple-600/50 shadow-[0_0_10px_rgba(168,85,247,0.2)]';
                   icon = '🧠 COSMO 扩张';
               }

               return (
                  <div key={idx} className={`group bg-slate-800/50 border ${borderColor} rounded-xl p-4 hover:bg-slate-800 transition-all duration-300 relative overflow-hidden`}>
                    {/* Checkbox Overlay */}
                    <div className="absolute top-4 right-4 z-20">
                      <input type="checkbox" className="w-5 h-5 rounded border-slate-500 bg-slate-700 text-indigo-500 focus:ring-offset-slate-900 cursor-pointer" />
                    </div>

                    {/* Header */}
                    <div className="flex items-center gap-3 mb-2 pr-8">
                      <h4 className="font-bold text-white text-sm tracking-tight">{item.title}</h4>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide border flex items-center gap-1 ${badgeClass}`}>
                        {icon}
                      </span>
                    </div>

                    {/* Description */}
                    <p className="text-xs text-slate-400 mb-4 leading-relaxed border-l-2 border-slate-600 pl-3 group-hover:border-slate-500 transition-colors">
                      {item.description}
                    </p>

                    {/* Impact & Steps Container */}
                    <div className="bg-slate-900/80 rounded-lg p-3 space-y-3">
                      {/* Impact */}
                      {item.expected_impact && (
                        <div className="flex items-start gap-2">
                          <span className="text-amber-400 shrink-0 mt-0.5">💰</span>
                          <div className="text-xs">
                            <span className="font-bold text-amber-100 opacity-90 block text-[10px] uppercase">预期收益 (Impact)</span>
                            <span className="text-amber-200 font-medium">{item.expected_impact}</span>
                          </div>
                        </div>
                      )}

                      {/* Steps */}
                      {item.steps && item.steps.length > 0 && (
                        <div className="flex items-start gap-2 pt-2 border-t border-white/5">
                          <span className="text-indigo-400 shrink-0 mt-0.5">👣</span>
                          <div className="w-full">
                            <span className="font-bold text-indigo-100 opacity-90 block text-[10px] uppercase mb-1">执行步骤 (Execution)</span>
                            <ul className="text-xs text-slate-300 space-y-1.5 list-none">
                                {item.steps.map((step, i) => (
                                  <li key={i} className="flex gap-2">
                                    <span className="text-slate-600 font-mono text-[10px] pt-0.5">{i+1}.</span>
                                    <span>{step}</span>
                                  </li>
                                ))}
                            </ul>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
               );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default ActionPlan;
