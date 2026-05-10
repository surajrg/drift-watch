/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from "motion/react";

interface MetricCardProps {
  label: string;
  value: number;
  trend?: number;
  index: number;
}

export default function MetricCard({ label, value, trend, index }: MetricCardProps) {
  const isGood = value > 0.85;
  const isWarning = value > 0.70 && value <= 0.85;
  
  const colorClass = isGood 
    ? "text-terminal-green" 
    : isWarning 
    ? "text-terminal-yellow" 
    : "text-terminal-red";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.5 }}
      whileHover={{ scale: 1.02, translateY: -5 }}
      className="bg-black/60 border border-white/10 p-5 rounded-sm relative group hover:border-terminal-green/50 transition-colors"
    >
      <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-white/40 mb-2">
        {label}
      </div>
      <div className={`text-4xl font-bold tracking-tight ${colorClass} transition-all duration-500`}>
        {(value * 100).toFixed(2)}<span className="text-xl ml-1">%</span>
      </div>
      
      {trend !== undefined && (
        <div className={`mt-3 text-[10px] font-mono flex items-center ${trend >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
          <span className="mr-1">{trend >= 0 ? "▲" : "▼"}</span>
          {Math.abs(trend).toFixed(2)}% vs last window
        </div>
      )}

      {/* Decorative corner */}
      <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-white/20 group-hover:border-terminal-green" />
    </motion.div>
  );
}
