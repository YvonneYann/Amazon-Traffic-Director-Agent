

import React from 'react';
import { MARSContext } from '../types';

interface Props {
  data: MARSContext;
}

const QuickVerdict: React.FC<Props> = ({ data }) => {
  const { diagnosis, metrics } = data;
  const isSuccess = diagnosis.goal_achieved;

  // --- KPI Card Render Logic (Unified with MicroAudit) ---
  const renderKpiCard = (
      label: string, 
      currentStr: string, 
      footerContent: React.ReactNode, 
      isGood: boolean,
      desc: string
  ) => {
       const bgClass = isGood ? 'bg-emerald-50' : 'bg-rose-50';
       const valueColor = isGood ? 'text-emerald-600' : 'text-rose-600';
       
       return (
        <div className={`${bgClass} rounded-xl p-6 relative min-h-[160px] flex flex-col justify-between border border-transparent hover:border-black/5 transition-colors`}>
             <div className="flex justify-between items-start mb-2">
                 <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{label}</span>
                 <div className={`w-8 h-8 rounded flex items-center justify-center ${isGood ? 'bg-emerald-200/50 text-emerald-700' : 'bg-rose-200/50 text-rose-700'}`}>
                    {isGood ? (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    ) : (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    )}
                 </div>
             </div>
             <div className={`text-5xl font-black tracking-tight mb-3 ${valueColor}`}>
                 {currentStr}
             </div>
             <div>
                 <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                     {footerContent}
                 </div>
                 <div className="text-xs text-slate-400 italic">
                     "{desc}"
                 </div>
             </div>
        </div>
       );
  };

  const getFooter = (baseStr: string, changeVal: number, inverse: boolean) => {
      const changeIsGood = inverse ? changeVal <= 0 : changeVal >= 0;
      const changeColor = changeIsGood ? 'text-emerald-600' : 'text-rose-600';
      const arrow = changeVal > 0 ? '▲' : (changeVal < 0 ? '▼' : '-');
      const sign = changeVal > 0 ? '+' : '';
      return (
          <>
            <span className="opacity-70">Base: {baseStr}</span>
            <span className={`${changeColor} font-bold`}>
                {arrow} {sign}{(changeVal * 100).toFixed(1)}%
            </span>
          </>
      );
  };

  // --- Calculate Metrics ---
  const acoasSuccess = metrics.after_acoas <= metrics.target_acoas;
  const acoasDesc = acoasSuccess ? `优于目标 (${(metrics.target_acoas*100).toFixed(1)}%)` : `高于目标 (${(metrics.target_acoas*100).toFixed(1)}%)`;
  
  const salesChange = metrics.daily_sales_change;
  const salesSuccess = salesChange >= 0;
  const salesDesc = salesSuccess ? "正向增长" : "营收萎缩";

  const orgChange = metrics.baseline_organic_pct > 0 
      ? (metrics.after_organic_pct - metrics.baseline_organic_pct) / metrics.baseline_organic_pct
      : 0;
  const orgSuccess = (metrics.after_organic_pct - metrics.baseline_organic_pct) >= -0.01; 
  const orgDesc = orgSuccess ? "占比稳定/提升" : "自然占比下滑";

  // Dynamic Verdict Rule Logic
  const renderVerdictRule = () => {
    if (diagnosis.goal_achieved) {
       return (
          <>
            若 <span className="font-bold text-slate-800">ACOAS</span> 低于目标且 <span className="font-bold text-slate-800">日均单量</span> 维持稳定 (≥95%基准)，系统判定为 <span className="text-emerald-700 font-black">飞轮健康 (ALIGNED)</span>。
          </>
       );
    }
    
    if (diagnosis.flywheel_status === 'Stalled') {
       return (
          <>
            若 <span className="font-bold text-slate-800">日均单量</span> 跌幅超过 <span className="font-black text-rose-600">5.0%</span> 且 <span className="font-bold text-slate-800">自然占比</span> 下滑，系统强制判定为 <span className="text-rose-700 font-black">飞轮骤停 (STALLED)</span>。
          </>
       );
    }

    if (metrics.after_acoas > metrics.target_acoas) {
       return (
          <>
            虽然 <span className="font-bold text-slate-800">销售速率</span> 达标，但 <span className="font-bold text-slate-800">ACOAS</span> 仍未降至目标值以下，系统判定为 <span className="text-amber-700 font-black">效能不足 (INEFFICIENT)</span>。
          </>
       );
    }

    return (
       <>
          各项核心指标变动均在 <span className="font-bold text-slate-800">正常波动范围</span> 内，未检测到显著趋势，系统判定为 <span className="text-slate-700 font-black">震荡观察 (VOLATILE)</span>。
       </>
    );
  };

  return (
    <div className={`rounded-3xl border p-6 lg:p-8 shadow-sm transition-all relative overflow-hidden mb-6 ${isSuccess ? 'bg-emerald-50/60 border-emerald-100' : 'bg-rose-50/60 border-rose-100'}`}>
      {/* Background Decor */}
      <div className="absolute top-0 right-0 w-64 h-64 opacity-5 pointer-events-none -mr-16 -mt-16">
        <svg viewBox="0 0 24 24" fill="currentColor" className={`w-full h-full ${isSuccess ? 'text-emerald-600' : 'text-rose-600'}`}>
           {isSuccess ? (
             <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
           ) : (
             <path d="M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm5 13.59L15.59 17 12 13.41 8.41 17 7 15.59 10.59 12 7 8.41 8.41 7 12 10.59 15.59 7 17 8.41 13.41 12 17 15.59z" />
           )}
        </svg>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 relative z-10">
        
        {/* Left Column: Qualitative Verdict */}
        <div className="xl:col-span-4 flex flex-col gap-6">
            <div className="flex items-center gap-4">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shadow-sm ${isSuccess ? 'bg-emerald-500 text-white shadow-emerald-200' : 'bg-rose-500 text-white shadow-rose-200'}`}>
                {isSuccess ? '🎯' : '⚠️'}
                </div>
                <div>
                <h2 className={`text-2xl font-black tracking-tight ${isSuccess ? 'text-emerald-900' : 'text-rose-900'}`}>
                    {isSuccess ? '优化目的达成' : '优化目的未达成'}
                </h2>
                <div className={`text-xs font-bold uppercase tracking-wider mt-2 px-2 py-0.5 rounded inline-block ${isSuccess ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                    {isSuccess ? 'Verdict: Success' : 'Verdict: Critical Failure'}
                </div>
                </div>
            </div>

            <div>
                <h4 className={`text-xs font-bold uppercase tracking-widest mb-3 ${isSuccess ? 'text-emerald-800' : 'text-rose-800'}`}>分析结论 (Summary)</h4>
                <div className="text-sm leading-7 text-slate-700 font-medium bg-white/60 p-5 rounded-2xl border border-white shadow-sm backdrop-blur-sm">
                    {diagnosis.conclusion}
                </div>
            </div>

            <div className="pt-2">
                 <div className="text-sm text-slate-600 leading-relaxed font-medium">
                    <span className="font-bold text-slate-800 block mb-2 text-xs uppercase tracking-wider">⚖️ 核心判定规则 (Verdict Rule)</span> 
                    {renderVerdictRule()}
                 </div>
            </div>
        </div>

        {/* Right Column: Quantitative Evidence (The Grid) */}
        <div className="xl:col-span-8 flex flex-col justify-center">
            <h4 className={`text-xs font-bold uppercase tracking-widest mb-4 flex items-center gap-2 ${isSuccess ? 'text-emerald-800' : 'text-rose-800'}`}>
                <span>🔎</span> 核心 KPI 面板
            </h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 h-full">
                {renderKpiCard("ACOAS", `${(metrics.after_acoas*100).toFixed(1)}%`, getFooter(`${(metrics.baseline_acoas*100).toFixed(1)}%`, metrics.acoas_change, true), acoasSuccess, acoasDesc)}
                
                {renderKpiCard("日均销售额", `$${metrics.after_sales.toFixed(2)}`, getFooter(`$${metrics.baseline_sales.toFixed(2)}`, salesChange, false), salesSuccess, salesDesc)}
                
                {renderKpiCard("自然单占比", `${(metrics.after_organic_pct*100).toFixed(1)}%`, getFooter(`${(metrics.baseline_organic_pct*100).toFixed(1)}%`, orgChange, false), orgSuccess, orgDesc)}
            </div>
        </div>

      </div>
    </div>
  );
};

export default QuickVerdict;
