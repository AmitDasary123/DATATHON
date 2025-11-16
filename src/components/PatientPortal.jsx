import { useState, useEffect, useMemo } from 'react';
import { 
  User, 
  Search, 
  Activity, 
  Heart, 
  AlertTriangle, 
  TrendingUp,
  Stethoscope,
  Brain,
  Eye,
  FileText,
  Shield,
  ArrowRight,
  CheckCircle,
  XCircle,
  Info,
  Check,
  MessageCircle,
  Send,
  Calendar,
  Star,
  Sparkles
} from 'lucide-react';
import { getRiskColor, calculateRiskScore, classifyRisk, calculateNEWS2, explainableRisk } from '../utils/riskScoring';
import { parseValue } from '../utils/csvParser';
import HealthRing from './HealthRing';

const PatientPortal = ({ patients }) => {
  const [patientId, setPatientId] = useState('');
  const [searchId, setSearchId] = useState('');
  const [currentPatient, setCurrentPatient] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [searching, setSearching] = useState(false);
  const [completedTests, setCompletedTests] = useState(new Set());
  const [completedMeta, setCompletedMeta] = useState(new Map()); // testId -> { completedAt: string, approved: boolean }
  const [showDoctorChat, setShowDoctorChat] = useState(false);
  const [doctorMessage, setDoctorMessage] = useState('');
  const [doctorNotes, setDoctorNotes] = useState([]);
  const [showCelebration, setShowCelebration] = useState(false);
  const [lastCompletedTest, setLastCompletedTest] = useState(null);
  const [selectedTestForScheduling, setSelectedTestForScheduling] = useState(null);
  const [healthcareSystem, setHealthcareSystem] = useState('Stanford Health Care');
  const [zipCode, setZipCode] = useState('');
  const [zipLatLng, setZipLatLng] = useState(null);
  const [zipLoading, setZipLoading] = useState(false);
  const [zipError, setZipError] = useState('');
  const [adherence, setAdherence] = useState({
    medications: false,
    diet: false,
    activity: false,
    sleep: false,
    smokingCessation: false,
    alcoholModeration: false
  });
  const [showExplainInfo, setShowExplainInfo] = useState(false);
  const [points, setPoints] = useState(0);
  const [pointsToast, setPointsToast] = useState({ show: false, delta: 0, label: '' });
  const [showVisitPrep, setShowVisitPrep] = useState(false);
  const [highlightTestId, setHighlightTestId] = useState(null);
  const [streak, setStreak] = useState({ weeklyCount: 0, lastAction: null });
  const [milestone, setMilestone] = useState(null); // 'Bronze' | 'Silver' | 'Gold' | null

  useEffect(() => {
    setLoaded(true);
  }, []);

  // Reset completed tests when patient changes
  useEffect(() => {
    setCompletedTests(new Set());
    setCompletedMeta(new Map());
    setShowCelebration(false);
    setLastCompletedTest(null);
  }, [currentPatient]);

  // Provider directory by healthcare system and department
  const providerDirectory = useMemo(() => ({
    'Stanford Health Care': {
      primary: { doctor: 'Dr. Sarah Johnson', department: 'Primary Care' },
      genetics: { doctor: 'Dr. Giacone', department: 'Medical Genetics' },
      cardiology: { doctor: 'Dr. Michael Chen', department: 'Cardiology' },
      pulmonology: { doctor: 'Dr. Priya Nair', department: 'Pulmonology' },
      radiology: { doctor: 'Dr. Emily Park', department: 'Radiology' },
      nephrology: { doctor: 'Dr. James Patel', department: 'Nephrology' },
      endocrinology: { doctor: 'Dr. Laura Kim', department: 'Endocrinology' },
      laboratory: { doctor: 'Dr. Rachel Lee', department: 'Laboratory Medicine' }
    },
    'UCSF Health': {
      primary: { doctor: 'Dr. Ana Martinez', department: 'Primary Care' },
      genetics: { doctor: 'Dr. Robert Chang', department: 'Medical Genetics' },
      cardiology: { doctor: 'Dr. Daniel Wong', department: 'Cardiology' },
      pulmonology: { doctor: 'Dr. Sophia Nguyen', department: 'Pulmonology' },
      radiology: { doctor: 'Dr. Olivia Brooks', department: 'Radiology' },
      nephrology: { doctor: 'Dr. Ethan Rivera', department: 'Nephrology' },
      endocrinology: { doctor: 'Dr. Mia Thompson', department: 'Endocrinology' },
      laboratory: { doctor: 'Dr. Victor Allen', department: 'Laboratory Medicine' }
    },
    'Kaiser Permanente': {
      primary: { doctor: 'Dr. Grace Adams', department: 'Primary Care' },
      genetics: { doctor: 'Dr. Kevin Li', department: 'Medical Genetics' },
      cardiology: { doctor: 'Dr. Natalie Brown', department: 'Cardiology' },
      pulmonology: { doctor: 'Dr. Ahmed Hassan', department: 'Pulmonology' },
      radiology: { doctor: 'Dr. Zoe Carter', department: 'Radiology' },
      nephrology: { doctor: 'Dr. Marcus Young', department: 'Nephrology' },
      endocrinology: { doctor: 'Dr. Helena Rossi', department: 'Endocrinology' },
      laboratory: { doctor: 'Dr. Steven Ward', department: 'Laboratory Medicine' }
    }
  }), []);

  // Map a test to a department key for doctor lookup
  const getDepartmentKeyForTest = (test) => {
    const id = (test?.id || '').toLowerCase();
    const category = (test?.category || '').toLowerCase();
    // Genetics
    if (category.includes('genetic')) return 'genetics';
    // Cardiology vs Pulmonology in Heart & Lung
    if (category.includes('heart') || category.includes('lung')) {
      if (id.includes('ekg') || id.includes('ecg') || id.includes('echo') || id.includes('cardiac')) return 'cardiology';
      if (id.includes('spirometry') || id.includes('pulmonary') || id.includes('resp')) return 'pulmonology';
      // default to cardiology for heart & lung if ambiguous
      return 'cardiology';
    }
    // Imaging
    if (category.includes('imaging')) return 'radiology';
    // Urine
    if (category.includes('urine')) return 'nephrology';
    // Blood tests: route endocrine-related panels appropriately, otherwise laboratory
    if (category.includes('blood')) {
      if (id.includes('a1c') || id.includes('thyroid') || id.includes('tsh') || id.includes('t4')) return 'endocrinology';
      return 'laboratory';
    }
    // Physical / Assessment -> primary
    if (category.includes('physical') || category.includes('assessment')) return 'primary';
    return 'primary';
  };

  const getProviderForTest = (test) => {
    const org = providerDirectory[healthcareSystem] || providerDirectory['Stanford Health Care'];
    const key = getDepartmentKeyForTest(test);
    return org[key] || org.primary;
  };

  // Lightweight ZIP to lat/lng lookup (sample coverage; can be extended)
  const zipToLatLng = useMemo(() => ({
    '94305': { lat: 37.4275, lng: -122.1697 }, // Stanford
    '94304': { lat: 37.4220, lng: -122.1640 }, // Palo Alto
    '94025': { lat: 37.4549, lng: -122.1817 }, // Menlo Park
    '94063': { lat: 37.4836, lng: -122.2140 }, // Redwood City
    '95014': { lat: 37.3229, lng: -122.0322 }, // Cupertino
    '95110': { lat: 37.3524, lng: -121.9050 }, // San Jose
    '94107': { lat: 37.7693, lng: -122.3935 }  // SF
  }), []);

  // Sample hospitals directory with coordinates and departments
  const hospitalsDirectory = useMemo(() => ([
    {
      id: 'stanford-hospital',
      name: 'Stanford Health Care - Stanford Hospital',
      system: 'Stanford Health Care',
      website: 'https://stanfordhealthcare.org',
      departments: ['Medical Genetics', 'Cardiology', 'Pulmonology', 'Radiology', 'Nephrology', 'Endocrinology', 'Laboratory Medicine', 'Primary Care'],
      address: '300 Pasteur Dr, Stanford, CA 94305',
      phone: '(650) 723-4000',
      lat: 37.4336, lng: -122.1750
    },
    {
      id: 'stanford-outpatient',
      name: 'Stanford Health Care - Outpatient Center',
      system: 'Stanford Health Care',
      website: 'https://stanfordhealthcare.org/locations/outpatient-center-redwood-city.html',
      departments: ['Cardiology', 'Radiology', 'Laboratory Medicine', 'Primary Care'],
      address: '450 Broadway, Redwood City, CA 94063',
      phone: '(650) 498-6000',
      lat: 37.4850, lng: -122.2230
    },
    {
      id: 'ucsf-mission-bay',
      name: 'UCSF Medical Center at Mission Bay',
      system: 'UCSF Health',
      website: 'https://www.ucsfhealth.org/locations/ucsf-medical-center-at-mission-bay',
      departments: ['Medical Genetics', 'Cardiology', 'Radiology', 'Endocrinology', 'Laboratory Medicine', 'Primary Care'],
      address: '1825 Fourth St, San Francisco, CA 94158',
      phone: '(415) 476-1000',
      lat: 37.7680, lng: -122.3900
    },
    {
      id: 'kaiser-redwood',
      name: 'Kaiser Permanente Redwood City Medical Center',
      system: 'Kaiser Permanente',
      website: 'https://healthy.kaiserpermanente.org/northern-california/facilities/Redwood-City-Medical-Center-100164',
      departments: ['Cardiology', 'Pulmonology', 'Radiology', 'Laboratory Medicine', 'Primary Care'],
      address: '1150 Veterans Blvd, Redwood City, CA 94063',
      phone: '(650) 299-2000',
      lat: 37.4925, lng: -122.2290
    },
    {
      id: 'elcamino-mountainview',
      name: 'El Camino Health - Mountain View Hospital',
      system: 'El Camino Health',
      website: 'https://www.elcaminohealth.org/locations/mountain-view-hospital',
      departments: ['Cardiology', 'Radiology', 'Nephrology', 'Laboratory Medicine', 'Primary Care'],
      address: '2500 Grant Rd, Mountain View, CA 94040',
      phone: '(650) 940-7000',
      lat: 37.3686, lng: -122.0796
    }
  ]), []);

  const userLocation = useMemo(() => {
    const key = (zipCode || '').trim();
    return zipLatLng || zipToLatLng[key] || null;
  }, [zipCode, zipToLatLng, zipLatLng]);

  // Resolve any US ZIP to lat/lng (non-blocking). Falls back to local map if offline.
  useEffect(() => {
    const zip = (zipCode || '').trim();
    if (zip.length !== 5 || !/^[0-9]{5}$/.test(zip)) {
      setZipLatLng(null);
      setZipLoading(false);
      setZipError('');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setZipLoading(true);
        setZipError('');
        const res = await fetch(`https://api.zippopotam.us/us/${zip}`);
        if (!res.ok) throw new Error('ZIP not found');
        const data = await res.json();
        const place = (data.places && data.places[0]) || null;
        if (!place) throw new Error('Invalid response');
        const lat = parseFloat(place.latitude);
        const lng = parseFloat(place.longitude);
        if (!cancelled) setZipLatLng({ lat, lng });
      } catch (e) {
        if (!cancelled) {
          setZipLatLng(null);
          setZipError('Could not resolve ZIP. Showing approximate results.');
        }
      } finally {
        if (!cancelled) setZipLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [zipCode]);

  const haversineMiles = (a, b) => {
    if (!a || !b) return null;
    const toRad = (x) => (x * Math.PI) / 180;
    const R = 3958.8; // Earth radius in miles
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.asin(Math.sqrt(h));
    return R * c;
  };

  const nearbyHospitals = useMemo(() => {
    // If we have userLocation, compute distances and filter within 30 miles
    if (userLocation) {
      const filteredBySystem = hospitalsDirectory.filter(h => h.system === healthcareSystem);
      const source = filteredBySystem.length > 0 ? filteredBySystem : hospitalsDirectory;
      const withDistance = source.map(h => ({
        ...h,
        distance: haversineMiles(userLocation, { lat: h.lat, lng: h.lng })
      }));
      return withDistance
        .filter(h => h.distance != null && h.distance <= 50)
        .sort((a, b) => (a.distance || 0) - (b.distance || 0))
        .slice(0, 10);
    }
    // Only generate when ZIP is provided; otherwise, no results
    return [];
  }, [userLocation, hospitalsDirectory, healthcareSystem]);

  // Simulate doctor notes for demo
  useEffect(() => {
    if (currentPatient) {
      // Generate sample doctor notes based on patient risk level
      const riskLevel = currentPatient.predictedRisk || 'Normal';
      const notes = [];
      
      if (riskLevel === 'High') {
        notes.push({
          id: 1,
          date: new Date().toLocaleDateString(),
          doctor: 'Dr. Sarah Johnson',
          message: 'Patient shows elevated risk indicators. Recommend scheduling follow-up appointment within 2 weeks.',
          priority: 'High'
        });
      }
      
      if (currentPatient.riskScore >= 5) {
        notes.push({
          id: 2,
          date: new Date().toLocaleDateString(),
          doctor: 'Dr. Sarah Johnson',
          message: 'Please complete all essential tests and share results. We will review together in our next visit.',
          priority: 'Medium'
        });
      }
      
      notes.push({
        id: 3,
        date: new Date().toLocaleDateString(),
        doctor: 'Dr. Sarah Johnson',
        message: 'Keep up the good work on completing recommended tests! Each completed test helps us better understand your health.',
        priority: 'Low'
      });
      
      setDoctorNotes(notes);
    }
  }, [currentPatient]);

  // Create a lookup map for faster searching
  const patientLookup = useMemo(() => {
    const lookup = new Map();
    patients.forEach(p => {
      const pid = String(p.raw?.Patient_ID || p.index || '').toUpperCase();
      lookup.set(pid, p);
      // Also store without 'P' prefix for easier searching
      if (pid.startsWith('P')) {
        lookup.set(pid.substring(1), p);
      }
    });
    return lookup;
  }, [patients]);

  const handleSearch = () => {
    if (!searchId.trim()) return;
    
    setSearching(true);
    
    // Use setTimeout to allow UI to update first
    setTimeout(() => {
      try {
        // Normalize search - handle "P0522" or "0522" formats
        const normalizedSearch = searchId.trim().toUpperCase();
        const found = patientLookup.get(normalizedSearch) || 
                     patients.find(p => {
                       const pid = String(p.raw?.Patient_ID || p.index || '').toUpperCase();
                       return pid.endsWith(normalizedSearch) || pid.includes(normalizedSearch);
                     });

        if (found) {
          setCurrentPatient(found);
          setPatientId(searchId);
        } else {
          alert('Patient ID not found. Please check your ID and try again.');
        }
      } finally {
        setSearching(false);
      }
    }, 50); // Small delay to show loading state
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  // Get recommended tests based on patient data
  const recommendedTests = useMemo(() => {
    if (!currentPatient) return { all: [], grouped: {} };

    const tests = [];
    const riskScore = currentPatient.riskScore || 0;
    const predictedRisk = currentPatient.predictedRisk || 'Normal';
    const hr = parseValue(currentPatient.heartRate);
    const bp = parseValue(currentPatient.bloodPressure);
    const rr = parseValue(currentPatient.respiratoryRate);
    const o2 = parseValue(currentPatient.oxygenSaturation);
    const temp = parseValue(currentPatient.raw?.Temperature);
    const age = parseValue(currentPatient.raw?.Age || currentPatient.raw?.age);
    const isHigh = predictedRisk === 'High';
    const isMedium = predictedRisk === 'Medium';
    const isLow = predictedRisk === 'Low';
    const isNormal = predictedRisk === 'Normal';

    // ===== 1. VITAL SIGNS - Core Early-Warning Indicators =====
    // (Already displayed in patient summary, but recommend monitoring)

    // ===== RISK-STRATIFIED TEST STRATEGY =====
    // For Normal / very low-risk patients, recommend a lighter annual panel.
    if (isNormal && riskScore === 0) {
      // Core annual labs
      tests.push({
        id: 'cbc',
        name: 'Complete Blood Count (CBC)',
        category: 'Blood Tests',
        icon: Activity,
        priority: 'Standard',
        reason: 'Baseline screen for anemia and infections, recommended annually',
        color: 'from-blue-500 to-cyan-500',
        essential: true,
        note: 'For low-risk patients, this can often be done annually with your routine physical.'
      });

      tests.push({
        id: 'cmp',
        name: 'Comprehensive Metabolic Panel (CMP)',
        category: 'Blood Tests',
        icon: Activity,
        priority: 'Standard',
        reason: 'Checks liver, kidney, and electrolytes as part of annual wellness',
        color: 'from-green-500 to-teal-500',
        essential: true
      });

      // Age-based extras for prevention
      if (age && age >= 30) {
        tests.push({
          id: 'lipid-panel',
          name: 'Lipid Panel',
          category: 'Blood Tests',
          icon: Heart,
          priority: 'Standard',
          reason: 'Preventive cholesterol screening from age 30+ or earlier with risk factors',
          color: 'from-red-500 to-orange-500',
          essential: true
        });
      }

      if (age && age >= 35) {
        tests.push({
          id: 'a1c',
          name: 'Hemoglobin A1c',
          category: 'Blood Tests',
          icon: Activity,
          priority: 'Standard',
          reason: 'Screens for prediabetes/diabetes as part of midlife check-up',
          color: 'from-purple-500 to-pink-500',
          essential: false
        });
      }

      if (age && age >= 40) {
        tests.push({
          id: 'tsh-t4',
          name: 'Thyroid Panel (TSH + Free T4)',
          category: 'Blood Tests',
          icon: Activity,
          priority: 'Standard',
          reason: 'Thyroid screening in mid-life or if symptoms',
          color: 'from-indigo-500 to-purple-500',
          essential: false
        });
      }

      // Urinalysis + Physical + Lifestyle review for everyone
      tests.push({
        id: 'urinalysis',
        name: 'Urinalysis',
        category: 'Urine Tests',
        icon: Activity,
        priority: 'Standard',
        reason: 'Annual screen for kidney disease and diabetes',
        color: 'from-yellow-500 to-amber-500',
        essential: true
      });

      tests.push({
        id: 'physical-exam',
        name: 'Comprehensive Physical Examination',
        category: 'Physical Exam',
        icon: Stethoscope,
        priority: 'Standard',
        reason: 'Annual exam to catch subtle changes early',
        color: 'from-emerald-500 to-teal-500',
        essential: true
      });

      tests.push({
        id: 'lifestyle-history',
        name: 'Lifestyle & Family History Review',
        category: 'Assessment',
        icon: FileText,
        priority: 'Standard',
        reason: 'Tailors future tests based on your personal and family risks',
        color: 'from-gray-500 to-slate-500',
        essential: true
      });

      const groupedTests = tests.reduce((acc, test) => {
        const category = test.category || 'Other';
        if (!acc[category]) acc[category] = [];
        acc[category].push(test);
        return acc;
      }, {});

      return { all: tests, grouped: groupedTests };
    }

    // ===== 2. BLOOD TESTS - Most Powerful Early-Disease Detectors =====
    
    // General Health & Organ Function - more complete panel for Low/Medium/High risk
    tests.push({
      id: 'cbc',
      name: 'Complete Blood Count (CBC)',
      category: 'Blood Tests',
      icon: Activity,
      priority: 'High',
      reason: 'Detects infections, anemia, leukemia, and blood disorders',
      color: 'from-blue-500 to-cyan-500',
      essential: true,
      note: 'Baseline health assessment - detects infections, anemia, and blood cancers early'
    });

    tests.push({
      id: 'cmp',
      name: 'Comprehensive Metabolic Panel (CMP)',
      category: 'Blood Tests',
      icon: Activity,
      priority: 'High',
      reason: 'Assesses liver, kidney, electrolytes, and blood glucose',
      color: 'from-green-500 to-teal-500',
      essential: true,
      note: 'Essential for detecting liver disease, kidney dysfunction, and metabolic issues'
    });

    tests.push({
      id: 'lipid-panel',
      name: 'Lipid Panel',
      category: 'Blood Tests',
      icon: Heart,
      priority: bp > 140 || bp < 100 ? 'High' : 'Standard',
      reason: 'Measures cholesterol and cardiovascular risk',
      color: 'from-red-500 to-orange-500',
      essential: true,
      note: 'Critical for early detection of cardiovascular disease'
    });

    tests.push({
      id: 'a1c',
      name: 'Hemoglobin A1c',
      category: 'Blood Tests',
      icon: Activity,
      priority: 'High',
      reason: 'Detects diabetes and prediabetes before symptoms',
      color: 'from-purple-500 to-pink-500',
      essential: true,
      note: 'Screens for diabetes 3-6 months before traditional glucose tests show issues'
    });

    tests.push({
      id: 'tsh-t4',
      name: 'Thyroid Panel (TSH + Free T4)',
      category: 'Blood Tests',
      icon: Activity,
      priority: 'High',
      reason: 'Screens for thyroid disease affecting metabolism and energy',
      color: 'from-indigo-500 to-purple-500',
      essential: true
    });

    tests.push({
      id: 'crp-esr',
      name: 'CRP / ESR (Inflammation Markers)',
      category: 'Blood Tests',
      icon: Activity,
      priority: predictedRisk === 'High' ? 'High' : 'Standard',
      reason: 'Detects inflammation, autoimmune issues, and hidden infections',
      color: 'from-orange-500 to-red-500',
      essential: predictedRisk === 'High',
      note: 'Critical for early detection of autoimmune diseases and chronic inflammation'
    });

    tests.push({
      id: 'ferritin-iron',
      name: 'Ferritin & Iron Studies',
      category: 'Blood Tests',
      icon: Activity,
      priority: 'Standard',
      reason: 'Identifies different types of anemia',
      color: 'from-red-500 to-pink-500',
      essential: false
    });

    tests.push({
      id: 'vitamin-d',
      name: 'Vitamin D',
      category: 'Blood Tests',
      icon: Activity,
      priority: 'Standard',
      reason: 'Very common deficiency with widespread health impacts',
      color: 'from-yellow-500 to-orange-500',
      essential: false,
      note: 'Deficiency is extremely common and linked to many health issues'
    });

    tests.push({
      id: 'vitamin-b12',
      name: 'Vitamin B12',
      category: 'Blood Tests',
      icon: Brain,
      priority: 'Standard',
      reason: 'Detects neurological issues and anemia',
      color: 'from-cyan-500 to-blue-500',
      essential: false
    });

    // Early Signs of Serious Diseases
    tests.push({
      id: 'liver-enzymes',
      name: 'Liver Enzymes (ALT/AST)',
      category: 'Blood Tests',
      icon: Activity,
      priority: predictedRisk === 'High' ? 'High' : 'Standard',
      reason: 'Detects fatty liver, hepatitis, and liver damage',
      color: 'from-green-500 to-emerald-500',
      essential: predictedRisk === 'High'
    });

    tests.push({
      id: 'kidney-function',
      name: 'Kidney Function (Creatinine, BUN)',
      category: 'Blood Tests',
      icon: Activity,
      priority: predictedRisk === 'High' ? 'High' : 'Standard',
      reason: 'Early detection of kidney disease',
      color: 'from-blue-500 to-indigo-500',
      essential: predictedRisk === 'High'
    });

    // Cardiac markers if heart rate or BP abnormal
    if (hr > 100 || hr < 60 || bp > 140 || bp < 100 || predictedRisk === 'High') {
      tests.push({
        id: 'cardiac-markers',
        name: 'Cardiac Markers (Troponin, BNP)',
        category: 'Blood Tests',
        icon: Heart,
        priority: 'High',
        reason: 'Detects heart stress and heart failure early',
        color: 'from-red-500 to-pink-500',
        essential: true,
        note: 'Critical for detecting cardiac issues before structural damage occurs'
      });
    }

    // Blood lactate for high risk
    if (predictedRisk === 'High' || (temp && temp > 38.5)) {
      tests.push({
        id: 'blood-lactate',
        name: 'Blood Lactate',
        category: 'Blood Tests',
        icon: Activity,
        priority: 'High',
        reason: 'Detects severe infection and sepsis risk',
        color: 'from-red-600 to-pink-600',
        essential: true
      });
    }

    // ===== 5. HEART & LUNG FUNCTION TESTS =====
    
    // Cardiac Tests
    if (riskScore >= 1 || hr > 100 || hr < 60 || bp > 140 || bp < 100) {
      tests.push({
        id: 'ekg',
        name: 'Electrocardiogram (EKG/ECG)',
        category: 'Heart Tests',
        icon: Heart,
        priority: 'High',
        reason: 'Detects arrhythmias and early heart disease. Can identify cardiac abnormalities including genetic conditions like Fabry disease',
        color: 'from-red-500 to-pink-500',
        essential: true,
        note: 'EKG can reveal structural heart issues, arrhythmias, and may indicate genetic conditions like Fabry disease. Essential baseline in adulthood.'
      });

      // Echo if high risk or abnormal EKG
      if (predictedRisk === 'High' || riskScore >= 5) {
        tests.push({
          id: 'echocardiogram',
          name: 'Echocardiogram (Echo)',
          category: 'Heart Tests',
          icon: Heart,
          priority: 'High',
          reason: 'Detailed heart imaging to assess valve and heart muscle structure',
          color: 'from-red-500 to-pink-500',
          essential: true,
          note: 'Detects valve issues and heart muscle problems before symptoms'
        });
      }

      // Holter monitor for medium/high risk with heart issues
      if (predictedRisk === 'Medium' || predictedRisk === 'High') {
        tests.push({
          id: 'holter-monitor',
          name: '24-Hour Holter Monitor',
          category: 'Heart Tests',
          icon: Heart,
          priority: 'Medium',
          reason: 'Long-term heart rhythm tracking to catch intermittent arrhythmias',
          color: 'from-purple-500 to-pink-500',
          essential: false
        });
      }
    }

    // Respiratory Tests
    if (rr > 20 || rr < 12 || o2 < 95) {
      tests.push({
        id: 'pulse-ox',
        name: 'Pulse Oximetry Monitoring',
        category: 'Vital Signs',
        icon: Activity,
        priority: 'High',
        reason: 'Low oxygen saturation detected - continuous monitoring recommended',
        color: 'from-red-500 to-orange-500',
        essential: true
      });

      tests.push({
        id: 'spirometry',
        name: 'Spirometry (Pulmonary Function Test)',
        category: 'Lung Tests',
        icon: Activity,
        priority: 'Medium',
        reason: 'Detects asthma, COPD, and lung restriction',
        color: 'from-teal-500 to-cyan-500',
        essential: false
      });

      tests.push({
        id: 'peak-flow',
        name: 'Peak Flow Monitoring',
        category: 'Lung Tests',
        icon: Activity,
        priority: 'Standard',
        reason: 'Tracks airway obstruction trends over time',
        color: 'from-blue-500 to-cyan-500',
        essential: false
      });
    }

    // ===== 6. GENETIC / HEREDITARY SCREENING =====
    // High risk - comprehensive genetic testing
    if (predictedRisk === 'High' || riskScore >= 5 || (hr && (hr > 120 || hr < 50))) {
      tests.push({
        id: 'genetic-panel',
        name: 'Genetic Testing Panel',
        category: 'Genetic Screening',
        icon: Brain,
        priority: 'High',
        reason: 'Detects inherited conditions before symptoms. Can identify Fabry disease, cardiomyopathy, and metabolic disorders',
        color: 'from-purple-500 to-pink-500',
        essential: true,
        note: 'Critical for early detection of genetic conditions like Fabry disease, hypertrophic cardiomyopathy, Long QT syndrome, and metabolic disorders. Essential if family history or abnormal cardiac findings.'
      });

      tests.push({
        id: 'cardiomyopathy-genes',
        name: 'Cardiomyopathy Genetic Panel',
        category: 'Genetic Screening',
        icon: Heart,
        priority: hr > 120 || hr < 50 || bp > 160 ? 'High' : 'Medium',
        reason: 'Screens for inherited heart muscle diseases',
        color: 'from-red-500 to-pink-500',
        essential: hr > 120 || hr < 50 || bp > 160
      });

      tests.push({
        id: 'long-qt-panel',
        name: 'Long QT Genetic Panel',
        category: 'Genetic Screening',
        icon: Heart,
        priority: hr < 60 || hr > 100 ? 'Medium' : 'Standard',
        reason: 'Detects inherited arrhythmia syndromes',
        color: 'from-purple-500 to-indigo-500',
        essential: false
      });
    }

    // Additional imaging for high risk
    if (predictedRisk === 'High' || riskScore >= 5) {
      tests.push({
        id: 'ct-scan',
        name: 'CT Scan with Contrast',
        category: 'Imaging',
        icon: Eye,
        priority: 'High',
        reason: 'Comprehensive imaging to assess internal organ structure and identify potential issues',
        color: 'from-indigo-500 to-purple-500',
        essential: true,
        note: 'Can reveal structural abnormalities that may not be visible in standard tests'
      });

      tests.push({
        id: 'mri',
        name: 'MRI (if indicated)',
        category: 'Imaging',
        icon: Eye,
        priority: 'Standard',
        reason: 'Detailed soft tissue imaging for brain, spine, and tumors',
        color: 'from-blue-500 to-indigo-500',
        essential: false,
        note: 'Used when CT findings require further investigation'
      });
    }

    // Medium risk - additional monitoring
    if (predictedRisk === 'Medium' || riskScore >= 3) {
      tests.push({
        id: 'stress-test',
        name: 'Stress Test (Exercise ECG)',
        category: 'Heart Tests',
        icon: Activity,
        priority: 'Medium',
        reason: 'Evaluate heart function under physical stress',
        color: 'from-amber-500 to-orange-500',
        essential: false
      });
    }

    // ===== 3. URINE TESTS - High-Yield Early Detection =====
    tests.push({
      id: 'urinalysis',
      name: 'Urinalysis',
      category: 'Urine Tests',
      icon: Activity,
      priority: 'High',
      reason: 'Detects protein, glucose, blood, and infections - catches kidney disease years before symptoms',
      color: 'from-yellow-500 to-amber-500',
      essential: true,
      note: 'One of the highest-yield, low-cost early detection tools. Catches kidney disease, diabetes, UTIs, and more'
    });

    // ===== 4. IMAGING - Detects Structural Problems Early =====
    
    // Respiratory issues
    if (rr > 20 || rr < 12 || o2 < 95) {
      tests.push({
        id: 'chest-xray',
        name: 'Chest X-Ray',
        category: 'Imaging',
        icon: Eye,
        priority: 'Medium',
        reason: 'Assesses lung structure and detects lung disease',
        color: 'from-cyan-500 to-blue-500',
        essential: false
      });
    }

    // Abdominal ultrasound for high risk
    if (predictedRisk === 'High') {
      tests.push({
        id: 'abdominal-ultrasound',
        name: 'Abdominal Ultrasound',
        category: 'Imaging',
        icon: Eye,
        priority: 'High',
        reason: 'Detects fatty liver, kidney issues, gallbladder problems',
        color: 'from-green-500 to-teal-500',
        essential: true,
        note: 'Non-invasive way to detect structural abnormalities in organs'
      });

      tests.push({
        id: 'thyroid-ultrasound',
        name: 'Thyroid Ultrasound',
        category: 'Imaging',
        icon: Eye,
        priority: 'Medium',
        reason: 'Detects thyroid nodules and structural issues',
        color: 'from-blue-500 to-cyan-500',
        essential: false
      });
    }

    // ===== 7. PHYSICAL EXAM FINDINGS =====
    tests.push({
      id: 'physical-exam',
      name: 'Comprehensive Physical Examination',
      category: 'Physical Exam',
      icon: Stethoscope,
      priority: 'High',
      reason: 'Doctor inspects eyes, skin, nails, lymph nodes, abdomen, thyroid, heart and lung sounds',
      color: 'from-emerald-500 to-teal-500',
      essential: true,
      note: 'Catches early infection, cancer signs, autoimmune issues, anemia, thyroid disease, and more'
    });

    // ===== 8. LIFESTYLE & FAMILY HISTORY ASSESSMENT =====
    tests.push({
      id: 'lifestyle-history',
      name: 'Lifestyle & Family History Review',
      category: 'Assessment',
      icon: FileText,
      priority: 'High',
      reason: 'Critical for tailoring appropriate tests based on genetics, habits, exposures, and existing conditions',
      color: 'from-gray-500 to-slate-500',
      essential: true,
      note: 'Family genetics, diet, sleep, exercise, and exposures help determine which tests are most important'
    });

    // Group tests by category for better organization
    const groupedTests = tests.reduce((acc, test) => {
      const category = test.category || 'Other';
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(test);
      return acc;
    }, {});

    // Sort essentials first within each category, then by priority (High > Medium > Standard), then name
    const priorityWeight = (p) => (p === 'High' ? 2 : p === 'Medium' ? 1 : 0);
    Object.keys(groupedTests).forEach((cat) => {
      groupedTests[cat].sort((a, b) => {
        if ((b.essential ? 1 : 0) !== (a.essential ? 1 : 0)) {
          return (b.essential ? 1 : 0) - (a.essential ? 1 : 0);
        }
        const pwDiff = priorityWeight(b.priority) - priorityWeight(a.priority);
        if (pwDiff !== 0) return pwDiff;
        return (a.name || '').localeCompare(b.name || '');
      });
    });

    // Also sort the flat list for consistency with grouped ordering
    const allSorted = [...tests].sort((a, b) => {
      if ((b.essential ? 1 : 0) !== (a.essential ? 1 : 0)) {
        return (b.essential ? 1 : 0) - (a.essential ? 1 : 0);
      }
      const pwDiff = priorityWeight(b.priority) - priorityWeight(a.priority);
      if (pwDiff !== 0) return pwDiff;
      return (a.name || '').localeCompare(b.name || '');
    });

    return { all: allSorted, grouped: groupedTests };
  }, [currentPatient]);

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'High': return 'text-red-600 bg-red-100';
      case 'Medium': return 'text-amber-600 bg-amber-100';
      default: return 'text-blue-600 bg-blue-100';
    }
  };

  // Helper to compute next due date string based on test type/priority
  const computeNextDueDate = (test, completedAtStr) => {
    try {
      const completedAt = new Date(completedAtStr);
      if (Number.isNaN(completedAt.getTime())) return null;
      const next = new Date(completedAt);
      // Policy: Essential = 12 months; High = 6 months; Medium = 12 months; Standard = 24 months
      if (test?.essential) {
        next.setFullYear(next.getFullYear() + 1);
      } else if (test?.priority === 'High') {
        next.setMonth(next.getMonth() + 6);
      } else if (test?.priority === 'Medium') {
        next.setFullYear(next.getFullYear() + 1);
      } else {
        next.setFullYear(next.getFullYear() + 2);
      }
      return next.toLocaleDateString();
    } catch {
      return null;
    }
  };

  // Gamified points: award points per test type
  const getTestPoints = (test) => {
    if (test?.essential) return 50;
    if (test?.priority === 'High') return 30;
    if (test?.priority === 'Medium') return 20;
    return 10;
  };

  const showPoints = (delta, label) => {
    setPointsToast({ show: true, delta, label });
    setTimeout(() => setPointsToast({ show: false, delta: 0, label: '' }), 1400);
  };

  // Compute streak (actions in last 7 days)
  useEffect(() => {
    // Extract completion dates from meta
    const dates = Array.from(completedMeta.values())
      .map(m => new Date(m.completedAt))
      .filter(d => !Number.isNaN(d.getTime()));
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    const weeklyCount = dates.filter(d => d >= weekAgo && d <= now).length;
    setStreak(prev => ({ weeklyCount, lastAction: prev.lastAction }));
  }, [completedMeta]);

  // Update streak last action on points change (proxy for action)
  useEffect(() => {
    setStreak(prev => ({ ...prev, lastAction: new Date().toLocaleDateString() }));
  }, [points]);

  // Milestones from points
  useEffect(() => {
    const m = points >= 500 ? 'Gold' : points >= 250 ? 'Silver' : points >= 100 ? 'Bronze' : null;
    setMilestone(m);
  }, [points]);

  // Create a test lookup map for faster completion checking (ALWAYS CALL HOOKS)
  const testLookupMap = useMemo(() => {
    const map = new Map();
    if (recommendedTests.all) {
      recommendedTests.all.forEach(test => {
        map.set(test.id, test);
      });
    }
    return map;
  }, [recommendedTests.all]);

  // Calculate adjusted risk score based on completed tests (ALWAYS CALL HOOKS)
  const adjustedRiskScore = useMemo(() => {
    const baseRiskScore = currentPatient?.riskScore || 0;
    if (!currentPatient || completedTests.size === 0) {
      // Still allow lifestyle/treatment adherence to impact even before tests
      let lifestyleReduction = 0;
      if (adherence.medications) lifestyleReduction += 0.5;
      if (adherence.diet) lifestyleReduction += 0.3;
      if (adherence.activity) lifestyleReduction += 0.3;
      if (adherence.sleep) lifestyleReduction += 0.2;
      if (adherence.smokingCessation) lifestyleReduction += 0.4;
      if (adherence.alcoholModeration) lifestyleReduction += 0.2;
      const maxReduction = baseRiskScore * 0.7;
      const finalReduction = Math.min(lifestyleReduction, maxReduction);
      const adjusted = Math.max(0, baseRiskScore - finalReduction);
      return Math.round(adjusted * 10) / 10;
    }

    // Calculate reduction based on completed tests using lookup map
    let reduction = 0;
    completedTests.forEach(testId => {
      const test = testLookupMap.get(testId);
      const meta = completedMeta.get(testId);
      if (test) {
        // Essential tests reduce risk only after provider approval
        if (test.essential) {
          if (meta?.approved) {
            reduction += 0.5; // Each essential approved test reduces by 0.5 points
          }
        } else if (test.priority === 'High') {
          reduction += 0.3; // High priority tests reduce by 0.3 points
        } else if (test.priority === 'Medium') {
          reduction += 0.2; // Medium priority tests reduce by 0.2 points
        } else {
          reduction += 0.1; // Standard priority tests reduce by 0.1 points
        }
      }
    });

    // Lifestyle / treatment adherence reductions
    if (adherence.medications) reduction += 0.5;
    if (adherence.diet) reduction += 0.3;
    if (adherence.activity) reduction += 0.3;
    if (adherence.sleep) reduction += 0.2;
    if (adherence.smokingCessation) reduction += 0.4;
    if (adherence.alcoholModeration) reduction += 0.2;

    // Cap reduction at 70% of original score (you can't reduce below 30% of original)
    const maxReduction = baseRiskScore * 0.7;
    const finalReduction = Math.min(reduction, maxReduction);
    const adjusted = Math.max(0, baseRiskScore - finalReduction);

    return Math.round(adjusted * 10) / 10; // Round to 1 decimal place
  }, [currentPatient?.riskScore, completedTests, testLookupMap, completedMeta, adherence]);

  // Re-classify risk level based on unified 0–100 explainable score adjusted by interventions
  const { score100: explainScore100 } = useMemo(() => {
    return currentPatient ? explainableRisk(currentPatient) : { score100: 0 };
  }, [currentPatient]);

  // Convert the reduction achieved on the 0–10 scale into 0–100 scale and apply to explainable score
  const baseRiskScore = currentPatient?.riskScore || 0;
  const riskScore = adjustedRiskScore;
  const adjustedRiskScore100 = useMemo(() => {
    if (!currentPatient) return 0;
    const base10 = baseRiskScore; // original 0–10
    const adjusted10 = riskScore;  // adjusted 0–10
    const reduction10 = Math.max(0, base10 - adjusted10);
    const adjusted100 = Math.max(0, Math.round(explainScore100 - reduction10 * 10));
    return adjusted100;
  }, [currentPatient, baseRiskScore, riskScore, explainScore100]);

  // Map 0–100 to risk levels to keep both views consistent
  const classifyRisk100 = (s) => {
    if (s <= 0) return 'Normal';
    if (s <= 20) return 'Low';
    if (s <= 40) return 'Medium';
    return 'High';
  };

  const adjustedPredictedRisk = useMemo(() => classifyRisk100(adjustedRiskScore100), [adjustedRiskScore100]);

  // Calculate vitals for health rings (ALWAYS CALL, use safe defaults)
  const hr = currentPatient ? parseValue(currentPatient.heartRate) : null;
  const rr = currentPatient ? parseValue(currentPatient.respiratoryRate) : null;
  const o2 = currentPatient ? parseValue(currentPatient.oxygenSaturation) : null;
  const bp = currentPatient ? parseValue(currentPatient.bloodPressure) : null;
  const temp = currentPatient ? parseValue(currentPatient.raw?.Temperature) : null;

  // Early return AFTER all hooks are called
  if (!currentPatient) {
    return (
      <div className="min-h-screen bg-[#f5f5f7] flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <div className={`apple-card text-center transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            <div className="mb-8">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-[#007aff] bg-opacity-10 rounded-full mb-6">
                <User className="w-10 h-10 text-[#007aff]" />
              </div>
              <h1 className="text-3xl font-semibold text-black mb-2" style={{ letterSpacing: '-0.02em' }}>
                Health
              </h1>
              <p className="text-[#8e8e93] text-[15px] mb-1">
                Enter Patient ID
              </p>
            </div>

            <div className="space-y-4 mb-6">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#8e8e93] w-5 h-5" />
                <input
                  type="text"
                  value={searchId}
                  onChange={(e) => setSearchId(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Patient ID"
                  className="w-full pl-12 pr-4 py-4 text-[17px] bg-[#f2f2f7] border-0 rounded-[12px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#007aff] focus:ring-opacity-30 transition-all"
                />
              </div>
              <button
                onClick={handleSearch}
                disabled={searching}
                className={`apple-button w-full flex items-center justify-center gap-2 ${searching ? 'opacity-75 cursor-not-allowed' : ''}`}
              >
                {searching ? (
                  <>
                    <Activity className="w-5 h-5 animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    <Search className="w-5 h-5" />
                    Search
                  </>
                )}
              </button>
            </div>

            <div className="mt-6 p-4 bg-[#f2f2f7] rounded-[12px]">
              <div className="flex items-start gap-3">
                <Shield className="w-4 h-4 text-[#007aff] mt-0.5 flex-shrink-0" />
                <div className="text-left text-[13px] text-[#8e8e93]">
                  <p className="font-semibold text-black mb-1">Privacy Protected</p>
                  <p>Your information is secure and anonymized under HIPAA guidelines.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Now safe to use currentPatient - all hooks have been called
  const displayedRisk = currentPatient.predictedRisk || 'Unknown';
  const riskColor = getRiskColor(displayedRisk);

  // Health ring colors helper function (not a hook, safe to call conditionally)
  const getRingColor = (type, value) => {
    if (!value) return '#007aff';
    if (type === 'heart') {
      if (value < 60 || value > 100) return '#ff3b30'; // Red
      return '#34c759'; // Green
    }
    if (type === 'respiratory') {
      if (value < 12 || value > 20) return '#ff3b30';
      return '#34c759';
    }
    if (type === 'oxygen') {
      if (value < 95) return '#ff3b30';
      if (value < 98) return '#ff9500'; // Orange
      return '#34c759';
    }
    return '#007aff'; // Blue
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] pb-20">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-[#f5f5f7] border-b border-[#e5e5ea] pb-4 pt-6 px-4">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-[28px] font-semibold text-black mb-1" style={{ letterSpacing: '-0.02em' }}>
              Health
            </h1>
            <p className="text-[13px] text-[#8e8e93]">
              {String(currentPatient.raw?.Patient_ID || currentPatient.index || 'Unknown')}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-[10px] bg-[#e6f9f6] text-[#065f46] text-[12px] font-semibold border border-[#99f6e4]">
              {points} pts
            </div>
            <div className="hidden md:flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={5}
                value={zipCode}
                onChange={(e) => setZipCode(e.target.value.replace(/[^0-9]/g, '').slice(0,5))}
                placeholder="ZIP"
                className="w-[90px] text-[13px] bg-[#f2f2f7] border border-[#e5e5ea] rounded-[10px] px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#007aff] focus:ring-opacity-30"
                title="Enter ZIP to see nearby hospitals"
              />
            </div>
            <select
              value={healthcareSystem}
              onChange={(e) => setHealthcareSystem(e.target.value)}
              className="text-[13px] bg-[#f2f2f7] border border-[#e5e5ea] rounded-[10px] px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#007aff] focus:ring-opacity-30"
              title="Select your healthcare system"
            >
              <option>Stanford Health Care</option>
              <option>UCSF Health</option>
              <option>Kaiser Permanente</option>
            </select>
            <button
              onClick={() => {
                setCurrentPatient(null);
                setSearchId('');
                setPatientId('');
              }}
              className="apple-button-secondary flex items-center gap-2 px-4 py-2"
            >
              <XCircle className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        {/* Points Toast */}
        {pointsToast.show && (
          <div className="fixed bottom-6 right-6 z-50">
            <div className={`px-4 py-3 rounded-[12px] shadow-lg border text-white animate-scaleIn ${pointsToast.delta >= 0 ? 'bg-[#10b981] border-[#34d399]' : 'bg-[#ef4444] border-[#f87171]'}`}>
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold">{pointsToast.delta >= 0 ? `+${pointsToast.delta}` : pointsToast.delta} pts</span>
                <span className="text-[12px] opacity-90">{pointsToast.label}</span>
              </div>
            </div>
          </div>
        )}

        {/* Vitals Summary - Apple Health Style */}
        <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
          <h2 className="text-[22px] font-semibold text-black mb-4" style={{ letterSpacing: '-0.02em' }}>
            Vitals
          </h2>
          
          {/* Health Rings Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
            {/* Heart Rate */}
            <div className="flex flex-col items-center">
              <div className="relative mb-3 w-20 h-20 flex items-center justify-center">
                <HealthRing
                  value={hr || 0}
                  max={200}
                  color={getRingColor('heart', hr)}
                  size={80}
                  strokeWidth={6}
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <Heart className="w-6 h-6" style={{ color: getRingColor('heart', hr) }} />
                </div>
              </div>
              <p className="apple-metric text-[28px] font-semibold text-black">{hr || '—'}</p>
              <p className="apple-label mt-1">Heart Rate</p>
              <p className="text-[11px] text-[#8e8e93] mt-1">bpm</p>
            </div>

            {/* Respiratory Rate */}
            <div className="flex flex-col items-center">
              <div className="relative mb-3 w-20 h-20 flex items-center justify-center">
                <HealthRing
                  value={rr || 0}
                  max={40}
                  color={getRingColor('respiratory', rr)}
                  size={80}
                  strokeWidth={6}
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <Activity className="w-6 h-6" style={{ color: getRingColor('respiratory', rr) }} />
                </div>
              </div>
              <p className="apple-metric text-[28px] font-semibold text-black">{rr || '—'}</p>
              <p className="apple-label mt-1">Respiratory</p>
              <p className="text-[11px] text-[#8e8e93] mt-1">bpm</p>
            </div>

            {/* Oxygen Saturation */}
            <div className="flex flex-col items-center">
              <div className="relative mb-3 w-20 h-20 flex items-center justify-center">
                <HealthRing
                  value={o2 || 0}
                  max={100}
                  color={getRingColor('oxygen', o2)}
                  size={80}
                  strokeWidth={6}
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <TrendingUp className="w-6 h-6" style={{ color: getRingColor('oxygen', o2) }} />
                </div>
              </div>
              <p className="apple-metric text-[28px] font-semibold text-black">{o2 || '—'}</p>
              <p className="apple-label mt-1">Oxygen</p>
              <p className="text-[11px] text-[#8e8e93] mt-1">%</p>
            </div>

            {/* Blood Pressure */}
            <div className="flex flex-col items-center">
              <div className="relative mb-3 w-20 h-20 flex items-center justify-center">
                <HealthRing
                  value={bp || 0}
                  max={200}
                  color="#007aff"
                  size={80}
                  strokeWidth={6}
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <Activity className="w-6 h-6 text-[#007aff]" />
                </div>
              </div>
              <p className="apple-metric text-[28px] font-semibold text-black">{bp || '—'}</p>
              <p className="apple-label mt-1">Blood Pressure</p>
              <p className="text-[11px] text-[#8e8e93] mt-1">mmHg</p>
            </div>
          </div>

          {/* Risk Level - Apple Style with Progress Indicator */}
          <div className="pt-4 border-t border-[#e5e5ea]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex-1">
                <p className="apple-label mb-2">Risk Level</p>
                <div className="flex items-center gap-3 mb-2">
                  <span
                    className="px-4 py-2 rounded-[10px] text-[17px] font-semibold text-white transition-all duration-500 relative"
                    style={{ backgroundColor: riskColor }}
                  >
                    {showCelebration && (
                      <Sparkles className="absolute -top-2 -right-2 w-6 h-6 text-yellow-300 animate-pulse" />
                    )}
                    {displayedRisk}
                  </span>
                  <div className="flex flex-col">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[17px] font-semibold text-black">
                        {adjustedRiskScore100}
                      </span>
                      <span className="text-[13px] text-[#8e8e93]">/100</span>
                      {completedTests.size > 0 && riskScore < baseRiskScore && (
                        <span className="text-[13px] font-medium text-[#34c759] flex items-center gap-1 animate-fadeIn">
                          <TrendingUp className="w-3 h-3" />
                          -{((baseRiskScore - riskScore) * 10).toFixed(0)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                
                {/* Progress Bar for Risk Reduction */}
                {baseRiskScore > 0 && (
                  <div className="mt-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-[#8e8e93]">Risk Progress</span>
                      <span className="text-[11px] font-semibold text-[#34c759]">
                        {Math.round((1 - (adjustedRiskScore100 / Math.max(1, explainScore100))) * 100)}% improvement
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#e5e5ea] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#34c759] to-[#30d158] rounded-full transition-all duration-500 ease-out"
                        style={{ 
                          width: `${Math.min(100, Math.max(0, (1 - (adjustedRiskScore100 / Math.max(1, explainScore100))) * 100))}%` 
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
              {displayedRisk === 'High' && (
                <div className="flex items-center gap-2 px-3 py-2 bg-[#ff3b30] bg-opacity-10 rounded-[10px]">
                  <AlertTriangle className="w-5 h-5 text-[#ff3b30]" />
                  <span className="text-[13px] font-semibold text-[#ff3b30]">High Risk</span>
                </div>
              )}
            </div>
            {completedTests.size > 0 && (
              <div className="mt-3 p-3 bg-[#34c759] bg-opacity-10 rounded-[10px] border border-[#34c759] border-opacity-20">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-[#34c759]" />
                  <p className="text-[13px] font-semibold text-[#34c759]">
                    {completedTests.size} {completedTests.size === 1 ? 'test' : 'tests'} completed • 
                    Risk reduced from {baseRiskScore.toFixed(1)} to {riskScore.toFixed(1)}
                  </p>
                </div>
                {riskScore < baseRiskScore && (
                  <div className="mt-2 pt-2 border-t border-[#34c759] border-opacity-20">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#34c759]" />
                      <p className="text-[12px] text-[#34c759]">
                        {(baseRiskScore - riskScore).toFixed(1)} point{(baseRiskScore - riskScore) !== 1 ? 's' : ''} reduction! Keep completing tests for better health outcomes.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
            {/* Explainable Risk (0-100) and NEWS2 contributions */}
            <div className="mt-3 p-3 bg-[#f2f2f7] rounded-[10px] border border-[#e5e5ea]">
              {(() => {
                const { score100, contrib } = explainableRisk(currentPatient);
                const { news2, contributions } = calculateNEWS2(currentPatient);
                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[13px] text-[#8e8e93]">Explainable Risk Score (0–100)</p>
                        <button
                          type="button"
                          onClick={() => setShowExplainInfo(v => !v)}
                          className="text-[13px] text-[#8e8e93] underline-offset-2 hover:underline focus:outline-none"
                          aria-expanded={showExplainInfo}
                        >
                          {showExplainInfo ? 'Hide details' : 'Tap to learn more'}
                        </button>
                      </div>
                      <div
                        className="w-full h-3 bg-[#e5e5ea] rounded-full overflow-hidden cursor-pointer"
                        title="Overall risk score based on your current vitals"
                        onClick={() => setShowExplainInfo(v => !v)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setShowExplainInfo(v => !v); }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-700 ease-out"
                          style={{
                            width: `${adjustedRiskScore100}%`,
                            background: adjustedRiskScore100 >= 70 ? '#ff3b30' : adjustedRiskScore100 >= 40 ? '#ff9500' : '#34c759'
                          }}
                        />
                      </div>
                      <p className="text-[22px] font-semibold text-black">{adjustedRiskScore100}</p>
                      {showExplainInfo && (
                        <div className="p-3 rounded-[10px] border border-[#e5e5ea] bg-white text-[#4a4a4a] text-[12px] leading-relaxed">
                          This 0–100 score translates your vitals into a single, easy number. Higher means greater concern.
                          We combine your oxygen level, heart rate, blood pressure, and breathing rate using transparent,
                          rule-based math. Completing essential tests and following your plan lowers this score.
                        </div>
                      )}
                      <div className="space-y-2">
                        <p className="text-[12px] text-[#8e8e93]">What makes up your score</p>
                        {[
                          { label: 'Oxygen saturation', value: Math.max(0, Math.round(contrib.oxygenSaturation)) },
                          { label: 'Heart rate', value: Math.max(0, Math.round(contrib.heartRate)) },
                          { label: 'Systolic BP', value: Math.max(0, Math.round(contrib.systolicBP)) },
                          { label: 'Respiratory rate', value: Math.max(0, Math.round(contrib.respiratoryRate)) }
                        ].map((item, idx) => (
                          <div
                            key={item.label}
                            className="group"
                            title={`${item.label} contribution to risk`}
                          >
                            <div className="flex items-center justify-between text-[12px] text-[#8e8e93] mb-1">
                              <span>{item.label}</span>
                              <span className="font-semibold text-black">+{item.value}</span>
                            </div>
                            <div className="w-full h-2 bg-[#e5e5ea] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#007aff] rounded-full transition-all duration-700 ease-out group-hover:opacity-90"
                                style={{ width: `${Math.min(100, item.value)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-[13px] text-[#8e8e93] mb-1">
                        NEWS2 Early Warning Score
                      </p>
                      <p className="text-[22px] font-semibold text-black mb-2">{news2}</p>
                      <div className="grid grid-cols-2 gap-1 text-[12px] text-[#8e8e93]">
                        <button
                          className="text-left px-2 py-1 rounded-[8px] hover:bg-[#f2f2f7] active:scale-[0.99] transition"
                          title="Breathing rate per minute"
                        >
                          RR: +{contributions.respiratoryRate || 0}
                        </button>
                        <button
                          className="text-left px-2 py-1 rounded-[8px] hover:bg-[#f2f2f7] active:scale-[0.99] transition"
                          title="Blood oxygen level"
                        >
                          SpO₂: +{contributions.oxygenSaturation || 0}
                        </button>
                        <button
                          className="text-left px-2 py-1 rounded-[8px] hover:bg-[#f2f2f7] active:scale-[0.99] transition"
                          title="Oxygen support level (room air to ventilation)"
                        >
                          O₂ therapy: +{contributions.oxygenTherapy || 0}
                        </button>
                        <button
                          className="text-left px-2 py-1 rounded-[8px] hover:bg-[#f2f2f7] active:scale-[0.99] transition"
                          title="Systolic blood pressure"
                        >
                          SBP: +{contributions.systolicBP || 0}
                        </button>
                        <button
                          className="text-left px-2 py-1 rounded-[8px] hover:bg-[#f2f2f7] active:scale-[0.99] transition"
                          title="Heart beats per minute"
                        >
                          HR: +{contributions.heartRate || 0}
                        </button>
                        <button
                          className="text-left px-2 py-1 rounded-[8px] hover:bg-[#f2f2f7] active:scale-[0.99] transition"
                          title="Body temperature"
                        >
                          Temp: +{contributions.temperature || 0}
                        </button>
                        <button
                          className="text-left px-2 py-1 rounded-[8px] hover:bg-[#f2f2f7] active:scale-[0.99] transition"
                          title="Alert/Voice/Pain/Unresponsive"
                        >
                          Consciousness: +{contributions.consciousness || 0}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
            {/* Rule-based clinical pathway */}
            <div className="mt-3 p-3 bg-[#f2f2f7] rounded-[10px] border border-[#e5e5ea]">
              <div className="flex items-center justify-between">
                <p className="text-[13px] text-[#8e8e93]">Suggested Clinical Pathway (rule-based, not medical advice)</p>
                <span className="text-[11px] text-[#8e8e93]">Tap an item to see details</span>
              </div>
              {(() => {
                const cat = currentPatient.predictedRisk || adjustedPredictedRisk || 'Normal';
                if (cat === 'High') {
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {[
                        { t: 'Repeat vitals in 30 minutes', d: 'Re-check RR, SpO₂, BP, HR to track trajectory.' },
                        { t: 'Close observation', d: 'Increase monitoring frequency and watch for deterioration.' },
                        { t: 'Escalate to physician', d: 'Prompt clinician evaluation to determine next steps.' }
                      ].map((step) => (
                        <button
                          key={step.t}
                          className="text-left p-3 bg-white rounded-[10px] border border-[#e5e5ea] hover:shadow-sm active:scale-[0.99] transition"
                          title={step.d}
                        >
                          <p className="text-[13px] font-semibold text-black">{step.t}</p>
                          <p className="text-[12px] text-[#8e8e93]">{step.d}</p>
                        </button>
                      ))}
                    </div>
                  );
                } else if (cat === 'Medium') {
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {[
                        { t: 'Recheck vitals in 2 hours', d: 'Confirm stability or improvement before de-escalating.' },
                        { t: 'Plan outpatient follow-up', d: 'Arrange clinic follow-up to address risk factors.' }
                      ].map((step) => (
                        <button
                          key={step.t}
                          className="text-left p-3 bg-white rounded-[10px] border border-[#e5e5ea] hover:shadow-sm active:scale-[0.99] transition"
                          title={step.d}
                        >
                          <p className="text-[13px] font-semibold text-black">{step.t}</p>
                          <p className="text-[12px] text-[#8e8e93]">{step.d}</p>
                        </button>
                      ))}
                    </div>
                  );
                } else if (cat === 'Low') {
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {[
                        { t: 'Routine checks', d: 'Continue regular monitoring at standard intervals.' },
                        { t: 'Reinforce lifestyle', d: 'Diet, activity, sleep support to maintain low risk.' }
                      ].map((step) => (
                        <button
                          key={step.t}
                          className="text-left p-3 bg-white rounded-[10px] border border-[#e5e5ea] hover:shadow-sm active:scale-[0.99] transition"
                          title={step.d}
                        >
                          <p className="text-[13px] font-semibold text-black">{step.t}</p>
                          <p className="text-[12px] text-[#8e8e93]">{step.d}</p>
                        </button>
                      ))}
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      className="text-left p-3 bg-white rounded-[10px] border border-[#e5e5ea] hover:shadow-sm active:scale-[0.99] transition"
                      title="Continue standard health maintenance"
                    >
                      <p className="text-[13px] font-semibold text-black">Routine wellness monitoring</p>
                      <p className="text-[12px] text-[#8e8e93]">Keep up with annual screenings and healthy habits.</p>
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Hospitals Near You */}
        <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ animationDelay: '0.25s' }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[22px] font-semibold text-black mb-1" style={{ letterSpacing: '-0.02em' }}>
                Hospitals Near You
              </h2>
              <p className="text-[13px] text-[#8e8e93]">
                {zipLoading ? 'Looking up ZIP...' : (zipCode ? `Based on ZIP ${zipCode}` : 'Enter ZIP in header to refine results')}
              </p>
              {zipError && <p className="text-[12px] text-[#ff9500]">{zipError}</p>}
            </div>
          </div>
          {nearbyHospitals.length === 0 ? (
            <p className="text-[15px] text-[#8e8e93]">No nearby hospitals found. Try a different ZIP.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {nearbyHospitals.map(h => (
                <div key={h.id} className="p-4 rounded-[12px] bg-[#f2f2f7] hover:bg-[#e5e5ea] transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-black truncate">{h.name}</p>
                      <p className="text-[12px] text-[#8e8e93] truncate">{h.system}</p>
                    </div>
                    {h.distance != null && (
                      <span className="text-[12px] font-semibold text-[#007aff]">{h.distance.toFixed(1)} mi</span>
                    )}
                  </div>
                  <p className="text-[13px] text-[#8e8e93] mb-2">{h.address}</p>
                  {h.website && (
                    <p className="text-[13px] mb-3">
                      <a href={h.website} target="_blank" rel="noopener noreferrer" className="text-[#007aff] hover:underline">Website</a>
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 mb-3">
                    {h.departments.slice(0, 4).map(dep => (
                      <span key={dep} className="text-[11px] px-2 py-1 rounded-[8px] bg-white border border-[#e5e5ea] text-[#8e8e93]">
                        {dep}
                      </span>
                    ))}
                    {h.departments.length > 4 && (
                      <span className="text-[11px] px-2 py-1 rounded-[8px] bg-white border border-[#e5e5ea] text-[#8e8e93]">
                        +{h.departments.length - 4} more
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        alert(`Calling ${h.phone} ...`);
                      }}
                      className="apple-button-secondary flex-1"
                    >
                      Call
                    </button>
                    <button
                      onClick={() => {
                        setSelectedTestForScheduling(null);
                        setShowDoctorChat(true);
                      }}
                      className="apple-button flex-1"
                    >
                      Message Doctor
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Lifestyle & Treatment Adherence - Risk Improvement Plan */}
        <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ animationDelay: '0.3s' }}>
          <h2 className="text-[22px] font-semibold text-black mb-2" style={{ letterSpacing: '-0.02em' }}>
            Risk Improvement Plan
          </h2>
          <p className="text-[13px] text-[#8e8e93] mb-4">
            Following your personalized plan further reduces your risk. These suggestions adapt to your current risk level.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(() => {
              const riskCat = currentPatient.predictedRisk || adjustedPredictedRisk || 'Normal';
              const isHigh = riskCat === 'High';
              const isMedium = riskCat === 'Medium';
              const isLow = riskCat === 'Low';
              const isNormal = riskCat === 'Normal';

              // Tailor based on this patient's vitals and age
              const age = parseValue(currentPatient.raw?.Age || currentPatient.raw?.age);
              const hr = parseValue(currentPatient.heartRate);
              const bp = parseValue(currentPatient.bloodPressure);
              const rr = parseValue(currentPatient.respiratoryRate);
              const o2 = parseValue(currentPatient.oxygenSaturation);

              const hasHighBP = bp && (bp > 140);
              const hasLowBP = bp && (bp < 100);
              const tachy = hr && (hr > 100);
              const brady = hr && (hr < 60);
              const lowO2 = o2 && (o2 < 95);
              const fastRR = rr && (rr > 20);

              const base = [
                { 
                  key: 'medications', 
                  label: 'Take prescribed medications', 
                  hint: isHigh || isMedium 
                    ? 'Critical to take heart, blood pressure, or other medications exactly as prescribed' 
                    : 'If medications are prescribed, take them consistently as directed' 
                },
                { 
                  key: 'diet', 
                  label: 'Follow a heart-healthy diet', 
                  hint: (isHigh || isMedium 
                    ? 'Low sodium, mostly whole foods, and careful with added sugars' 
                    : 'Mediterranean-style diet with fruits, vegetables, and healthy fats'
                  ) + (hasHighBP ? ' • Especially important because your blood pressure is elevated.' : '')
                },
                { 
                  key: 'activity', 
                  label: 'Stay physically active', 
                  hint: (isHigh 
                    ? 'Aim for daily light-moderate movement as approved by your doctor' 
                    : 'Target ~150 minutes/week of moderate exercise (e.g. brisk walking)'
                  ) + (tachy || brady ? ' • Your heart rate pattern makes supervised exercise especially important.' : '')
                },
                { 
                  key: 'sleep', 
                  label: 'Protect your sleep', 
                  hint: 'Aim for 7–9 hours of consistent, high-quality sleep' 
                },
                { 
                  key: 'smokingCessation', 
                  label: 'Avoid smoking / vaping', 
                  hint: isHigh ? 'Stopping immediately has a large impact on risk' : 'Avoid starting; get support if you currently use nicotine' 
                },
                { 
                  key: 'alcoholModeration', 
                  label: 'Moderate alcohol', 
                  hint: 'Stay within your doctor’s recommended limits or avoid entirely if advised' 
                }
              ];

              // Additional tailored emphasis based on oxygen/respiratory status and age
              if (lowO2 || fastRR) {
                base.push({
                  key: 'activityPaced',
                  label: 'Pace breathing & activity',
                  hint: 'Take breaks, avoid overexertion, and follow any pulmonary rehab or breathing exercises recommended by your doctor.'
                });
              }

              if (age && age >= 50 && (isMedium || isHigh)) {
                base.push({
                  key: 'medications',
                  label: 'Keep a medication list with you',
                  hint: 'Carry an up-to-date list of all medications and doses, and bring it to every appointment.'
                });
              }

              return base;
            })().map(item => (
              <label key={item.key} className="flex items-start gap-3 p-3 rounded-[12px] bg-[#f2f2f7] hover:bg-[#e5e5ea] transition-colors cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!adherence[item.key]}
                  onChange={(e) => setAdherence(prev => ({ ...prev, [item.key]: e.target.checked }))}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <p className="text-[15px] font-semibold text-black">{item.label}</p>
                  <p className="text-[12px] text-[#8e8e93]">{item.hint}</p>
                </div>
              </label>
            ))}
          </div>
          <div className="mt-3 p-3 bg-[#f2f2f7] rounded-[10px]">
            <p className="text-[13px] text-[#8e8e93]">
              Your current plan adherence is factored into your risk score (max total reduction remains capped to preserve safety).
            </p>
          </div>
        </div>

        {/* Recommended Tests Section */}
        <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ animationDelay: '0.1s' }}>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-[22px] font-semibold text-black mb-1" style={{ letterSpacing: '-0.02em' }}>
                Recommended Tests
              </h2>
              {recommendedTests.all && recommendedTests.all.length > 0 && (
                <p className="text-[13px] text-[#8e8e93]">
                  {recommendedTests.all.filter(t => t.essential).length} essential {recommendedTests.all.filter(t => t.essential).length === 1 ? 'test' : 'tests'} recommended
                </p>
              )}
            </div>
            {completedTests.size > 0 && recommendedTests.all && recommendedTests.all.length > 0 && (
              <div className="px-3 py-1.5 bg-[#34c759] bg-opacity-10 rounded-[8px]">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-[#34c759]" />
                  <span className="text-[13px] font-semibold text-[#34c759]">
                    {completedTests.size}/{recommendedTests.all.length}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Priority Tests (Essential, not yet completed) */}
          {(() => {
            const priorityList = (recommendedTests.all || []).filter(t => t.essential && !completedTests.has(t.id));
            if (priorityList.length === 0) return null;
            return (
              <div className="mb-6">
                <h3 className="text-[15px] font-semibold text-black mb-3">Priority Tests</h3>
                <div className="space-y-3">
                  {priorityList.map((test, index) => {
                    const Icon = test.icon;
                    const isCompleted = completedTests.has(test.id);
                    const handleToggleComplete = () => {
                      const newCompleted = new Set(completedTests);
                      const newMeta = new Map(completedMeta);
                      if (isCompleted) {
                        newCompleted.delete(test.id);
                        newMeta.delete(test.id);
                        setShowCelebration(false);
                        const delta = -getTestPoints(test);
                        setPoints(p => Math.max(0, p + delta));
                        showPoints(delta, `Undid ${test.name}`);
                      } else {
                        newCompleted.add(test.id);
                        const completedAt = new Date().toLocaleDateString();
                        newMeta.set(test.id, { completedAt, approved: false, nextDueAt: computeNextDueDate(test, completedAt) });
                        setLastCompletedTest(test);
                        setShowCelebration(true);
                        setTimeout(() => setShowCelebration(false), 3000);
                        const delta = getTestPoints(test);
                        setPoints(p => p + delta);
                        showPoints(delta, `Completed ${test.name}`);
                      }
                      setCompletedTests(newCompleted);
                      setCompletedMeta(newMeta);
                    };
                    return (
                      <div
                        key={test.id}
                        className="p-4 rounded-[12px] transition-all duration-200 active:scale-[0.98] bg-[#ff3b30] bg-opacity-[0.06] border border-[#ff3b30] border-opacity-20"
                        style={{ animationDelay: `${0.05 + index * 0.03}s` }}
                      >
                        <div className="flex items-center gap-3">
                          <button
                            onClick={handleToggleComplete}
                            className={`w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0 transition-all duration-200 ${isCompleted ? 'bg-[#34c759] shadow-lg' : 'bg-[#ff3b30]'} hover:scale-110 active:scale-95`}
                            title={isCompleted ? 'Mark as incomplete' : 'Mark as complete'}
                          >
                            {isCompleted ? <Check className="w-5 h-5 text-white" /> : <Icon className="w-5 h-5 text-white" />}
                          </button>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className={`text-[17px] font-semibold truncate ${isCompleted ? 'text-[#34c759] line-through' : 'text-black'}`}>{test.name}</h3>
                              <span className="px-2 py-0.5 bg-[#ff3b30] text-white text-[11px] font-semibold rounded-[6px] flex-shrink-0">Essential</span>
                            </div>
                            <p className="text-[13px] leading-relaxed text-[#8e8e93]">{test.reason}</p>
                          </div>
                          {!isCompleted && (
                            <button
                              onClick={() => setSelectedTestForScheduling(test)}
                              className="p-2 rounded-[8px] hover:bg-[#e5e5ea] active:scale-95 transition-all duration-200 flex-shrink-0"
                              title="Schedule this test with your doctor"
                            >
                              <ArrowRight className="w-5 h-5 text-[#007aff]" />
                            </button>
                          )}
                        </div>
                        {test.note && !isCompleted && (
                          <div className="mt-3 pt-3 border-t border-[#e5e5ea]">
                            <div className="flex items-start gap-2">
                              <Info className="w-4 h-4 text-[#007aff] mt-0.5 flex-shrink-0" />
                              <p className="text-[13px] text-[#8e8e93] leading-relaxed">{test.note}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {recommendedTests.all && recommendedTests.all.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircle className="w-16 h-16 text-[#34c759] mx-auto mb-4" />
              <p className="text-[17px] font-semibold text-black mb-1">All Clear</p>
              <p className="text-[15px] text-[#8e8e93]">Your vitals are within normal ranges</p>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(recommendedTests.grouped || {}).map(([category, categoryTests]) => {
                const filtered = categoryTests.filter(t => !(t.essential && !completedTests.has(t.id)));
                if (filtered.length === 0) return null;
                return (
                <div key={category} className="space-y-3">
                  <h3 className="text-[15px] font-semibold text-[#8e8e93] uppercase tracking-wide mb-2">
                    {category}
                  </h3>
                  {filtered.map((test, index) => {
                    const Icon = test.icon;
                    const priorityColors = {
                      High: '#ff3b30',
                      Medium: '#ff9500',
                      Standard: '#007aff'
                    };
                    const isCompleted = completedTests.has(test.id);
                    const meta = completedMeta.get(test.id);
                    const handleToggleComplete = () => {
                      const newCompleted = new Set(completedTests);
                      const newMeta = new Map(completedMeta);
                      if (isCompleted) {
                        newCompleted.delete(test.id);
                        newMeta.delete(test.id);
                        setShowCelebration(false);
                        const delta = -getTestPoints(test);
                        setPoints(p => Math.max(0, p + delta));
                        showPoints(delta, `Undid ${test.name}`);
                      } else {
                        newCompleted.add(test.id);
                        const completedAt = new Date().toLocaleDateString();
                        newMeta.set(test.id, { completedAt, approved: false, nextDueAt: computeNextDueDate(test, completedAt) });
                        setLastCompletedTest(test);
                        setShowCelebration(true);
                        // Hide celebration after 3 seconds
                        setTimeout(() => setShowCelebration(false), 3000);
                        const delta = getTestPoints(test);
                        setPoints(p => p + delta);
                        showPoints(delta, `Completed ${test.name}`);
                      }
                      setCompletedTests(newCompleted);
                      setCompletedMeta(newMeta);
                    };
                    const handleRequestApproval = () => {
                      // Simulate provider approval flow
                      const newMeta = new Map(completedMeta);
                      const entry = newMeta.get(test.id) || { completedAt: new Date().toLocaleDateString(), approved: false };
                      // Simulate async approval
                      setTimeout(() => {
                        entry.approved = true;
                        newMeta.set(test.id, entry);
                        setCompletedMeta(newMeta);
                        alert('Provider approved this test completion.');
                        // Bonus points for essential provider approval
                        if (test.essential) {
                          setPoints(p => p + 20);
                          showPoints(20, 'Provider approval bonus');
                        }
                      }, 800);
                    };
                    
                    return (
                      <div
                        key={test.id}
                        className={`p-4 rounded-[12px] transition-all duration-200 active:scale-[0.98] ${
                          isCompleted
                            ? 'bg-[#34c759] bg-opacity-10 border border-[#34c759] border-opacity-30'
                            : test.essential
                            ? 'bg-[#ff3b30] bg-opacity-5 border border-[#ff3b30] border-opacity-20'
                            : 'bg-[#f2f2f7] hover:bg-[#e5e5ea]'
                        } ${loaded ? 'opacity-100' : 'opacity-0'}`}
                        style={{ animationDelay: `${0.1 + index * 0.05}s` }}
                      >
                        <div className="flex items-center gap-3">
                          <button
                            onClick={handleToggleComplete}
                            className={`w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0 transition-all duration-200 ${
                              isCompleted
                                ? 'bg-[#34c759] shadow-lg'
                                : test.essential
                                ? 'bg-[#ff3b30]'
                                : `bg-[${priorityColors[test.priority] || '#007aff'}]`
                            } hover:scale-110 active:scale-95 ${showCelebration && !isCompleted && lastCompletedTest?.id === test.id ? 'animate-celebration' : ''}`}
                            style={{ 
                              backgroundColor: isCompleted 
                                ? '#34c759' 
                                : (test.essential ? '#ff3b30' : (priorityColors[test.priority] || '#007aff'))
                            }}
                            title={isCompleted ? 'Mark as incomplete' : 'Mark as complete'}
                          >
                            {isCompleted ? (
                              <Check className="w-5 h-5 text-white" />
                            ) : (
                              <Icon className="w-5 h-5 text-white" />
                            )}
                          </button>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className={`text-[17px] font-semibold truncate ${
                                isCompleted ? 'text-[#34c759] line-through' : 'text-black'
                              }`}>{test.name}</h3>
                              {test.essential && !isCompleted && (
                                <span className="px-2 py-0.5 bg-[#ff3b30] text-white text-[11px] font-semibold rounded-[6px] flex-shrink-0">
                                  Essential
                                </span>
                              )}
                              {isCompleted && (
                                <span className="px-2 py-0.5 bg-[#34c759] text-white text-[11px] font-semibold rounded-[6px] flex-shrink-0">
                                  Completed
                                </span>
                              )}
                            </div>
                            <p className={`text-[13px] leading-relaxed line-clamp-2 ${
                              isCompleted ? 'text-[#8e8e93]' : 'text-[#8e8e93]'
                            }`}>{test.reason}</p>
                            {isCompleted && (
                              <div className="mt-2 flex items-center gap-2 flex-wrap">
                                <span className="text-[12px] text-[#8e8e93]">
                                  Done on: <span className="font-semibold text-black">{meta?.completedAt || '—'}</span>
                                </span>
                                <span className="text-[12px] text-[#8e8e93]">
                                  Next due: <span className="font-semibold text-black">{meta?.nextDueAt || computeNextDueDate(test, meta?.completedAt) || '—'}</span>
                                </span>
                                {test.essential && (
                                  <>
                                    <span className={`text-[11px] px-2 py-1 rounded-[8px] ${
                                      meta?.approved ? 'bg-[#34c759] text-white' : 'bg-[#ff9500] text-white'
                                    }`}>
                                      {meta?.approved ? 'Approved by provider' : 'Pending provider approval'}
                                    </span>
                                    {!meta?.approved && (
                                      <button
                                        onClick={handleRequestApproval}
                                        className="text-[12px] text-[#007aff] hover:underline"
                                      >
                                        Request Approval
                                      </button>
                                    )}
                                  </>
                                )}
                                {test.essential && meta?.completedAt && (() => {
                                  // Annual due check
                                  const done = new Date(meta.completedAt);
                                  const now = new Date();
                                  const msInYear = 365 * 24 * 60 * 60 * 1000;
                                  const due = (now - done) > msInYear;
                                  return due ? (
                                    <span className="text-[11px] px-2 py-1 rounded-[8px] bg-[#ff3b30] text-white">
                                      Due for annual repeat
                                    </span>
                                  ) : null;
                                })()}
                              </div>
                            )}
                          </div>
                          {!isCompleted && (
                            <button
                              onClick={() => setSelectedTestForScheduling(test)}
                              className="p-2 rounded-[8px] hover:bg-[#e5e5ea] active:scale-95 transition-all duration-200 flex-shrink-0"
                              title="Schedule this test with your doctor"
                            >
                              <ArrowRight className="w-5 h-5 text-[#007aff]" />
                            </button>
                          )}
                        </div>
                        {test.note && !isCompleted && (
                          <div className="mt-3 pt-3 border-t border-[#e5e5ea]">
                            <div className="flex items-start gap-2">
                              <Info className="w-4 h-4 text-[#007aff] mt-0.5 flex-shrink-0" />
                              <p className="text-[13px] text-[#8e8e93] leading-relaxed">{test.note}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
              })}
            </div>
          )}

        </div>

        {/* Doctor Connection & Notes Section */}
        <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ animationDelay: '0.3s' }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[22px] font-semibold text-black mb-1" style={{ letterSpacing: '-0.02em' }}>
                Connect with Your Doctor
              </h2>
              <p className="text-[13px] text-[#8e8e93]">
                {(() => {
                  const primary = (providerDirectory[healthcareSystem] || {}).primary || { doctor: 'Your Doctor', department: 'Primary Care' };
                  return `${primary.doctor} • ${primary.department} • ${healthcareSystem}`;
                })()}
              </p>
            </div>
            <button
              onClick={() => setShowDoctorChat(!showDoctorChat)}
              className="apple-button-secondary flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              {showDoctorChat ? 'Hide' : 'Message'}
            </button>
          </div>

          {/* Doctor Notes */}
          {doctorNotes.length > 0 && (
            <div className="space-y-3 mb-4">
              {doctorNotes.map((note, index) => (
                <div
                  key={note.id}
                  className={`p-4 rounded-[12px] border transition-all duration-200 ${
                    note.priority === 'High' 
                      ? 'bg-[#ff3b30] bg-opacity-5 border-[#ff3b30] border-opacity-20'
                      : note.priority === 'Medium'
                      ? 'bg-[#ff9500] bg-opacity-5 border-[#ff9500] border-opacity-20'
                      : 'bg-[#f2f2f7] border-[#e5e5ea]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-[#007aff] bg-opacity-10 rounded-full flex items-center justify-center flex-shrink-0">
                      <Stethoscope className="w-4 h-4 text-[#007aff]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-[15px] font-semibold text-black">{note.doctor}</p>
                        <span className="text-[11px] text-[#8e8e93]">{note.date}</span>
                      </div>
                      <p className="text-[14px] text-[#8e8e93] leading-relaxed">{note.message}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Doctor Chat */}
          {showDoctorChat && (
            <div className="mt-4 pt-4 border-t border-[#e5e5ea]">
              <div className="space-y-3">
                <div className="p-3 bg-[#f2f2f7] rounded-[10px]">
                  <p className="text-[13px] text-[#8e8e93] mb-2">Send a message to your doctor:</p>
                  <textarea
                    value={doctorMessage}
                    onChange={(e) => setDoctorMessage(e.target.value)}
                    placeholder="Type your message here..."
                    className="w-full p-3 bg-white rounded-[8px] border border-[#e5e5ea] text-[15px] resize-none focus:outline-none focus:ring-2 focus:ring-[#007aff] focus:ring-opacity-30"
                    rows="3"
                  />
                  <button
                    onClick={() => {
                      if (doctorMessage.trim()) {
                        alert('Message sent! Your doctor will respond within 24-48 hours.');
                        setDoctorMessage('');
                      }
                    }}
                    className="apple-button mt-2 flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Send Message
                  </button>
                </div>
                <button className="apple-button-secondary w-full flex items-center justify-center gap-2">
                  <Calendar className="w-4 h-4" />
                  Schedule Appointment
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Celebration Animation */}
        {showCelebration && lastCompletedTest && (
          <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
            <div className="bg-white rounded-[20px] p-8 shadow-2xl max-w-sm mx-4 animate-scaleIn pointer-events-auto">
              <div className="text-center">
                <div className="relative mb-4">
                  <div className="absolute inset-0 bg-[#34c759] rounded-full blur-2xl opacity-30 animate-pulse"></div>
                  <div className="relative w-20 h-20 bg-[#34c759] rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle className="w-10 h-10 text-white" />
                  </div>
                  <Sparkles className="absolute -top-2 -right-2 w-8 h-8 text-yellow-400 animate-bounce-custom" />
                </div>
                <h3 className="text-[22px] font-semibold text-black mb-2">Test Completed!</h3>
                <p className="text-[15px] text-[#8e8e93] mb-4">{lastCompletedTest.name}</p>
                {adjustedRiskScore < baseRiskScore && (
                  <div className="p-3 bg-[#34c759] bg-opacity-10 rounded-[10px] mb-4">
                    <p className="text-[13px] font-semibold text-[#34c759]">
                      Risk reduced by {(baseRiskScore - adjustedRiskScore).toFixed(1)} point{(baseRiskScore - adjustedRiskScore) !== 1 ? 's' : ''}!
                    </p>
                  </div>
                )}
                <div className="flex items-center justify-center gap-2">
                  <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                  <span className="text-[13px] text-[#8e8e93]">Keep up the great work!</span>
                  <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Test Scheduling Modal */}
        {selectedTestForScheduling && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedTestForScheduling(null)}
          >
            <div 
              className="bg-white rounded-[20px] shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto animate-scaleIn"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 bg-white border-b border-[#e5e5ea] p-6 rounded-t-[20px] z-10">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-[12px] flex items-center justify-center ${
                      selectedTestForScheduling.essential 
                        ? 'bg-[#ff3b30] bg-opacity-10' 
                        : 'bg-[#007aff] bg-opacity-10'
                    }`}>
                      {(() => {
                        const Icon = selectedTestForScheduling.icon;
                        return <Icon className={`w-6 h-6 ${
                          selectedTestForScheduling.essential ? 'text-[#ff3b30]' : 'text-[#007aff]'
                        }`} />;
                      })()}
                    </div>
                    <div>
                      <h3 className="text-[20px] font-semibold text-black mb-1" style={{ letterSpacing: '-0.02em' }}>
                        {selectedTestForScheduling.name}
                      </h3>
                      <p className="text-[13px] text-[#8e8e93]">{selectedTestForScheduling.category}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedTestForScheduling(null)}
                    className="w-8 h-8 rounded-full hover:bg-[#f2f2f7] flex items-center justify-center transition-colors"
                  >
                    <XCircle className="w-6 h-6 text-[#8e8e93]" />
                  </button>
                </div>
                
                {selectedTestForScheduling.essential && (
                  <div className="px-3 py-1.5 bg-[#ff3b30] bg-opacity-10 rounded-[8px] inline-flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#ff3b30]" />
                    <span className="text-[13px] font-semibold text-[#ff3b30]">Essential Test</span>
                  </div>
                )}
              </div>

              <div className="p-6 space-y-6">
                {/* Test Information */}
                <div>
                  <h4 className="text-[17px] font-semibold text-black mb-3">Why This Test Matters</h4>
                  <p className="text-[15px] text-[#8e8e93] leading-relaxed mb-3">
                    {selectedTestForScheduling.reason}
                  </p>
                  {selectedTestForScheduling.note && (
                    <div className="p-3 bg-[#f2f2f7] rounded-[10px]">
                      <p className="text-[14px] text-[#8e8e93] leading-relaxed">
                        {selectedTestForScheduling.note}
                      </p>
                    </div>
                  )}
                </div>

                {/* Test Details */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 bg-[#f2f2f7] rounded-[10px]">
                    <Stethoscope className="w-5 h-5 text-[#007aff]" />
                    <div>
                      <p className="text-[13px] font-semibold text-black">Test Type</p>
                      <p className="text-[13px] text-[#8e8e93]">{selectedTestForScheduling.category}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-[#f2f2f7] rounded-[10px]">
                    <Activity className="w-5 h-5 text-[#007aff]" />
                    <div>
                      <p className="text-[13px] font-semibold text-black">Priority</p>
                      <p className="text-[13px] text-[#8e8e93] capitalize">{selectedTestForScheduling.priority}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-[#f2f2f7] rounded-[10px]">
                    <User className="w-5 h-5 text-[#007aff]" />
                    <div>
                      <p className="text-[13px] font-semibold text-black">Provider</p>
                      <p className="text-[13px] text-[#8e8e93]">
                        {(() => {
                          const p = getProviderForTest(selectedTestForScheduling);
                          return `${p.doctor} • ${p.department} • ${healthcareSystem}`;
                        })()}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Scheduling Options */}
                <div className="pt-4 border-t border-[#e5e5ea]">
                  <h4 className="text-[17px] font-semibold text-black mb-4">Schedule This Test</h4>
                  
                  <div className="space-y-3">
                    {/* Nearby hospitals for this test */}
                    <div className="p-3 bg-[#f2f2f7] rounded-[10px]">
                      <p className="text-[13px] font-semibold text-black mb-2">
                        Hospitals near you{zipCode ? ` (${zipCode})` : ''} {zipLoading ? '• looking up ZIP...' : ''}
                      </p>
                      {zipError && <p className="text-[12px] text-[#ff9500] mb-2">{zipError}</p>}
                      {nearbyHospitals.length === 0 ? (
                        <p className="text-[13px] text-[#8e8e93]">Enter your ZIP in the header to see nearby options.</p>
                      ) : (
                        <div className="space-y-2">
                          {nearbyHospitals.slice(0,3).map(h => {
                            const depKey = getDepartmentKeyForTest(selectedTestForScheduling);
                            const supportsDept = h.departments.some(d => d.toLowerCase().includes(
                              (depKey || '').replace('-', ' ')
                            ));
                            return (
                              <div key={h.id} className="flex items-center justify-between gap-3 p-2 bg-white border border-[#e5e5ea] rounded-[10px]">
                                <div className="min-w-0">
                                  <p className="text-[13px] font-semibold text-black truncate">{h.name}</p>
                                  <p className="text-[12px] text-[#8e8e93] truncate">
                                    {h.system} {h.distance != null ? `• ${h.distance.toFixed(1)} mi` : ''}
                                  </p>
                                  {h.website && (
                                    <a href={h.website} target="_blank" rel="noopener noreferrer" className="text-[12px] text-[#007aff] hover:underline">
                                      Website
                                    </a>
                                  )}
                                  {!supportsDept && (
                                    <p className="text-[11px] text-[#ff9500]">May refer to another department</p>
                                  )}
                                </div>
                                <button
                                  onClick={() => {
                                    alert(`Request sent to ${h.name} for ${selectedTestForScheduling.name}. You will receive scheduling options shortly.`);
                                    setSelectedTestForScheduling(null);
                                  }}
                                  className="apple-button whitespace-nowrap"
                                >
                                  Schedule here
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => {
                        alert(`Appointment request sent to Dr. Sarah Johnson for ${selectedTestForScheduling.name}. You will receive a confirmation within 24 hours.`);
                        setSelectedTestForScheduling(null);
                      }}
                      className="apple-button w-full flex items-center justify-center gap-2"
                    >
                      <Calendar className="w-5 h-5" />
                      Request Appointment
                    </button>
                    
                    <button
                      onClick={() => {
                        setSelectedTestForScheduling(null);
                        setShowDoctorChat(true);
                      }}
                      className="apple-button-secondary w-full flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-5 h-5" />
                      Message Doctor About This Test
                    </button>

                    <div className="p-4 bg-[#f2f2f7] rounded-[12px]">
                      <div className="flex items-start gap-3">
                        <Info className="w-5 h-5 text-[#007aff] mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-[13px] font-semibold text-black mb-1">What to Expect</p>
                          <p className="text-[13px] text-[#8e8e93] leading-relaxed">
                            Your doctor will review this test recommendation and schedule an appointment based on your availability. 
                            Most tests can be scheduled within 1-2 weeks, while essential tests may be prioritized for earlier scheduling.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Info Section - Apple Style */}
        <div className={`apple-card transition-all duration-300 ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ animationDelay: '0.4s' }}>
          <div className="flex items-start gap-3 mb-4">
            <div className="w-8 h-8 rounded-[8px] bg-[#ff9500] bg-opacity-20 flex items-center justify-center flex-shrink-0">
              <Info className="w-4 h-4 text-[#ff9500]" />
            </div>
            <div className="flex-1">
              <h4 className="text-[17px] font-semibold text-black mb-2">About These Tests</h4>
              <p className="text-[15px] text-[#8e8e93] leading-relaxed mb-3">
                Some conditions, like <strong className="text-black">Fabry disease</strong>, may not show obvious symptoms initially but can be detected through tests like EKG, genetic testing, and CT scans. 
                Early detection leads to better treatment outcomes.
              </p>
              <div className="p-3 bg-[#f2f2f7] rounded-[10px] mt-3">
                <p className="text-[13px] font-semibold text-black mb-2">💡 Early-Detection Panel</p>
                <p className="text-[13px] text-[#8e8e93] leading-relaxed">
                  For comprehensive early detection (&gt;90% of common diseases), combine: Daily vitals monitoring + Annual blood tests (CBC, CMP, A1c, Lipids, Thyroid, CRP, Vitamins) + Urinalysis + Baseline EKG + Abdominal ultrasound.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientPortal;

