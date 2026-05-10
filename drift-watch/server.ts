/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";
import { v4 as uuidv4 } from "uuid";
import * as ss from "simple-statistics";

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // Initialize DB
  const db = new Database("driftwatch.db");

  // Create tables using SQLite equivalent of requested schema
  db.exec(`
    CREATE TABLE IF NOT EXISTS models (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      version TEXT NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS performance_metrics (
      id TEXT PRIMARY KEY,
      model_id TEXT NOT NULL,
      accuracy REAL,
      precision REAL,
      recall REAL,
      f1_score REAL,
      recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (model_id) REFERENCES models(id)
    );

    CREATE TABLE IF NOT EXISTS drift_logs (
      id TEXT PRIMARY KEY,
      model_id TEXT NOT NULL,
      ks_statistic REAL,
      psi_score REAL,
      drift_detected BOOLEAN,
      feature_name TEXT,
      recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (model_id) REFERENCES models(id)
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      model_id TEXT NOT NULL,
      alert_type TEXT CHECK(alert_type IN ('accuracy_drop', 'drift_detected')),
      message TEXT,
      triggered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      resolved BOOLEAN DEFAULT 0,
      FOREIGN KEY (model_id) REFERENCES models(id)
    );
  `);

  // Seed initial model if none exists
  const modelCount = db.prepare("SELECT count(*) as count FROM models").get() as { count: number };
  if (modelCount.count === 0) {
    db.prepare("INSERT INTO models (id, name, version, description) VALUES (?, ?, ?, ?)").run(
      uuidv4(),
      "Frazz-GPT 4o",
      "1.0.0",
      "Production LLM for customer sentiment analysis"
    );
  }

  // --- Drift Detection Utilities ---

  /**
   * Calculates Population Stability Index (PSI)
   * PSI = sum((Actual % - Expected %) * ln(Actual % / Expected %))
   */
  function calculatePSI(expected: number[], actual: number[]): number {
    const bins = 10;
    const min = Math.min(...expected, ...actual);
    const max = Math.max(...expected, ...actual);
    const binSize = (max - min) / bins;

    const getCounts = (data: number[]) => {
      const counts = new Array(bins).fill(0);
      data.forEach(val => {
        const binIndex = Math.min(Math.floor((val - min) / binSize), bins - 1);
        counts[binIndex]++;
      });
      return counts;
    };

    const expectedCounts = getCounts(expected);
    const actualCounts = getCounts(actual);
    const expectedTotal = expected.length;
    const actualTotal = actual.length;

    let psi = 0;
    const epsilon = 1e-10;

    for (let i = 0; i < bins; i++) {
      const expectedPct = (expectedCounts[i] / expectedTotal) + epsilon;
      const actualPct = (actualCounts[i] / actualTotal) + epsilon;
      psi += (actualPct - expectedPct) * Math.log(actualPct / expectedPct);
    }

    return psi;
  }

  /**
   * Basic Kolmogorov-Smirnov Test (Two-sample) implementation
   */
  function calculateKS(sample1: number[], sample2: number[]): number {
    const s1 = [...sample1].sort((a, b) => a - b);
    const s2 = [...sample2].sort((a, b) => a - b);
    const n1 = s1.length;
    const n2 = s2.length;
    
    const combined = Array.from(new Set([...s1, ...s2])).sort((a, b) => a - b);
    let maxDiff = 0;
    
    let i = 0, j = 0;
    combined.forEach(val => {
      while (i < n1 && s1[i] <= val) i++;
      while (j < n2 && s2[j] <= val) j++;
      const cdf1 = i / n1;
      const cdf2 = j / n2;
      maxDiff = Math.max(maxDiff, Math.abs(cdf1 - cdf2));
    });
    
    return maxDiff;
  }

  // --- API Routes ---

  app.get("/api/models", (req, res) => {
    const models = db.prepare("SELECT * FROM models").all();
    res.json(models);
  });

  app.post("/api/ingest-metrics", (req, res) => {
    const { model_id, accuracy, precision, recall, f1_score } = req.body;
    const id = uuidv4();
    
    const stmt = db.prepare(`
      INSERT INTO performance_metrics (id, model_id, accuracy, precision, recall, f1_score)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(id, model_id, accuracy, precision, recall, f1_score);

    // Trigger simulation (Auto-alerting)
    if (accuracy < 0.80) {
      db.prepare(`
        INSERT INTO alerts (id, model_id, alert_type, message)
        VALUES (?, ?, 'accuracy_drop', ?)
      `).run(uuidv4(), model_id, `Accuracy dropped to ${(accuracy * 100).toFixed(1)}% for model ${model_id}`);
    }

    res.json({ id, model_id, accuracy, recorded_at: new Date().toISOString() });
  });

  app.get("/api/metrics/:model_id", (req, res) => {
    const { model_id } = req.params;
    const limit = req.query.limit || 50;
    const metrics = db.prepare(`
      SELECT * FROM performance_metrics 
      WHERE model_id = ? 
      ORDER BY recorded_at DESC 
      LIMIT ?
    `).all(model_id, limit);
    res.json(metrics.reverse()); // Chronological for charts
  });

  app.post("/api/check-drift", (req, res) => {
    const { model_id, feature_name, training_data, live_data } = req.body;
    
    const ks_statistic = calculateKS(training_data, live_data);
    const psi_score = calculatePSI(training_data, live_data);
    const drift_detected = ks_statistic > 0.1 || psi_score > 0.2;

    const id = uuidv4();
    db.prepare(`
      INSERT INTO drift_logs (id, model_id, ks_statistic, psi_score, drift_detected, feature_name)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, model_id, ks_statistic, psi_score, drift_detected ? 1 : 0, feature_name);

    if (drift_detected) {
      db.prepare(`
        INSERT INTO alerts (id, model_id, alert_type, message)
        VALUES (?, ?, 'drift_detected', ?)
      `).run(uuidv4(), model_id, `Drift detected in feature '${feature_name}' (KS: ${ks_statistic.toFixed(3)}, PSI: ${psi_score.toFixed(3)})`);
    }

    res.json({ ks_statistic, psi_score, drift_detected });
  });

  app.post("/api/retrain/:model_id", (req, res) => {
    const { model_id } = req.params;
    
    // Increment version
    const model = db.prepare("SELECT version FROM models WHERE id = ?").get(model_id) as { version: string };
    const parts = model.version.split(".");
    parts[2] = (parseInt(parts[2]) + 1).toString();
    const newVersion = parts.join(".");

    db.prepare("UPDATE models SET version = ? WHERE id = ?").run(newVersion, model_id);

    // Insert fake high-accuracy metrics
    db.prepare(`
      INSERT INTO performance_metrics (id, model_id, accuracy, precision, recall, f1_score)
      VALUES (?, ?, 0.95, 0.94, 0.93, 0.94)
    `).run(uuidv4(), model_id);

    res.json({ status: "retrained", new_version: newVersion });
  });

  app.get("/api/alerts/:model_id", (req, res) => {
    const { model_id } = req.params;
    const alerts = db.prepare("SELECT * FROM alerts WHERE model_id = ? AND resolved = 0 ORDER BY triggered_at DESC").all(model_id);
    res.json(alerts);
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Drift-Watch Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error("Failed to start server:", err);
});
