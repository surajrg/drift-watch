/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Legend
} from "recharts";

interface Metric {
  id: string;
  model_id: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  sample_count: number;
  recorded_at: string;
}

export default function PerformanceChart({ data }: { data: Metric[] }) {
  return (
    <div className="w-full h-[300px] bg-black/40 border border-white/10 p-4 rounded-sm relative overflow-hidden backdrop-blur-md">
      {/* Decorative dots background */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none" 
        style={{ backgroundImage: 'radial-gradient(circle, #00ff9f 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
      
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
          <XAxis 
            dataKey="recorded_at" 
            hide 
          />
          <YAxis 
            stroke="#666" 
            fontSize={10} 
            tickFormatter={(val) => `${(val * 100).toFixed(2)}%`}
            domain={[0.5, 1]}
          />
          <Tooltip 
            contentStyle={{ backgroundColor: '#0a0a0f', border: '1px solid #333', borderRadius: '4px' }}
            itemStyle={{ fontSize: '12px', fontFamily: 'Space Mono' }}
            labelFormatter={() => "Metric Record"}
            formatter={(value: number) => [`${(value * 100).toFixed(2)}%`]}
          />
          <Legend wrapperStyle={{ fontSize: '10px', fontFamily: 'Space Mono', paddingTop: '10px' }} />
          <ReferenceLine y={0.80} label={{ position: 'right', value: 'ALERT THRESHOLD', fill: '#ff2d55', fontSize: 10 }} stroke="#ff2d55" strokeDasharray="3 3" />
          <Line 
            type="monotone" 
            dataKey="accuracy" 
            stroke="#00ff9f" 
            strokeWidth={2} 
            dot={{ r: 3, fill: '#00ff9f' }} 
            activeDot={{ r: 6, stroke: '#0a0a0f', strokeWidth: 2 }}
            animationDuration={800}
          />
          <Line type="monotone" dataKey="precision" stroke="#00e5ff" strokeWidth={1} dot={false} strokeDasharray="5 5" />
          <Line type="monotone" dataKey="recall" stroke="#ffb800" strokeWidth={1} dot={false} strokeDasharray="3 3" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
