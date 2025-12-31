
import React from 'react';
import { MARSContext } from '../types';

interface Props {
  data: MARSContext;
}

const ComparisonModule: React.FC<Props> = ({ data }) => {
  const { metrics } = data;

  const rows = [
    { label: 'ACOAS (综合广告比)', base: metrics.baseline_acoas, after: metrics.after_acoas, type: 'pct', inverse: true },
    { label: '日均销售额', base: metrics.baseline_sales, after: metrics.after_sales, type: 'currency' },
    { label: '日均成交量 (Sales Velocity)', base: metrics.baseline_orders, after: metrics.after_orders, type: 'num' },
    { label: '成交均价 (ASP)', base: metrics.baseline_asp, after: metrics.after_asp, type: 'currency' },
    { label: '自然订单占比', base: metrics.baseline_organic_pct, after: metrics.after_organic_pct, type: 'pct' },
    { label: '全站转化率 (Session CVR)', base: metrics.baseline_total_cvr, after: metrics.after_total_cvr, type: 'pct' },
    { label: '广告转化率 (Ad CVR)', base: metrics.baseline_cvr, after: metrics.after_cvr, type: 'pct' },
    { label: '获客成本 (CPA)', base: metrics.baseline_cpa, after: metrics.after_cpa, type: 'currency', inverse: true },
  ];

  const formatValue = (val: number, type: string) => {
    if (type === 'pct') return `${(val * 100).toFixed(2)}%`;
    if (type === 'currency') return `$${val.toFixed(2)}`;
    return val.toFixed(1);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden h-full">
      <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">A9 飞轮核心对比 (Flywheel Stats)</h3>
        <div className="flex gap-4 text-[10px] font-bold uppercase tracking-widest text-slate-400">
           <span className="w-16 text-right">Baseline</span>
           <span className="w-16 text-right">After</span>
           <span className="w-16 text-right">Change</span>
        </div>
      </div>
      <div className="divide-y divide-slate-50">
        {rows.map((row, idx) => {
          const change = row.base === 0 ? 0 : (row.after - row.base) / row.base;
          const isPositive = row.inverse ? change < 0 : change > 0;
          const colorClass = isPositive ? 'text-emerald-600' : 'text-rose-600';

          return (
            <div key={idx} className="px-6 py-3 flex justify-between items-center group hover:bg-slate-50 transition-colors">
              <span className="text-sm font-medium text-slate-600">{row.label}</span>
              <div className="flex items-center gap-6">
                <span className="text-sm font-mono text-slate-400 w-16 text-right">{formatValue(row.base, row.type)}</span>
                <span className="text-sm font-mono font-bold text-slate-800 w-16 text-right">{formatValue(row.after, row.type)}</span>
                <span className={`text-xs font-bold w-16 text-right ${colorClass}`}>
                  {change >= 0 ? '▲' : '▼'} {Math.abs(change * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="p-4 bg-slate-50/30 border-t border-slate-100 text-[10px] text-slate-400 leading-relaxed italic">
        * A9 算法逻辑：优先关注「全站转化率」与「日均成交量」。若这两项指标在调整后出现下滑，系统将判定产品热度降低，导致权重受损。
      </div>
    </div>
  );
};

export default ComparisonModule;
