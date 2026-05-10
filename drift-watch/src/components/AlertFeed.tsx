/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion, AnimatePresence } from "motion/react";
import { AlertTriangle, Info, CheckCircle, Clock } from "lucide-react";

interface Alert {
  id: string;
  model_id: string;
  alert_type: string;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  resolved: boolean;
  triggered_at: string;
}

export default function AlertFeed({ alerts }: { alerts: Alert[] }) {
  // Deduplicate alerts here as well for safety
  const uniqueAlerts = alerts.filter(
    (alert, index, self) => 
      index === self.findIndex(a => a.id === alert.id)
  );

  const getSeverityStyles = (severity: string) => {
    switch (severity) {
      case 'critical': return 'border-terminal-red bg-terminal-red/5 text-terminal-red';
      case 'warning': return 'border-terminal-yellow bg-terminal-yellow/5 text-terminal-yellow';
      case 'info': return 'border-terminal-blue bg-terminal-blue/5 text-terminal-blue';
      default: return 'border-white/20 bg-white/5 text-white/60';
    }
  };

  return (
    <div className="space-y-4 max-h-[400px] overflow-y-auto scrollbar-hide pr-2">
      <AnimatePresence initial={false}>
        {uniqueAlerts.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-[11px] font-mono text-terminal-green/40 italic flex items-center gap-2"
          >
            <CheckCircle size={12} /> ALL_SYSTEMS_FUNCTIONAL
          </motion.div>
        ) : (
          uniqueAlerts.map((alert, index) => (
            <motion.div
              key={alert.id || `alert-${index}`}
              initial={{ opacity: 0, x: -20, height: 0 }}
              animate={{ opacity: 1, x: 0, height: 'auto' }}
              exit={{ opacity: 0, x: 20, height: 0 }}
              className={`p-4 border-l-2 ${getSeverityStyles(alert.severity)} font-mono relative group`}
            >
              <div className="flex justify-between items-start mb-2">
                <div className="text-[10px] uppercase font-bold flex items-center gap-1.5">
                  {alert.severity === 'critical' ? <AlertTriangle size={12} className="animate-pulse" /> : <Info size={12} />}
                  {alert.alert_type.replace('_', ' ')}
                </div>
                <div className="text-[9px] opacity-50 flex items-center gap-1">
                  <Clock size={10} /> {new Date(alert.triggered_at).toLocaleTimeString()}
                </div>
              </div>
              <div className="text-[11px] leading-relaxed text-white/90">
                {alert.message}
              </div>
              
              {/* Resolve hover effect */}
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button className="text-[9px] uppercase tracking-tighter hover:bg-white/10 px-1 border border-current">
                  ACKNOWLEDGE
                </button>
              </div>
            </motion.div>
          ))
        )}
      </AnimatePresence>
    </div>
  );
}
