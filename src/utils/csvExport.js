/**
 * CSV export utility
 */

export const exportToCSV = (patients, filename = 'health_risk_predictions.csv') => {
  const headers = ['Patient Index', 'Risk Score', 'Predicted Risk', 'Actual Risk', 'High Risk Flag'];
  
  const rows = patients.map(patient => [
    patient.index,
    patient.riskScore,
    patient.predictedRisk,
    patient.actualRisk || '',
    patient.predictedRisk === 'High' ? 'Yes' : 'No'
  ]);
  
  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
  ].join('\n');
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

