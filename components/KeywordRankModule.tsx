

import React from 'react';
import { MARSContext } from '../types';

interface Props {
  data: MARSContext;
}

const KeywordRankModule: React.FC<Props> = ({ data }) => {
  const { top_keywords } = data;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
      <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2 uppercase tracking-wider">
        <span>🏆</span> Top 5 核心搜索词穿透分析
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="text-slate-400 border-b border-slate-100">
              <th className="pb-2 font-medium pl-2">搜索词</th>
              <th className="pb-2 font-medium text-center">自然排名 (B vs A)</th>
              <th className="pb-2 font-medium text-center">日均花费 (B vs A)</th>
              <th className="pb-2 font-medium text-center">日均订单 (B vs A)</th>
              <th className="pb-2 font-medium text-center">CPA (获客成本)</th>
              <th className="pb-2 font-medium text-center">转化率 (CVR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {top_keywords.length === 0 ? (
               <tr><td colSpan={6} className="py-6 text-center text-slate-400">数据不足，无法提取核心词</td></tr>
            ) : top_keywords.map((kw, idx) => (
              <tr key={idx} className="hover:bg-slate-50 transition-colors">
                <td className="py-2.5 font-bold text-slate-700 pl-2 max-w-[150px] truncate" title={kw.term}>
                  {idx + 1}. {kw.term}
                </td>
                <td className="py-2.5 text-center">
                  <div className="flex flex-col items-center">
                     {(kw.baseline_rank !== null && kw.baseline_rank !== undefined && kw.after_rank !== null && kw.after_rank !== undefined) ? (
                        <div className="flex items-baseline gap-1">
                            <span className="text-slate-400 text-[10px]">{kw.baseline_rank.toFixed(0)}</span>
                            <span className="text-slate-300">→</span>
                            <span className={`font-bold text-sm ${kw.after_rank <= kw.baseline_rank ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {kw.after_rank.toFixed(0)}
                            </span>
                        </div>
                     ) : (
                        <span className="text-slate-300">-</span>
                     )}
                  </div>
                </td>
                <td className="py-2.5 text-center">
                  <div className="flex flex-col items-center">
                    <div className="flex items-baseline gap-1">
                      <span className="text-slate-400 text-[10px]">${kw.baseline_spend.toFixed(1)}</span>
                      <span className="text-slate-300">→</span>
                      <span className={`font-bold text-sm ${kw.after_spend <= kw.baseline_spend ? 'text-emerald-600' : 'text-slate-600'}`}>
                        ${kw.after_spend.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="py-2.5 text-center">
                  <div className="flex flex-col items-center">
                    <div className="flex items-baseline gap-1">
                      <span className="text-slate-400 text-[10px]">{kw.baseline_orders.toFixed(1)}</span>
                      <span className="text-slate-300">→</span>
                      <span className={`font-bold text-sm ${kw.after_orders >= kw.baseline_orders ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {kw.after_orders.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="py-2.5 text-center">
                  <div className="flex flex-col items-center">
                     <div className="flex items-baseline gap-1">
                        <span className="text-slate-400 text-[10px]">${kw.baseline_cpa.toFixed(1)}</span>
                        <span className="text-slate-300">→</span>
                        <span className={`font-bold font-mono text-sm ${kw.after_cpa <= kw.baseline_cpa ? 'text-emerald-600' : 'text-rose-600'}`}>
                          ${kw.after_cpa.toFixed(1)}
                        </span>
                     </div>
                  </div>
                </td>
                <td className="py-2.5 text-center">
                   <div className="flex flex-col items-center">
                     <div className="flex items-baseline gap-1">
                        <span className="text-slate-400 text-[10px]">{(kw.baseline_cvr * 100).toFixed(1)}%</span>
                        <span className="text-slate-300">→</span>
                        <span className={`font-bold font-mono text-sm ${kw.after_cvr >= kw.baseline_cvr ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {(kw.after_cvr * 100).toFixed(1)}%
                        </span>
                     </div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default KeywordRankModule;
