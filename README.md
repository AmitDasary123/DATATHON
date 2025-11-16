# Health Risk Analysis Dashboard

A comprehensive React-based dashboard for analyzing patient health data and calculating clinical risk scores.

## Features

- **CSV File Upload**: Drag-and-drop interface for uploading patient data
- **Flexible Column Detection**: Automatically detects common column name variations
- **Clinical Risk Scoring**: Advanced algorithm based on vital signs
- **Visual Analytics**: Interactive charts and tables
- **Feature Importance**: Calculates which vital signs are most important
- **Model Accuracy**: Measures prediction accuracy when ground truth is available
- **Data Export**: Export predictions to CSV format

## Installation

1. Install dependencies:
```bash
npm install --legacy-peer-deps
```

   **Note:** If you encounter npm cache permission errors, you can:
   - Use a temporary cache: `npm install --legacy-peer-deps --cache=/tmp/npm-cache`
   - Or fix permissions: `sudo chown -R $(whoami) ~/.npm`

2. Start development server:
```bash
npm run dev
```

3. Build for production:
```bash
npm run build
```

## Usage

1. Upload a CSV file containing patient data
2. The system will automatically detect columns for:
   - Respiratory Rate (respiratory_rate, resp, rr, etc.)
   - Oxygen Saturation (oxygen_saturation, spo2, o2, etc.)
   - Heart Rate (heart_rate, pulse, hr, etc.)
   - Blood Pressure (blood_pressure, systolic, bp, etc.)
   - Risk Level (risk_level, risk, severity, etc.)

3. View the dashboard with:
   - Risk distribution charts
   - Feature importance metrics
   - High-risk patient list
   - Clinical reference ranges

## Risk Scoring Algorithm

The clinical risk scoring system assigns points based on vital sign ranges:

- **Respiratory Rate**: +1 if <12 or >20, +2 if <8 or >24
- **O2 Saturation**: +1 if <95%, +2 if <92%, +3 if <88%
- **Blood Pressure**: +1 if <100 or >140, +2 if <90 or >160
- **Heart Rate**: +1 if <60 or >100, +2 if <50 or >120

**Classification**:
- Normal: 0 points
- Low: 1-2 points
- Medium: 3-4 points
- High: 5+ points

## Technologies

- React 18
- Vite
- Recharts
- Tailwind CSS
- Lucide React Icons

## License

MIT

# DATATHON
