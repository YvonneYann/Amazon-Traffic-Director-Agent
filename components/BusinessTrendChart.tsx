

import React from 'react';
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Label } from 'recharts';
import { TrendDataPoint, EventMarker } from '../types';

interface Props {
  data: TrendDataPoint[];
  events: EventMarker[];
}

const BusinessTrendChart: React.FC<Props> = ({ data, events }) => {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-full flex flex-col">
      <div className="mb-4 flex justify-between items-start">
        <div>
           <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
             <span>📉</span> 归因时效图谱 (Attribution Timeline)
           </h3>
           <p className="text-sm text-slate-500 mt-1">
             直观展示<span className="text-rose-600 font-bold"> 关键动作 </span>如何导致<span className="text-slate-700 font-bold"> 业绩崩盘 </span>
           </p>
        </div>
        <div className="flex gap-4 text-xs font-medium items-end">
            <div className="flex items-center gap-1"><span className="w-3 h-3 bg-indigo-500 rounded-sm"></span> 销售额</div>
            <div className="flex items-center gap-1"><span className="w-8 h-0.5 bg-rose-500 border-t-2 border-rose-500 border-dashed"></span> ACOAS %</div>
            <div className="flex items-center gap-1"><span className="w-8 h-0.5 bg-orange-400 border-t-2 border-orange-400 border-dotted"></span> Session CVR %</div>
        </div>
      </div>

      <div className="flex-1 w-full min-h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 35, right: 20, left: 0, bottom: 20 }}>
            <defs>
              <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0.1}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis 
              dataKey="date" 
              fontSize={10} 
              axisLine={false} 
              tickLine={false} 
              tickFormatter={(str) => str.substring(5)} 
              dy={10}
              tick={{fill: '#94a3b8'}}
            />
            <YAxis 
              yAxisId="left" 
              fontSize={10} 
              axisLine={false} 
              tickLine={false} 
              label={{ value: 'Sales ($)', angle: -90, position: 'insideLeft', fill: '#94a3b8', fontSize: 10 }} 
              tick={{fill: '#94a3b8'}}
            />
            <YAxis 
              yAxisId="right" 
              orientation="right" 
              fontSize={10} 
              axisLine={false} 
              tickLine={false}
              unit="%"
              tick={{fill: '#94a3b8'}}
              domain={[0, 'auto']} // Let it auto scale to fit CVR which might be lower than ACOAS
            />
            <Tooltip 
              contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              itemStyle={{ fontSize: '12px' }}
              labelStyle={{ color: '#64748b', marginBottom: '0.5rem' }}
              formatter={(value: number, name: string) => {
                if (name.includes('ACOS') || name.includes('ACOAS') || name.includes('CVR')) return [`${value.toFixed(2)}%`, name];
                return [`$${value.toFixed(2)}`, name];
              }}
            />
            <Bar yAxisId="left" dataKey="totalSales" name="总销售额" fill="url(#colorSales)" radius={[4, 4, 0, 0]} barSize={20} />
            
            <Line 
              yAxisId="right" 
              type="monotone" 
              dataKey="acos" 
              name="综合 ACOAS" 
              stroke="#f43f5e" 
              strokeWidth={2} 
              strokeDasharray="5 5"
              dot={false}
            />

            <Line 
              yAxisId="right" 
              type="monotone" 
              dataKey="cvr" 
              name="Session CVR" 
              stroke="#fb923c" 
              strokeWidth={2} 
              strokeDasharray="3 3"
              dot={false}
            />

            {/* Reference Lines for Events */}
            {events.map((evt, idx) => (
              <ReferenceLine 
                key={idx} 
                x={evt.date} 
                yAxisId="left" 
                stroke={evt.type === 'negative' ? '#e11d48' : '#3b82f6'} 
                strokeDasharray="3 3"
              >
                <Label 
                  value={evt.label} 
                  position="top" 
                  fill={evt.type === 'negative' ? '#e11d48' : '#3b82f6'} 
                  fontSize={11}
                  fontWeight="bold"
                  dy={-15} // Lift label higher to avoid overlap with chart elements
                />
              </ReferenceLine>
            ))}

          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default BusinessTrendChart;
