

import React from 'react';
import { MARSContext, MicroAuditItem } from '../types';

interface Props {
  data: MARSContext;
}

const MicroAudit: React.FC<Props> = ({ data }) => {
  const { micro_audit, metrics } = data;

  // Polymorphic renderer to handle Rank, Orders, CPA, CVR with B -> A format
  const renderMetric = (
      base: number | null | undefined, 
      after: number | null | undefined, 
      type: 'rank' | 'orders' | 'cpa' | 'cvr' | 'spend',
      isWasteContext: boolean = false
    ) => {
    
    // Handle N/A cases
    if (base === null && after === null) return <span className="text-slate-300">-</span>;
    if (base === undefined) base = 0;
    if (after === undefined) after = 0;

    let bStr = '';
    let aStr = '';
    let isPositive = true; // "Good" direction

    if (type === 'rank') {
        bStr = base ? base.toFixed(0) : '-';
        aStr = after ? after.toFixed(0) : '-';
        // For rank, Lower is Better. 
        if (!base && after) isPositive = true;
        else if (base && !after) isPositive = false;
        else isPositive = after <= base; 
    } else if (type === 'orders') {
        bStr = base.toFixed(1);
        aStr = after.toFixed(1);
        isPositive = after >= base; // Higher is Better
    } else if (type === 'spend') {
        bStr = `$${base.toFixed(1)}`;
        aStr = `$${after.toFixed(1)}`;
        isPositive = after <= base; // Lower spend is generally considered "saving"/efficiency (Green)
    } else if (type === 'cpa') {
        // Handle CPA edge cases
        bStr = base > 0 ? `$${base.toFixed(1)}` : (isWasteContext ? '$0' : '-');
        
        if (after === 0) {
             aStr = isWasteContext ? 'Inf' : '-'; 
             isPositive = false; 
             if (!isWasteContext && base === 0) aStr = '-'; 
        } else {
             aStr = `$${after.toFixed(1)}`;
             isPositive = base > 0 ? after <= base : false; 
        }

    } else if (type === 'cvr') {
        bStr = `${(base * 100).toFixed(1)}%`;
        aStr = `${(after * 100).toFixed(1)}%`;
        isPositive = after >= base; // Higher is Better
    }

    const colorClass = isPositive ? 'text-emerald-600' : 'text-rose-600';
    const isMono = type !== 'rank';

    return (
        <div className="flex flex-col items-center">
            <div className="flex items-baseline gap-1">
                <span className="text-slate-400 text-[10px]">{bStr}</span>
                <span className="text-slate-300">→</span>
                <span className={`font-bold text-sm ${isMono ? 'font-mono' : ''} ${colorClass}`}>
                    {aStr}
                </span>
            </div>
        </div>
    );
  };

  const renderTable = (items: MicroAuditItem[], emptyMsg: string, contextType: 'collateral' | 'waste') => (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-left">
        <thead>
          <tr className="text-slate-400 border-b border-slate-100">
            <th className="pb-3 font-medium pl-2">搜索词</th>
            <th className="pb-3 font-medium text-center">自然排名 (B vs A)</th>
            <th className="pb-3 font-medium text-center">日均花费 (B vs A)</th>
            <th className="pb-3 font-medium text-center">日均订单 (B vs A)</th>
            <th className="pb-3 font-medium text-center">CPA (获客成本)</th>
            <th className="pb-3 font-medium text-center">转化率 (CVR)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {items.length === 0 ? (
            <tr><td colSpan={6} className="py-8 text-center text-slate-400 italic">{emptyMsg}</td></tr>
          ) : (
            items.map((item, idx) => {
              const rowClass = contextType === 'collateral' ? "group hover:bg-amber-50/30" : 
                               "group hover:bg-slate-50";
              const isWaste = contextType === 'waste';

              return (
                <tr key={idx} className={`${rowClass} transition-colors`}>
                  {/* Term */}
                  <td className="py-4 font-bold text-slate-700 pl-2 max-w-[150px] truncate" title={item.term}>
                    {item.term}
                  </td>
                  
                  {/* Rank */}
                  <td className="py-4 text-center">
                      {renderMetric(item.baseline_rank, item.after_rank, 'rank')}
                  </td>

                  {/* Spend */}
                  <td className="py-4 text-center">
                      {renderMetric(item.baseline_spend, item.after_spend, 'spend')}
                  </td>

                  {/* Orders */}
                  <td className="py-4 text-center">
                      {renderMetric(item.baseline_orders, item.after_orders, 'orders')}
                  </td>

                  {/* CPA */}
                  <td className="py-4 text-center">
                      {renderMetric(item.baseline_cpa, item.after_cpa, 'cpa', isWaste)}
                  </td>

                  {/* CVR */}
                  <td className="py-4 text-center">
                      {renderMetric(item.baseline_cvr, item.after_cvr, 'cvr')}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );

  // --- KPI Card Logic for Header ---
  const formatPct = (val: number) => `${(val * 100).toFixed(1)}%`;
  const formatVal = (val: number) => `$${val.toFixed(2)}`;

  // 1. Calculate Standard Ad ACOS (Spend / Ad Sales)
  const actualAcos = metrics.after_ad_acos;
  const baselineAcos = metrics.baseline_ad_acos;
  
  // Calculate Changes (Relative)
  const acosChange = baselineAcos > 0 ? (actualAcos - baselineAcos) / baselineAcos : 0;
  const cpaChange = metrics.baseline_cpa > 0 ? (metrics.after_cpa - metrics.baseline_cpa) / metrics.baseline_cpa : 0;
  const cvrChange = metrics.baseline_cvr > 0 ? (metrics.after_cvr - metrics.baseline_cvr) / metrics.baseline_cvr : 0;

  // 2. Determine Success (Green vs Red)
  const acosSuccess = actualAcos <= metrics.target_acos;
  const cpaSuccess = metrics.after_cpa <= metrics.target_cpa;
  const cvrSuccess = metrics.after_cvr >= metrics.target_cvr;

  const renderCardContent = (
      label: string, 
      currentStr: string, 
      baseStr: string, 
      changeVal: number, 
      isSuccess: boolean, 
      targetStr: string,
      inverse: boolean // true for ACOS/CPA (lower is better)
  ) => {
      // Background colors based on success
      const bgClass = isSuccess ? 'bg-emerald-50' : 'bg-rose-50';
      const textClass = isSuccess ? 'text-emerald-700' : 'text-rose-700';
      const valueColor = isSuccess ? 'text-emerald-600' : 'text-rose-600';
      
      // Determine arrow and change color
      const changeIsGood = inverse ? changeVal <= 0 : changeVal >= 0;
      const changeColor = changeIsGood ? 'text-emerald-600' : 'text-rose-600';
      const arrow = changeVal > 0 ? '▲' : (changeVal < 0 ? '▼' : '');
      const sign = changeVal > 0 ? '+' : '';

      return (
        <div className={`${bgClass} rounded-xl p-5 relative min-h-[140px] flex flex-col justify-between`}>
             {/* Header */}
             <div className="flex justify-between items-start mb-2">
                 <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{label}</span>
                 {/* Icon: Big Check or Cross */}
                 <div className={`w-6 h-6 rounded flex items-center justify-center ${isSuccess ? 'bg-emerald-200/50 text-emerald-700' : 'bg-rose-200/50 text-rose-700'}`}>
                    {isSuccess ? (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    ) : (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    )}
                 </div>
             </div>

             {/* Value */}
             <div className={`text-4xl font-black tracking-tight mb-2 ${valueColor}`}>
                 {currentStr}
             </div>

             {/* Footer Info */}
             <div>
                 <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500 mb-1">
                     <span className="opacity-70">Base: {baseStr}</span>
                     <span className={`${changeColor} font-bold`}>
                         {arrow} {sign}{(changeVal * 100).toFixed(1)}%
                     </span>
                 </div>
                 <div className="text-[10px] text-slate-400 italic">
                     "{targetStr}"
                 </div>
             </div>
        </div>
      );
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-full">
      <h3 className="text-sm font-bold text-slate-800 mb-6 flex items-center gap-2 uppercase tracking-wider">
        <span>🕵️</span> 搜索词微观侦察 (Micro-Audit)
      </h3>

      {/* Dashed Box Container for KPI Cards */}
      <div className="border-2 border-dashed border-indigo-200/60 rounded-xl p-6 mb-8 bg-slate-50/50 relative">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {/* Card 1: ACOS */}
              {renderCardContent(
                  "ACOS", 
                  formatPct(actualAcos), 
                  formatPct(baselineAcos), 
                  acosChange, 
                  acosSuccess, 
                  acosSuccess ? `优于目标 (${formatPct(metrics.target_acos)})` : `高于目标 (${formatPct(metrics.target_acos)})`,
                  true
              )}
              {/* Card 2: CPA */}
              {renderCardContent(
                  "CPA", 
                  formatVal(metrics.after_cpa), 
                  formatVal(metrics.baseline_cpa), 
                  cpaChange, 
                  cpaSuccess, 
                  cpaSuccess ? `优于目标 (${formatVal(metrics.target_cpa)})` : `高于目标 (${formatVal(metrics.target_cpa)})`,
                  true
              )}
              {/* Card 3: AD CVR */}
              {renderCardContent(
                  "AD CVR", 
                  formatPct(metrics.after_cvr), 
                  formatPct(metrics.baseline_cvr), 
                  cvrChange, 
                  cvrSuccess, 
                  cvrSuccess ? `优于目标 (${formatPct(metrics.target_cvr)})` : `低于目标 (${formatPct(metrics.target_cvr)})`,
                  false
              )}
          </div>
          <div className="text-center mt-4">
             <span className="text-indigo-400 text-[10px] font-bold uppercase tracking-wider bg-indigo-50 px-3 py-1 rounded-full">
                KPI卡片右上角的图标统一用打勾和打叉，用于判定是否达成目标
             </span>
          </div>
      </div>

      <div className="space-y-8">
        
        {/* Section 1: Collateral Damage */}
        <div>
           <div className="mb-3 rounded-lg border border-amber-100 bg-amber-50 p-3">
             <div className="flex items-center gap-2 mb-1.5">
                <h4 className="text-xs font-bold text-amber-800 uppercase tracking-wide">⚠️ 误杀检查 (Collateral Damage)</h4>
                <span className="text-[10px] font-bold text-amber-600 bg-white border border-amber-200 px-1.5 py-0.5 rounded font-medium">错失的潜力股 (Missed Opportunity)</span>
             </div>
             <p className="text-xs text-amber-800 leading-relaxed opacity-90 mb-1">
                <span className="font-bold">定义：</span> 指那些转化率高且盈利能力强（CPA达标）的优质词，在“一刀切”优化中被<span className="font-bold text-amber-600">错误关停或限流</span>，导致高效流量流失。
             </p>
             <p className="text-xs text-amber-600 leading-relaxed opacity-90">
                <span className="font-bold">筛选逻辑：</span> 基准日均单量≥0.5, CPA≤目标CPA, 且花费跌幅&gt;30% (无需考量CVR)。
             </p>
          </div>
          {renderTable(micro_audit.collateral_damage, "未发现误杀词", 'collateral')}
        </div>

        {/* Section 2: New Waste */}
        <div>
          <div className="mb-3 rounded-lg border border-slate-200 bg-slate-100 p-3">
             <div className="flex items-center gap-2 mb-1.5">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">🗑️ 漏网之鱼 (New Waste)</h4>
                <span className="text-[10px] font-bold text-slate-500 bg-white border border-slate-300 px-1.5 py-0.5 rounded font-medium">出血点 (Bleeding Cash)</span>
             </div>
             <p className="text-xs text-slate-600 leading-relaxed opacity-90 mb-1">
                <span className="font-bold">定义：</span> 指本次优化<span className="font-bold text-slate-700">未能拦截</span>的无效流量，或因竞价策略失误导致的高额花费词（0转化或ACOS严重失控），需立即清洗。
             </p>
             <p className="text-xs text-slate-500 leading-relaxed opacity-90">
                <span className="font-bold">筛选逻辑：</span> 花费&gt;0, 且 0转化 或 ACOS&gt;目标值。
             </p>
          </div>
          {renderTable(micro_audit.new_waste, "无明显浪费", 'waste')}
        </div>

      </div>
    </div>
  );
};

export default MicroAudit;