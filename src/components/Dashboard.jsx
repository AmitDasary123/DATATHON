import { useMemo, useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import {
  Download,
  Users,
  AlertTriangle,
  TrendingUp,
  Activity,
  Upload,
  Heart,
  Sparkles
} from 'lucide-react';
import { getRiskColor, calculateFeatureImportance, calculateModelAccuracy } from '../utils/riskScoring';
import { exportToCSV } from '../utils/csvExport';

const Dashboard = ({ patients, onReset }) => {
  const [loaded, setLoaded] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setLoaded(true);
  }, []);
  // Calculate statistics
  const stats = useMemo(() => {
    const total = patients.length;
    const highRisk = patients.filter(p => p.predictedRisk === 'High').length;
    const mediumRisk = patients.filter(p => p.predictedRisk === 'Medium').length;
    const accuracy = calculateModelAccuracy(patients);
    
    return {
      total,
      highRisk,
      highRiskPercent: total > 0 ? (highRisk / total) * 100 : 0,
      mediumRisk,
      accuracy: accuracy !== null ? accuracy.toFixed(1) : 'N/A'
    };
  }, [patients]);

  // Risk distribution for bar chart
  const riskDistribution = useMemo(() => {
    const counts = {
      Normal: 0,
      Low: 0,
      Medium: 0,
      High: 0
    };
    
    patients.forEach(p => {
      counts[p.predictedRisk] = (counts[p.predictedRisk] || 0) + 1;
    });
    
    return Object.keys(counts).map(risk => ({
      name: risk,
      count: counts[risk]
    }));
  }, [patients]);

  // Risk percentages for pie chart
  const riskPercentages = useMemo(() => {
    const total = patients.length;
    if (total === 0) return [];
    
    const counts = {};
    patients.forEach(p => {
      counts[p.predictedRisk] = (counts[p.predictedRisk] || 0) + 1;
    });
    
    return Object.keys(counts).map(risk => ({
      name: risk,
      value: (counts[risk] / total) * 100
    }));
  }, [patients]);

  // Feature importance
  const featureImportance = useMemo(() => {
    return calculateFeatureImportance(patients);
  }, [patients]);

  // High-risk patients (first 20)
  const highRiskPatients = useMemo(() => {
    return patients
      .filter(p => p.predictedRisk === 'High')
      .slice(0, 20)
      .map(p => ({
        index: p.index,
        respiratoryRate: p.respiratoryRate || 'N/A',
        oxygenSaturation: p.oxygenSaturation || 'N/A',
        bloodPressure: p.bloodPressure || 'N/A',
        heartRate: p.heartRate || 'N/A',
        riskScore: p.riskScore,
        predictedRisk: p.predictedRisk
      }));
  }, [patients]);

  // Clinical reference ranges
  const referenceRanges = [
    {
      vital: 'Respiratory Rate',
      normal: '12-20 bpm',
      caution: '<12 or >20 bpm',
      danger: '<8 or >24 bpm'
    },
    {
      vital: 'O2 Saturation',
      normal: '≥95%',
      caution: '92-94%',
      danger: '<92%'
    },
    {
      vital: 'Blood Pressure',
      normal: '100-140 mmHg',
      caution: '<100 or >140 mmHg',
      danger: '<90 or >160 mmHg'
    },
    {
      vital: 'Heart Rate',
      normal: '60-100 bpm',
      caution: '<60 or >100 bpm',
      danger: '<50 or >120 bpm'
    }
  ];

  const handleExport = () => {
    setExporting(true);
    setTimeout(() => {
      exportToCSV(patients);
      setExporting(false);
    }, 300);
  };

  const COLORS = {
    Normal: '#10b981',
    Low: '#3b82f6',
    Medium: '#f59e0b',
    High: '#ef4444'
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] pb-20">
      {/* Header - Apple Style */}
      <div className="sticky top-0 z-50 bg-[#f5f5f7] border-b border-[#e5e5ea] pb-4 pt-6 px-4">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-[28px] font-semibold text-black mb-1" style={{ letterSpacing: '-0.02em' }}>
              Health Dashboard
            </h1>
            <p className="text-[13px] text-[#8e8e93]">From Vitals to Intervention</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleExport}
              disabled={exporting}
              className={`apple-button flex items-center gap-2 ${exporting ? 'opacity-75 cursor-not-allowed' : ''}`}
            >
              <Download className={`w-4 h-4 ${exporting ? 'animate-bounce-custom' : ''}`} />
              {exporting ? 'Exporting...' : 'Export'}
            </button>
            <button
              onClick={onReset}
              className="apple-button-secondary flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              New File
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">

        {/* Metric Cards - Apple Style */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <div className={`apple-card transition-all duration-200 active:scale-[0.98] ${loaded ? 'opacity-100' : 'opacity-0'}`} style={{ animationDelay: '0.05s' }}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="apple-label">Total</h3>
              <div className="w-8 h-8 bg-[#007aff] bg-opacity-10 rounded-[8px] flex items-center justify-center">
                <Users className="w-4 h-4 text-[#007aff]" />
              </div>
            </div>
            <p className="apple-metric text-[28px]">{stats.total}</p>
            <p className="apple-label mt-1">Patients</p>
          </div>

          <div className={`apple-card transition-all duration-200 active:scale-[0.98] ${loaded ? 'opacity-100' : 'opacity-0'}`} style={{ animationDelay: '0.1s' }}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="apple-label">High-Risk</h3>
              <div className="w-8 h-8 bg-[#ff3b30] bg-opacity-10 rounded-[8px] flex items-center justify-center">
                <AlertTriangle className="w-4 h-4 text-[#ff3b30]" />
              </div>
            </div>
            <p className="apple-metric text-[28px] text-[#ff3b30]">{stats.highRisk}</p>
            <p className="apple-label mt-1">{stats.highRiskPercent.toFixed(1)}%</p>
          </div>

          <div className={`apple-card transition-all duration-200 active:scale-[0.98] ${loaded ? 'opacity-100' : 'opacity-0'}`} style={{ animationDelay: '0.15s' }}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="apple-label">Accuracy</h3>
              <div className="w-8 h-8 bg-[#34c759] bg-opacity-10 rounded-[8px] flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-[#34c759]" />
              </div>
            </div>
            <p className="apple-metric text-[28px]">
              {stats.accuracy === 'N/A' ? (
                <span className="text-[#8e8e93]">—</span>
              ) : (
                <span className="text-[#34c759]">{stats.accuracy}%</span>
              )}
            </p>
            <p className="apple-label mt-1">Model</p>
          </div>

          <div className={`apple-card transition-all duration-200 active:scale-[0.98] ${loaded ? 'opacity-100' : 'opacity-0'}`} style={{ animationDelay: '0.2s' }}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="apple-label">Medium</h3>
              <div className="w-8 h-8 bg-[#ff9500] bg-opacity-10 rounded-[8px] flex items-center justify-center">
                <Activity className="w-4 h-4 text-[#ff9500]" />
              </div>
            </div>
            <p className="apple-metric text-[28px] text-[#ff9500]">{stats.mediumRisk}</p>
            <p className="apple-label mt-1">Risk</p>
          </div>
        </div>

        {/* Charts Row - Apple Style */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          {/* Risk Distribution Bar Chart */}
          <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ animationDelay: '0.25s' }}>
            <h2 className="text-[22px] font-semibold text-black mb-4" style={{ letterSpacing: '-0.02em' }}>
              Risk Distribution
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={riskDistribution}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#6366f1">
                  {riskDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[entry.name]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Risk Percentages Pie Chart */}
          <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ animationDelay: '0.3s' }}>
            <h2 className="text-[22px] font-semibold text-black mb-4" style={{ letterSpacing: '-0.02em' }}>
              Risk Percentages
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={riskPercentages}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value.toFixed(1)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {riskPercentages.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[entry.name]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Feature Importance and Reference Ranges */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          {/* Feature Importance */}
          <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ animationDelay: '0.35s' }}>
            <h2 className="text-[22px] font-semibold text-black mb-4" style={{ letterSpacing: '-0.02em' }}>
              Feature Importance
            </h2>
            <div className="space-y-4">
              {Object.entries(featureImportance).map(([feature, importance], index) => {
                const colors = ['#007aff', '#5856d6', '#af52de', '#34c759'];
                const color = colors[index % colors.length];
                return (
                  <div key={feature} className={`transition-all duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`} style={{ animationDelay: `${0.4 + index * 0.05}s` }}>
                    <div className="flex justify-between mb-2">
                      <span className="text-[15px] font-semibold text-black capitalize">
                        {feature.replace(/([A-Z])/g, ' $1').trim()}
                      </span>
                      <span className="text-[15px] font-semibold text-black">
                        {importance.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full bg-[#e5e5ea] rounded-full h-2 overflow-hidden">
                      <div
                        className="h-2 rounded-full transition-all duration-1000"
                        style={{ width: `${importance}%`, backgroundColor: color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Clinical Reference Ranges */}
          <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ animationDelay: '0.4s' }}>
            <h2 className="text-[22px] font-semibold text-black mb-4" style={{ letterSpacing: '-0.02em' }}>
              Reference Ranges
            </h2>
            <div className="space-y-3">
              {referenceRanges.map((range, index) => (
                <div
                  key={index}
                  className={`p-3 bg-[#f2f2f7] rounded-[10px] transition-all duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
                  style={{ animationDelay: `${0.45 + index * 0.05}s` }}
                >
                  <p className="text-[15px] font-semibold text-black mb-2">{range.vital}</p>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <p className="text-[11px] text-[#8e8e93] mb-1">Normal</p>
                      <p className="text-[13px] font-medium text-[#34c759]">{range.normal}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#8e8e93] mb-1">Caution</p>
                      <p className="text-[13px] font-medium text-[#ff9500]">{range.caution}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#8e8e93] mb-1">Danger</p>
                      <p className="text-[13px] font-medium text-[#ff3b30]">{range.danger}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* High-Risk Patients Table - Apple Style */}
        <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ animationDelay: '0.45s' }}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[22px] font-semibold text-black" style={{ letterSpacing: '-0.02em' }}>
              High-Risk Patients
            </h2>
            <span className="px-3 py-1 bg-[#ff3b30] bg-opacity-10 text-[#ff3b30] text-[13px] font-semibold rounded-[8px]">
              {highRiskPatients.length}
            </span>
          </div>
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            {highRiskPatients.length === 0 ? (
              <div className="text-center py-12">
                <AlertTriangle className="w-12 h-12 mx-auto mb-3 text-[#c7c7cc]" />
                <p className="text-[17px] font-semibold text-black mb-1">All Clear</p>
                <p className="text-[15px] text-[#8e8e93]">No high-risk patients found</p>
              </div>
            ) : (
              <div className="space-y-2">
                {highRiskPatients.map((patient, index) => (
                  <div
                    key={index}
                    className={`p-4 bg-[#f2f2f7] rounded-[12px] transition-all duration-200 active:scale-[0.98] ${loaded ? 'opacity-100' : 'opacity-0'}`}
                    style={{ animationDelay: `${0.5 + index * 0.02}s` }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[#ff3b30] bg-opacity-10 rounded-[10px] flex items-center justify-center">
                          <AlertTriangle className="w-5 h-5 text-[#ff3b30]" />
                        </div>
                        <div>
                          <p className="text-[17px] font-semibold text-black">Patient {patient.index}</p>
                          <p className="text-[13px] text-[#8e8e93]">Risk Score: {patient.riskScore}/10</p>
                        </div>
                      </div>
                      <span
                        className="px-3 py-1.5 rounded-[8px] text-[13px] font-semibold text-white"
                        style={{ backgroundColor: getRiskColor(patient.predictedRisk) }}
                      >
                        {patient.predictedRisk}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3 pt-3 border-t border-[#e5e5ea]">
                      <div>
                        <p className="text-[11px] text-[#8e8e93] mb-1">Respiratory</p>
                        <p className="text-[15px] font-medium text-black">{patient.respiratoryRate}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#8e8e93] mb-1">O2 Saturation</p>
                        <p className="text-[15px] font-medium text-black">{patient.oxygenSaturation}%</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#8e8e93] mb-1">Blood Pressure</p>
                        <p className="text-[15px] font-medium text-black">{patient.bloodPressure}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#8e8e93] mb-1">Heart Rate</p>
                        <p className="text-[15px] font-medium text-black">{patient.heartRate}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;


