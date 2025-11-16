/**
 * Flexible CSV parser that auto-detects columns
 */

// Normalize column names for flexible matching
const normalizeColumnName = (name) => {
  if (!name) return '';
  return name.toLowerCase().trim().replace(/[_\s-]/g, '');
};

// Column detection patterns
const COLUMN_PATTERNS = {
  respiratoryRate: ['respiratoryrate', 'respiratory', 'resp', 'rr', 'breathingrate'],
  oxygenSaturation: ['oxygensaturation', 'oxygen', 'spo2', 'o2', 'saturation'],
  heartRate: ['heartrate', 'pulse', 'hr', 'heart'],
  bloodPressure: ['bloodpressure', 'systolic', 'bp', 'sbp', 'systolicbp'],
  riskLevel: ['risklevel', 'risk', 'severity', 'level'],
  patientId: ['patientid', 'patient', 'id', 'pid'],
  temperature: ['temperature', 'temp', 'fever'],
  consciousness: ['consciousness', 'conscious', 'gcs'],
  onOxygen: ['onoxygen', 'oxygen', 'o2supplement'],
  oxygenTherapy: ['oxygentherapy', 'oxygen_scale', 'oxygenscale', 'oxygenlevel', 'o2scale']
};

export const detectColumns = (headers) => {
  const detected = {};
  const scores = {}; // Track match scores for prioritization
  
  headers.forEach((header, index) => {
    const normalized = normalizeColumnName(header);
    
    // Check each pattern
    Object.keys(COLUMN_PATTERNS).forEach(key => {
      let bestMatch = null;
      let bestScore = -1;
      
      COLUMN_PATTERNS[key].forEach((pattern, patternIndex) => {
        if (normalized.includes(pattern)) {
          // Score based on pattern position (earlier = more specific) and length
          const score = (COLUMN_PATTERNS[key].length - patternIndex) * 100 + pattern.length;
          if (score > bestScore) {
            bestScore = score;
            bestMatch = pattern;
          }
        }
      });
      
      if (bestMatch) {
        const currentScore = scores[key] || 0;
        if (bestScore > currentScore) {
          detected[key] = { index, name: header };
          scores[key] = bestScore;
        }
      }
    });
  });
  
  return detected;
};

// Parse CSV line handling quoted values
const parseCSVLine = (line) => {
  const result = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];
    
    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote
        current += '"';
        i++; // Skip next quote
      } else {
        // Toggle quote state
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      // End of field
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  
  // Add last field
  result.push(current.trim());
  
  return result;
};

export const parseCSV = (csvText) => {
  const lines = csvText.split('\n').filter(line => line.trim());
  if (lines.length === 0) throw new Error('Empty CSV file');

  // Detect delimiter (supports comma CSV and tab TSV)
  const headerLine = lines[0];
  const isTSV = headerLine.includes('\t') && !headerLine.includes(',');
  const splitLine = (line) => {
    if (isTSV) {
      return line.split('\t').map(s => s.trim());
    }
    return parseCSVLine(line).map(h => h.replace(/^"|"$/g, ''));
  };

  // Parse header
  const headers = splitLine(headerLine);
  const columns = detectColumns(headers);
  
  // Parse rows
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = splitLine(lines[i]).map(v => v.replace(/^"|"$/g, ''));
    if (values.length === 0 || values.every(v => !v)) continue;
    
    const row = {
      index: i - 1,
      raw: {}
    };
    
    // Map detected columns
    Object.keys(columns).forEach(key => {
      const col = columns[key];
      if (col && values[col.index] !== undefined) {
        const value = values[col.index];
        row[key] = value;
        row.raw[col.name] = value;
      }
    });
    
    // Store all raw values
    headers.forEach((header, idx) => {
      if (!row.raw[header]) {
        row.raw[header] = values[idx];
      }
    });
    
    rows.push(row);
  }
  
  return { rows, columns, headers };
};

export const parseValue = (value, type = 'number') => {
  if (!value || value === '' || value === 'null' || value === 'undefined') {
    return null;
  }
  
  if (type === 'number') {
    const parsed = parseFloat(value);
    return isNaN(parsed) ? null : parsed;
  }
  
  return value;
};

