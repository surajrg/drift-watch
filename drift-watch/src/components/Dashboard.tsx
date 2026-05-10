/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Activity, AlertTriangle, RefreshCw, Cpu, Database, ChevronDown, Bell } from "lucide-react";
import client from "../api/client";
import MetricCard from "./MetricCard";
import PerformanceChart from "./PerformanceChart";
import DriftSphere from "./DriftSphere";

interface Model {
  id: string;
  name: string;
  version: string;
  description: string;
}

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

interface Alert {
  id: string;
  model_id: string;
  alert_type: string;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  resolved: boolean;
  triggered_at: string;
}

interface DriftLog {
  id: string;
  model_id: string;
  feature_name: string;
  ks_statistic: number;
  psi_score: number;
  drift_detected: boolean;
  recorded_at: string;
}

import AlertFeed from "./AlertFeed";

export default function Dashboard() {
  const [models, setModels] = useState<Model[]>([]);
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [driftScore, setDriftScore] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isRetraining, setIsRetraining] = useState(false);
  const [isCheckingDrift, setIsCheckingDrift] = useState(false);

  const fetchData = useCallback(async (modelId: string) => {
    try {
      const [metricsRes, alertsRes] = await Promise.all([
        client.get(`/metrics/${modelId}`),
        client.get(`/alerts/${modelId}`)
      ]);
      setMetrics(metricsRes.data);
      
      // Deduplicate alerts
      const uniqueAlerts = (alertsRes.data as Alert[]).filter(
        (alert, index, self) => 
          index === self.findIndex(a => a.id === alert.id)
      );
      setAlerts(uniqueAlerts);
      
      const lastMetric = metricsRes.data[metricsRes.data.length - 1];
      if (lastMetric) {
        // Higher score (more jitter) as accuracy drops
        const baseDrift = Math.max(0, 1 - lastMetric.accuracy);
        setDriftScore(baseDrift);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        const res = await client.get("/models");
        setModels(res.data);
        if (res.data.length > 0) {
          setSelectedModel(res.data[0]);
          await fetchData(res.data[0].id);
        }
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [fetchData]);

  const handleManualIngest = async () => {
    if (!selectedModel) return;
    const base = 0.85;
    const noise = (Math.random() - 0.5) * 0.3; // More variance to trigger alerts
    const accuracy = Math.max(0.5, Math.min(0.99, base + noise));
    
    await client.post("/ingest-metrics", {
      model_id: selectedModel.id,
      accuracy,
      precision: accuracy - 0.02,
      recall: accuracy - 0.05,
      f1_score: accuracy - 0.03
    });
    fetchData(selectedModel.id);
  };

  const handleDriftCheck = async () => {
    if (!selectedModel) return;
    setIsCheckingDrift(true);
    try {
      const training = Array.from({ length: 100 }, () => Math.random());
      const driftChance = Math.random() > 0.5 ? 0.4 : 0;
      const live = Array.from({ length: 100 }, () => Math.random() + driftChance);
      
      const res = await client.post("/check-drift", {
        model_id: selectedModel.id,
        feature_name: "latent_space_embedding",
        training_data: training,
        live_data: live
      });
      
      // Flash the jitter during check results
      if (res.data.drift_detected) {
        setDriftScore(0.85); 
        setTimeout(() => fetchData(selectedModel.id), 1000);
      } else {
        fetchData(selectedModel.id);
      }
    } finally {
      setIsCheckingDrift(false);
    }
  };

  const handleRetrain = async () => {
    if (!selectedModel) return;
    setIsRetraining(true);
    try {
      await client.post(`/retrain/${selectedModel.id}`);
      const res = await client.get("/models");
      setModels(res.data);
      const updated = res.data.find((m: Model) => m.id === selectedModel.id);
      if (updated) setSelectedModel(updated);
      fetchData(selectedModel.id);
      setDriftScore(0.05); // Stabilize
    } finally {
      setIsRetraining(false);
    }
  };

  if (loading) return (
    <div className="h-screen flex items-center justify-center bg-terminal-bg text-terminal-green font-mono">
      <div className="flex flex-col items-center">
        <RefreshCw className="animate-spin mb-4" />
        <span className="uppercase tracking-[0.3em] glow-green">ESTABLISHING ENCRYPTED LINK...</span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-terminal-bg p-6 lg:px-12 lg:py-10 crt-screen overflow-x-hidden selection:bg-terminal-green/30">
      {/* Background Decorative Elements */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.03] select-none z-0" 
        style={{ backgroundImage: 'radial-gradient(circle, #00ff9f 1px, transparent 1px)', backgroundSize: '48px 48px' }} />

      {/* Top Navbar */}
      <nav className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center mb-10 border-b border-white/5 pb-8">
        <div>
          <div className="flex items-center gap-4 mb-2">
            <div className="relative">
              <div className="w-4 h-4 bg-terminal-green rounded-full animate-ping absolute opacity-20" />
              <div className="w-4 h-4 bg-terminal-green rounded-full shadow-[0_0_12px_rgba(0,255,159,1)]" />
            </div>
            <h1 className="text-4xl font-bold tracking-[0.25em] font-sans italic relative">
              DRIFT-WATCH
              <span className="absolute -right-6 top-0 w-1 h-8 bg-terminal-green animate-[flicker_1s_infinite]" />
            </h1>
          </div>
          <div className="text-[10px] uppercase font-mono text-terminal-green/40 tracking-[0.6em] ml-10">
            SYSTEM_MONITOR :: NODE_AIS_PRE_775D
          </div>
        </div>

        <div className="mt-8 md:mt-0 flex flex-wrap gap-4">
          <button 
            onClick={handleManualIngest} 
            className="group px-6 py-2.5 border border-terminal-green/40 hover:border-terminal-green hover:bg-terminal-green/5 text-terminal-green text-[11px] font-mono uppercase tracking-[0.15em] transition-all flex items-center gap-2 overflow-hidden relative"
          >
            <div className="absolute inset-0 w-0 group-hover:w-full bg-terminal-green/5 transition-all duration-300" />
            <Activity size={14} className="group-hover:animate-bounce" /> PUSH_STREAM_DATA
          </button>
          <button 
            onClick={handleDriftCheck} 
            disabled={isCheckingDrift}
            className="group px-6 py-2.5 border border-terminal-blue/40 hover:border-terminal-blue hover:bg-terminal-blue/5 text-terminal-blue text-[11px] font-mono uppercase tracking-[0.15em] transition-all flex items-center gap-2"
          >
            <RefreshCw size={14} className={isCheckingDrift ? "animate-spin" : "group-hover:rotate-180 transition-transform duration-500"} /> 
            {isCheckingDrift ? "ANALYZING..." : "COMPUTE_DRIFT"}
          </button>
        </div>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 relative z-10">
        {/* Left Column: Intelligence */}
        <div className="lg:col-span-3 space-y-10">
          <section className="bg-white/[0.02] border border-white/5 p-6 rounded-sm relative backdrop-blur-md">
            <div className="absolute top-0 right-0 p-2 text-[9px] font-mono text-white/20">CTRL_01</div>
            <h3 className="text-[11px] uppercase text-terminal-green font-mono tracking-widest mb-6 flex items-center gap-2">
              <Cpu size={14} /> ACTIVE_UNIT
            </h3>
            <div className="bg-black/80 border-l-2 border-terminal-green p-4 group cursor-pointer hover:bg-white/5 transition-colors">
              <div className="text-lg font-bold tracking-tight text-white group-hover:text-terminal-green transition-colors">
                {selectedModel?.name}
              </div>
              <div className="text-[10px] font-mono text-white/40 mt-1 uppercase">
                VERSION_{selectedModel?.version} // RELIABILITY_HGH
              </div>
            </div>
            <div className="mt-6 text-[12px] text-white/50 font-mono leading-relaxed border-t border-white/5 pt-6 italic">
              " {selectedModel?.description} "
            </div>
          </section>

          <section className="bg-white/[0.02] border border-white/5 p-6 rounded-sm backdrop-blur-md">
            <h3 className="text-[11px] uppercase text-white/40 font-mono tracking-[0.2em] mb-6 flex items-center gap-2">
              <Bell size={14} /> THREAT_FEED {alerts.length > 0 && <span className="bg-terminal-red text-white text-[9px] px-2 py-0.5 animate-pulse rounded-full ml-auto">CRITICAL</span>}
            </h3>
            <AlertFeed alerts={alerts} />
          </section>

          <button 
            disabled={isRetraining}
            onClick={handleRetrain}
            className={`w-full py-5 border group relative overflow-hidden transition-all duration-500 ${
              isRetraining 
              ? 'border-terminal-yellow/30 text-terminal-yellow bg-terminal-yellow/5' 
              : 'border-terminal-green/30 text-terminal-green bg-terminal-green/5 hover:border-terminal-green hover:shadow-[0_0_25px_rgba(0,255,159,0.2)]'
            }`}
          >
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-terminal-green to-transparent opacity-0 group-hover:opacity-100 group-hover:animate-[shimmer_2s_infinite]" />
            <div className="relative font-mono uppercase tracking-[0.3em] text-sm flex items-center justify-center gap-3">
              {isRetraining ? <RefreshCw className="animate-spin" /> : <Database size={18} />}
              {isRetraining ? "REPROGRAMMING..." : "RETRAIN_MODEL"}
            </div>
          </button>
        </div>

        {/* Center: Neural Visualization */}
        <div className="lg:col-span-6 space-y-10">
          <section className="bg-black/60 border border-white/5 rounded-sm overflow-visible relative min-h-[480px] pt-10 flex flex-col justify-center backdrop-blur-xl">
             <div className="absolute top-6 left-6 z-10 flex gap-3">
                <div className="px-3 py-1 bg-terminal-green/10 border border-terminal-green/20 text-terminal-green text-[10px] font-mono flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-terminal-green rounded-full animate-ping" />
                  REAL_TIME_VIZ
                </div>
                <div className="px-3 py-1 bg-white/5 border border-white/10 text-white/30 text-[10px] font-mono">
                  SAMPLES: {metrics[metrics.length-1]?.recorded_at.slice(11, 19)}
                </div>
             </div>
             
             <div className="flex-grow pt-8 scale-110">
               <DriftSphere driftScore={driftScore} />
             </div>
             
             {/* HUD elements */}
             <div className="absolute inset-0 pointer-events-none" 
               style={{ backgroundImage: 'linear-gradient(rgba(0,255,159,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,159,0.1) 1px, transparent 1px)', backgroundSize: '60px 60px', backgroundPosition: 'center' }} />
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <MetricCard label="Current Accuracy" value={metrics[metrics.length-1]?.accuracy || 0} index={0} trend={+1.2} />
            <MetricCard label="F1 Stability" value={Math.max(0.4, (metrics[metrics.length-1]?.accuracy || 0) * 0.98)} index={1} trend={-0.4} />
          </div>
        </div>

        {/* Right: Telemetry & Logs */}
        <div className="lg:col-span-3 space-y-10">
          <section>
            <div className="flex justify-between items-end mb-6">
              <h3 className="text-[11px] uppercase text-white/40 font-mono tracking-[0.2em] flex items-center gap-2">
                <Activity size={14} /> TELEMETRY_HISTORY
              </h3>
              <div className="text-[9px] font-mono text-terminal-green/40">WINDOW: 50_REQ</div>
            </div>
            <PerformanceChart data={metrics} />
          </section>

          <section className="bg-black/80 border border-white/10 p-6 rounded-sm h-[360px] relative overflow-hidden">
             <div className="absolute top-0 right-0 w-32 h-32 bg-terminal-green/5 blur-3xl rounded-full" />
             <h3 className="text-[11px] uppercase text-white/40 font-mono tracking-widest mb-6 border-b border-white/5 pb-4">CORE_LOGS</h3>
             <div className="font-mono text-[10px] space-y-3 text-terminal-green/70 overflow-y-auto h-[260px] pr-2 scrollbar-hide">
                <div className="opacity-40">{" >> "} [SYS_BOOT] Handshake verified with PG_CLOUD</div>
                <div className="opacity-40">{" >> "} [AUTH] Token refreshed for 'HRISHIKESH'</div>
                <div className="flex gap-2">
                  <span className="text-white/30 shrink-0">[{new Date().toLocaleTimeString()}]:</span>
                  <span>Fetching manifest '{selectedModel?.id ? (selectedModel.id.length > 8 ? selectedModel.id.slice(0, 8) + '...' : selectedModel.id) : 'NONE'}'</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-white/30 shrink-0">[{new Date().toLocaleTimeString()}]:</span>
                  <span className="text-terminal-green">READY :: Listening for data stream...</span>
                </div>
                {alerts.slice(0, 3).map((a, index) => (
                  <div key={a.id || `alert-${index}`} className="text-terminal-red flex gap-2">
                    <span className="text-terminal-red/30 shrink-0">[WARN]:</span>
                    <span>{a.alert_type} :: {a.severity}</span>
                  </div>
                ))}
                {metrics.slice(-2).map((m, index) => (
                  <div key={m.id || `${m.model_id}-${m.recorded_at}-${index}`} className="flex gap-2 opacity-60">
                    <span className="text-white/20 shrink-0">[{m.recorded_at.slice(11, 19)}]:</span>
                    <span>INGESTED_PKT [ACC: {(m.accuracy * 100).toFixed(2)}%]</span>
                  </div>
                ))}
                <div className="animate-pulse inline-block w-2 h-3 bg-terminal-green/50 ml-1" />
             </div>
          </section>
        </div>
      </div>

      {/* Footer System Status */}
      <footer className="mt-16 pt-10 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex flex-wrap items-center justify-center gap-10 text-[11px] font-mono text-white/20 uppercase tracking-[0.3em]">
           <div className="flex items-center gap-2">
             <div className="w-1.5 h-1.5 bg-terminal-green rounded-full shadow-[0_0_8px_#00ff9f]" />
             ANTIGRAVITY_ENCRYPTION_SET
           </div>
           <div>PRIVACY_SHIELD_V2_ACTIVE</div>
           <div>LATENCY: 12ms</div>
        </div>
        <div className="text-[10px] font-mono text-terminal-green/30 italic">
           DRIFT-WATCH DATA CENTER // NODE: AIS-775D-NMA-BKUC
        </div>
      </footer>
    </div>
  );
}

