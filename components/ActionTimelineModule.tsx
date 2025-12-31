
import React from 'react';
import { MARSContext, ActionLogItem } from '../types';

interface Props {
  data: MARSContext;
}

const ActionTimelineModule: React.FC<Props> = ({ data }) => {
  const { action_log, context } = data;

  const renderActionList = (items: ActionLogItem[], emptyText: string) => {
      if (items.length === 0) return <div className="text-slate-400 text-xs italic py-2">{emptyText}</div>;
      
      return (
          <div className="space-y-3 mt-2">
              {items.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      <div className={`shrink-0 w-8 h-8 rounded flex items-center justify-center font-bold text-xs ${item.source === 'AMZ' ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'}`}>
                          {item.source}
                      </div>
                      <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-center mb-0.5">
                              <span className="text-xs font-bold text-slate-700">{item.description}</span>
                              <span className="text-[10px] font-mono bg-slate-200 text-slate-600 px-1.5 rounded-full">x{item.count}</span>
                          </div>
                          {item.examples.length > 0 && (
                             <p className="text-[10px] text-slate-500 truncate" title={item.examples.join(', ')}>
                                Ex: {item.examples[0]} {item.examples.length > 1 ? `(+${item.examples.length-1} more)` : ''}
                             </p>
                          )}
                      </div>
                  </div>
              ))}
          </div>
      );
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-full flex flex-col">
      <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2 uppercase tracking-wider">
        <span>⚡</span> 操作溯源 (Action Trace)
      </h3>
      
      <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 space-y-6">
          {/* Section 1: The Critical Day */}
          <div className="relative pl-4 border-l-2 border-indigo-200">
              <div className="absolute -left-[5px] top-0 w-2.5 h-2.5 rounded-full bg-indigo-600 ring-4 ring-indigo-50"></div>
              <h4 className="text-xs font-bold text-indigo-900 uppercase tracking-wide mb-1">
                  变更日动作 (On Action Date)
              </h4>
              <p className="text-[10px] text-slate-400 font-mono mb-2">{context.baseline_period.split(' - ')[1]} (Approx)</p>
              
              {renderActionList(action_log.on_action_date, "当日无主要操作记录")}
          </div>

          {/* Section 2: Subsequent Days */}
          <div className="relative pl-4 border-l-2 border-slate-200">
              <div className="absolute -left-[5px] top-0 w-2.5 h-2.5 rounded-full bg-slate-400"></div>
              <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">
                  后续微调 (Post-Action Tweak)
              </h4>
              <p className="text-[10px] text-slate-400 font-mono mb-2">After Date Range</p>
              
              {renderActionList(action_log.post_action_date, "期间无明显后续操作")}
          </div>
      </div>
      
      <div className="mt-4 pt-3 border-t border-slate-50 text-[10px] text-slate-400 leading-tight">
          * 关联分析：AI 审计已将上述操作与后续的销售波动相关联。若出现 "后续微调" 过于频繁，可能被判定为 "过度干预"。
      </div>
    </div>
  );
};

export default ActionTimelineModule;
