import numpy as np
from scipy.stats import ks_2samp

def calculate_drift(training: list[float], live: list[float]) -> dict:
    training_arr = np.array(training)
    live_arr = np.array(live)
    
    # Kolmogorov-Smirnov Test
    ks_stat, ks_pvalue = ks_2samp(training_arr, live_arr)
    
    # PSI (Population Stability Index)
    # 1. Create 10 bins based on training data percentiles
    percentiles = np.linspace(0, 100, 11)
    bin_edges = np.unique(np.percentile(training_arr, percentiles))
    
    # Add -inf and inf to cover all possible values
    bin_edges = np.concatenate(([-np.inf], bin_edges[1:-1], [np.inf]))
    
    # 2. Calculate expected % per bin from training data
    expected_counts, _ = np.histogram(training_arr, bins=bin_edges)
    expected_percents = expected_counts / len(training_arr)
    
    # 3. Calculate actual % per bin from live data
    actual_counts, _ = np.histogram(live_arr, bins=bin_edges)
    actual_percents = actual_counts / len(live_arr)
    
    # 4. PSI Calculation with epsilon to avoid log(0)
    epsilon = 1e-10
    expected_percents = np.maximum(expected_percents, epsilon)
    actual_percents = np.maximum(actual_percents, epsilon)
    
    psi_values = (actual_percents - expected_percents) * np.log(actual_percents / expected_percents)
    psi_score = np.sum(psi_values)
    
    # Thresholds
    drift_detected = ks_stat > 0.1 or psi_score > 0.2
    
    if psi_score > 0.2 or ks_stat > 0.2:
        severity = "significant"
    elif psi_score > 0.1 or ks_stat > 0.1:
        severity = "slight"
    else:
        severity = "none"

    # Normalized 0-1 score for the frontend sphere
    # Based on common thresholds: KS 0.1-0.3 is typical range of interest
    drift_score = float(min(1.0, (ks_stat / 0.3) * 0.5 + (min(0.4, psi_score) / 0.4) * 0.5))

    return {
        "ks_statistic": float(ks_stat),
        "ks_pvalue": float(ks_pvalue),
        "psi_score": float(psi_score),
        "drift_score": drift_score,
        "drift_detected": bool(drift_detected),
        "severity": severity,
        "data_points": len(live)
    }
