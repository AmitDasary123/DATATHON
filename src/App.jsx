import { useState, useMemo, useEffect } from 'react';
import Landing from './components/Landing';
import Dashboard from './components/Dashboard';
import PatientPortal from './components/PatientPortal';
import { parseCSV, parseValue } from './utils/csvParser';
import Portfolio from './portfolio/Portfolio';
import { calculateRiskScore, classifyRisk } from './utils/riskScoring';
import { Activity, Heart } from 'lucide-react';

function App() {
  const [csvData, setCsvData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState(() => {
    return window.location.pathname.startsWith('/portfolio') ? 'portfolio' : 'patient';
  }); // 'patient' | 'dashboard' | 'portfolio'

  // Automatically load CSV file on mount
  useEffect(() => {
    let isMounted = true;
    
    const loadCSVFile = async () => {
      try {
        setError(null);
        setLoading(true);
        
        // Fetch the CSV file from public folder
        const response = await fetch('/Health_Risk_Dataset.csv');
        if (!response.ok) {
          throw new Error(`Failed to load CSV file: ${response.status} ${response.statusText}`);
        }
        const csvText = await response.text();
        
        if (!csvText || csvText.trim().length === 0) {
          throw new Error('CSV file is empty');
        }
        
        // Process the CSV data in chunks to avoid blocking the UI
        try {
          const { rows, columns } = parseCSV(csvText);
          
          if (!rows || rows.length === 0) {
            throw new Error('No patient data found in CSV file');
          }
          
          // Process patients in batches to prevent UI blocking
          const processBatch = (startIndex, batchSize) => {
            const endIndex = Math.min(startIndex + batchSize, rows.length);
            const batch = [];
            
            for (let i = startIndex; i < endIndex; i++) {
              const row = rows[i];
              // Extract values
              const patient = {
                index: row.index,
                respiratoryRate: row.respiratoryRate,
                oxygenSaturation: row.oxygenSaturation,
                heartRate: row.heartRate,
                bloodPressure: row.bloodPressure,
                riskLevel: row.riskLevel,
                raw: row.raw
              };

              // Calculate model risk score (kept for reference only)
              const riskScore = calculateRiskScore(patient);
              const modelPredictedRisk = classifyRisk(riskScore);
              
              // Normalize actual risk level if available
              let actualRisk = null;
              if (patient.riskLevel) {
                const normalized = patient.riskLevel.toString().trim();
                // Strictly accept only CSV-provided High/Medium/Low
                if (['Low', 'Medium', 'High'].includes(normalized)) {
                  actualRisk = normalized;
                }
              }

              batch.push({
                ...patient,
                riskScore,
                // Use CSV label only; do not fallback to model
                predictedRisk: actualRisk ?? '',
                modelPredictedRisk,
                actualRisk
              });
            }
            
            return batch;
          };
          
          // Process all patients in a single batch for speed
          const processedPatients = processBatch(0, rows.length);
          
          if (isMounted) {
            // Use setTimeout to ensure loading screen renders first
            setTimeout(() => {
              if (isMounted) {
                setCsvData(processedPatients);
                setLoading(false);
              }
            }, 100);
          }
        } catch (err) {
          if (isMounted) {
            setError(err.message || 'Failed to parse CSV file');
            setLoading(false);
          }
          console.error('CSV parsing error:', err);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Failed to load CSV file. Please check if the file exists.');
          setLoading(false);
        }
        console.error('CSV loading error:', err);
      }
    };

    loadCSVFile();
    
    return () => {
      isMounted = false;
    };
  }, []);

  const handleFileUpload = (csvText) => {
    try {
      setError(null);
      setLoading(true);
      
      // Simulate processing delay for better UX
      setTimeout(() => {
        try {
          const { rows, columns } = parseCSV(csvText);
          
          // Process each patient
          const processedPatients = rows.map(row => {
        // Extract values
        const patient = {
          index: row.index,
          respiratoryRate: row.respiratoryRate,
          oxygenSaturation: row.oxygenSaturation,
          heartRate: row.heartRate,
          bloodPressure: row.bloodPressure,
          riskLevel: row.riskLevel,
          raw: row.raw
        };

        // Calculate model risk score (kept for reference only)
        const riskScore = calculateRiskScore(patient);
        const modelPredictedRisk = classifyRisk(riskScore);
        
        // Normalize actual risk level if available
        let actualRisk = null;
        if (patient.riskLevel) {
          const normalized = patient.riskLevel.toString().trim();
          // Strictly accept only CSV-provided High/Medium/Low
          if (['Low', 'Medium', 'High'].includes(normalized)) {
            actualRisk = normalized;
          }
        }

        return {
          ...patient,
          riskScore,
          // Use CSV label only; do not fallback to model
          predictedRisk: actualRisk ?? '',
          modelPredictedRisk,
          actualRisk
        };
      });

          setCsvData(processedPatients);
          setLoading(false);
        } catch (err) {
          setError(err.message || 'Failed to parse CSV file');
          setLoading(false);
          console.error('CSV parsing error:', err);
        }
      }, 800);
    } catch (err) {
      setError(err.message || 'Failed to parse CSV file');
      setLoading(false);
      console.error('CSV parsing error:', err);
    }
  };

  const handleReset = () => {
    setCsvData(null);
    setError(null);
    setLoading(false);
  };

  // Always show loading screen while loading
  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5f5f7] flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-20 h-20 bg-[#007aff] bg-opacity-10 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <Activity className="w-10 h-10 text-[#007aff]" />
          </div>
          <h2 className="text-[22px] font-semibold text-black mb-2" style={{ letterSpacing: '-0.02em' }}>
            Loading Health Data
          </h2>
          <p className="text-[15px] text-[#8e8e93] mb-6">
            Processing patient records...
          </p>
          <div className="w-48 h-1 bg-[#e5e5ea] rounded-full overflow-hidden mx-auto">
            <div className="h-full bg-[#007aff] rounded-full animate-pulse"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#f5f5f7] flex items-center justify-center p-4">
        <div className="apple-card max-w-md w-full animate-scaleIn">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-[#ff3b30] bg-opacity-10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Activity className="w-8 h-8 text-[#ff3b30]" />
            </div>
            <h2 className="text-[22px] font-semibold text-black mb-2" style={{ letterSpacing: '-0.02em' }}>
              Error
            </h2>
            <p className="text-[15px] text-[#8e8e93]">{error}</p>
          </div>
          <button
            onClick={handleReset}
            className="apple-button w-full flex items-center justify-center gap-2"
          >
            <Heart className="w-5 h-5" />
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!csvData) {
    return <Landing onFileUpload={handleFileUpload} />;
  }

  // Show patient portal by default, with option to switch to dashboard/portfolio
  if (viewMode === 'patient') {
    return (
      <div>
        <div className="fixed top-4 right-4 z-50 flex gap-2">
          <button
            onClick={() => setViewMode('dashboard')}
            className="bg-white text-gray-700 px-4 py-2 rounded-lg shadow-lg font-semibold hover:bg-gray-50 transition-all border border-gray-200"
          >
            View Dashboard
          </button>
          <button
            onClick={() => {
              setViewMode('portfolio');
              window.history.pushState({}, '', '/portfolio');
            }}
            className="bg-white text-gray-700 px-4 py-2 rounded-lg shadow-lg font-semibold hover:bg-gray-50 transition-all border border-gray-200"
          >
            Portfolio
          </button>
        </div>
        <PatientPortal patients={csvData} />
      </div>
    );
  }

  if (viewMode === 'dashboard') {
    return (
      <div>
        <div className="fixed top-4 right-4 z-50 flex gap-2">
          <button
            onClick={() => setViewMode('patient')}
            className="bg-white text-gray-700 px-4 py-2 rounded-lg shadow-lg font-semibold hover:bg-gray-50 transition-all border border-gray-200"
          >
            Patient Portal
          </button>
          <button
            onClick={() => {
              setViewMode('portfolio');
              window.history.pushState({}, '', '/portfolio');
            }}
            className="bg-white text-gray-700 px-4 py-2 rounded-lg shadow-lg font-semibold hover:bg-gray-50 transition-all border border-gray-200"
          >
            Portfolio
          </button>
        </div>
        <Dashboard patients={csvData} onReset={handleReset} />
      </div>
    );
  }

  return <Portfolio />;
}

export default App;

