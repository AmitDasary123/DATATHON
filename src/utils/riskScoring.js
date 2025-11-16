/**
 * Clinical risk scoring algorithm
 */

import { parseValue } from './csvParser';

export const calculateRiskScore = (patient) => {
  let score = 0;
  
  // Respiratory Rate
  const rr = parseValue(patient.respiratoryRate);
  if (rr !== null) {
    if (rr < 8 || rr > 24) {
      score += 2;
    } else if (rr < 12 || rr > 20) {
      score += 1;
    }
  }
  
  // O2 Saturation
  const o2 = parseValue(patient.oxygenSaturation);
  if (o2 !== null) {
    if (o2 < 88) {
      score += 3;
    } else if (o2 < 92) {
      score += 2;
    } else if (o2 < 95) {
      score += 1;
    }
  }
  
  // Blood Pressure (Systolic)
  const bp = parseValue(patient.bloodPressure);
  if (bp !== null) {
    if (bp < 90 || bp > 160) {
      score += 2;
    } else if (bp < 100 || bp > 140) {
      score += 1;
    }
  }
  
  // Heart Rate
  const hr = parseValue(patient.heartRate);
  if (hr !== null) {
    if (hr < 50 || hr > 120) {
      score += 2;
    } else if (hr < 60 || hr > 100) {
      score += 1;
    }
  }
  
  return score;
};

// NEWS2 scoring (rule-based) and explainable contributions
export const calculateNEWS2 = (patient) => {
  // https://www.rcplondon.ac.uk/projects/outputs/national-early-warning-score-news-2
  const rr = parseValue(patient.respiratoryRate);
  const o2 = parseValue(patient.oxygenSaturation);
  const sbp = parseValue(patient.bloodPressure);
  const hr = parseValue(patient.heartRate);
  const temp = parseValue(patient.raw?.Temperature ?? patient.temperature);
  const loc = (patient.raw?.LOC ?? patient.raw?.AVPU ?? '').toString().toUpperCase();
  const oxygenScale = parseValue(patient.raw?.Oxygen_Therapy ?? patient.raw?.oxygen_therapy ?? patient.raw?.oxygen_scale);

  const contributions = {
    respiratoryRate: 0,
    oxygenSaturation: 0,
    oxygenTherapy: 0,
    systolicBP: 0,
    heartRate: 0,
    temperature: 0,
    consciousness: 0
  };

  // RR
  if (rr != null) {
    if (rr <= 8) contributions.respiratoryRate = 3;
    else if (rr >= 9 && rr <= 11) contributions.respiratoryRate = 1;
    else if (rr >= 12 && rr <= 20) contributions.respiratoryRate = 0;
    else if (rr >= 21 && rr <= 24) contributions.respiratoryRate = 2;
    else if (rr >= 25) contributions.respiratoryRate = 3;
  }

  // SpO2 (NEWS2 uses two scales; we approximate Scale 1, and add oxygenTherapy component below)
  if (o2 != null) {
    if (o2 <= 91) contributions.oxygenSaturation = 3;
    else if (o2 >= 92 && o2 <= 93) contributions.oxygenSaturation = 2;
    else if (o2 >= 94 && o2 <= 95) contributions.oxygenSaturation = 1;
    else if (o2 >= 96) contributions.oxygenSaturation = 0;
  }

  // Oxygen therapy scaling (0 room air, 1 low-flow, 2 high-flow, 3 NIV, 4 MV)
  if (oxygenScale != null) {
    if (oxygenScale === 0) contributions.oxygenTherapy = 0;
    else if (oxygenScale === 1) contributions.oxygenTherapy = 2;
    else if (oxygenScale === 2) contributions.oxygenTherapy = 3;
    else if (oxygenScale >= 3) contributions.oxygenTherapy = 4;
  }

  // Systolic BP
  if (sbp != null) {
    if (sbp <= 90) contributions.systolicBP = 3;
    else if (sbp >= 91 && sbp <= 100) contributions.systolicBP = 2;
    else if (sbp >= 101 && sbp <= 110) contributions.systolicBP = 1;
    else if (sbp >= 111 && sbp <= 219) contributions.systolicBP = 0;
    else if (sbp >= 220) contributions.systolicBP = 3;
  }

  // Heart Rate
  if (hr != null) {
    if (hr <= 40) contributions.heartRate = 3;
    else if (hr >= 41 && hr <= 50) contributions.heartRate = 1;
    else if (hr >= 51 && hr <= 90) contributions.heartRate = 0;
    else if (hr >= 91 && hr <= 110) contributions.heartRate = 1;
    else if (hr >= 111 && hr <= 130) contributions.heartRate = 2;
    else if (hr >= 131) contributions.heartRate = 3;
  }

  // Temperature (Celsius assumed if provided; if F provided, convert)
  let t = temp;
  if (t != null && t > 45) {
    // Likely Fahrenheit, convert to C
    t = (t - 32) * (5 / 9);
  }
  if (t != null) {
    if (t <= 35.0) contributions.temperature = 3;
    else if (t >= 35.1 && t <= 36.0) contributions.temperature = 1;
    else if (t >= 36.1 && t <= 38.0) contributions.temperature = 0;
    else if (t >= 38.1 && t <= 39.0) contributions.temperature = 1;
    else if (t >= 39.1) contributions.temperature = 2;
  }

  // Level of consciousness (AVPU or similar)
  if (loc) {
    // Any change (not Alert) scores 3
    contributions.consciousness = (loc.includes('V') || loc.includes('P') || loc.includes('U') || loc.includes('Y')) ? 3 : 0;
  }

  const news2 = Object.values(contributions).reduce((a, b) => a + b, 0);
  return { news2, contributions };
};

export const explainableRisk = (patient) => {
  const rr = parseValue(patient.respiratoryRate);
  const o2 = parseValue(patient.oxygenSaturation);
  const sbp = parseValue(patient.bloodPressure);
  const hr = parseValue(patient.heartRate);

  // Rule-based linear contributions scaled to 0–100 (heuristic)
  const contrib = {
    oxygenSaturation: o2 == null ? 0 : Math.max(0, 100 - o2) * 1.2, // lower SpO2 -> higher risk
    heartRate: hr == null ? 0 : (hr > 100 ? (hr - 100) * 0.7 : (60 - Math.min(hr, 60)) * 0.7),
    systolicBP: sbp == null ? 0 : (sbp > 140 ? (sbp - 140) * 0.4 : (100 - Math.min(sbp, 100)) * 0.5),
    respiratoryRate: rr == null ? 0 : (rr > 20 ? (rr - 20) * 1.0 : (12 - Math.min(rr, 12)) * 1.0)
  };

  const raw = Object.values(contrib).reduce((a, b) => a + b, 0);
  const score100 = Math.min(100, Math.max(0, Math.round(raw)));
  return { score100, contrib };
};

export const classifyRisk = (score) => {
  if (score === 0) return 'Normal';
  if (score <= 2) return 'Low';
  if (score <= 4) return 'Medium';
  return 'High';
};

export const getRiskColor = (riskLevel) => {
  const colors = {
    Normal: '#10b981',
    Low: '#3b82f6',
    Medium: '#f59e0b',
    High: '#ef4444'
  };
  return colors[riskLevel] || '#6b7280';
};

export const calculateFeatureImportance = (patients) => {
  // Separate high-risk and normal patients
  const highRisk = patients.filter(p => p.predictedRisk === 'High');
  const normal = patients.filter(p => p.predictedRisk === 'Normal');
  
  if (highRisk.length === 0 || normal.length === 0) {
    return {
      respiratoryRate: 0,
      oxygenSaturation: 0,
      bloodPressure: 0,
      heartRate: 0
    };
  }
  
  // Calculate averages
  const getAvg = (arr, key) => {
    const values = arr.map(p => parseValue(p[key])).filter(v => v !== null);
    return values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  };
  
  const highRiskAvg = {
    respiratoryRate: getAvg(highRisk, 'respiratoryRate'),
    oxygenSaturation: getAvg(highRisk, 'oxygenSaturation'),
    bloodPressure: getAvg(highRisk, 'bloodPressure'),
    heartRate: getAvg(highRisk, 'heartRate')
  };
  
  const normalAvg = {
    respiratoryRate: getAvg(normal, 'respiratoryRate'),
    oxygenSaturation: getAvg(normal, 'oxygenSaturation'),
    bloodPressure: getAvg(normal, 'bloodPressure'),
    heartRate: getAvg(normal, 'heartRate')
  };
  
  // Calculate importance as percentage difference
  const importance = {};
  const features = ['respiratoryRate', 'oxygenSaturation', 'bloodPressure', 'heartRate'];
  
  features.forEach(feature => {
    const diff = Math.abs(highRiskAvg[feature] - normalAvg[feature]);
    const base = normalAvg[feature] || 1;
    importance[feature] = Math.min(100, (diff / base) * 100);
  });
  
  // Normalize to 0-100 scale
  const maxImportance = Math.max(...Object.values(importance));
  if (maxImportance > 0) {
    Object.keys(importance).forEach(key => {
      importance[key] = (importance[key] / maxImportance) * 100;
    });
  }
  
  return importance;
};

export const calculateModelAccuracy = (patients) => {
  const withGroundTruth = patients.filter(p => p.actualRisk);
  if (withGroundTruth.length === 0) return null;
  
  const correct = withGroundTruth.filter(
    p => p.predictedRisk === p.actualRisk
  ).length;
  
  return (correct / withGroundTruth.length) * 100;
};

