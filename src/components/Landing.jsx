import { useState, useCallback, useEffect } from 'react';
import { Upload, Activity, Brain, TrendingUp, FileText, Shield, Heart } from 'lucide-react';

const Landing = ({ onFileUpload }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(true);
  }, []);

  const handleDragEnter = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
        handleFile(file);
      } else {
        alert('Please upload a CSV file');
      }
    }
  }, []);

  const handleFileInput = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleFile = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      onFileUpload(text);
    };
    reader.readAsText(file);
  };

  const features = [
    {
      icon: Activity,
      title: 'Clinical Risk Scoring',
      description: 'Advanced algorithm based on vital signs to assess patient risk levels',
      color: 'from-blue-500 to-cyan-500',
      bgColor: 'bg-blue-50'
    },
    {
      icon: Brain,
      title: 'Intelligent Analysis',
      description: 'Automatic feature importance calculation and model accuracy metrics',
      color: 'from-purple-500 to-pink-500',
      bgColor: 'bg-purple-50'
    },
    {
      icon: TrendingUp,
      title: 'Visual Insights',
      description: 'Interactive charts and tables for comprehensive health data analysis',
      color: 'from-emerald-500 to-teal-500',
      bgColor: 'bg-emerald-50'
    }
  ];

  return (
    <div className="min-h-screen bg-[#f5f5f7] flex flex-col">
      {/* Header */}
      <div className="bg-[#f5f5f7] border-b border-[#e5e5ea] px-4 pt-6 pb-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-[28px] font-semibold text-black mb-1" style={{ letterSpacing: '-0.02em' }}>
            Health
          </h1>
          <p className="text-[13px] text-[#8e8e93]">
            From Vitals to Intervention
          </p>
        </div>
      </div>

      <div className="flex-1 max-w-4xl mx-auto w-full px-4 py-8">
        {/* Upload Area - Apple Style */}
        <div
          className={`apple-card mb-8 border-2 border-dashed transition-all duration-200 ${
            isDragging
              ? 'border-[#007aff] bg-[#007aff] bg-opacity-5'
              : 'border-[#e5e5ea] hover:border-[#007aff] hover:border-opacity-30'
          } ${loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="flex flex-col items-center justify-center py-12">
            <div className={`mb-6 transition-transform duration-200 ${isDragging ? 'scale-110' : ''}`}>
              <div className="w-20 h-20 bg-[#007aff] bg-opacity-10 rounded-full flex items-center justify-center">
                <Upload className="w-10 h-10 text-[#007aff]" />
              </div>
            </div>
            <h2 className="text-[22px] font-semibold text-black mb-2" style={{ letterSpacing: '-0.02em' }}>
              {isDragging ? 'Drop CSV File' : 'Upload CSV File'}
            </h2>
            <p className="text-[15px] text-[#8e8e93] mb-8 text-center">
              Drag and drop your file, or click to browse
            </p>
            <label className="cursor-pointer">
              <input
                type="file"
                accept=".csv"
                onChange={handleFileInput}
                className="hidden"
              />
              <span className="apple-button flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Choose File
              </span>
            </label>
            <p className="text-[13px] text-[#8e8e93] mt-4 text-center">
              1,000 anonymized patient records
            </p>
          </div>
        </div>

        {/* Feature Cards - Apple Style Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div
                key={index}
                className={`apple-card transition-all duration-200 active:scale-[0.98] ${loaded ? 'opacity-100' : 'opacity-0'}`}
                style={{ animationDelay: `${0.1 + index * 0.1}s` }}
              >
                <div className={`w-14 h-14 rounded-[12px] flex items-center justify-center mb-4 ${
                  feature.color.includes('blue') ? 'bg-[#007aff] bg-opacity-10' :
                  feature.color.includes('purple') ? 'bg-[#5856d6] bg-opacity-10' :
                  'bg-[#34c759] bg-opacity-10'
                }`}>
                  <Icon className={`w-7 h-7 ${
                    feature.color.includes('blue') ? 'text-[#007aff]' :
                    feature.color.includes('purple') ? 'text-[#5856d6]' :
                    'text-[#34c759]'
                  }`} />
                </div>
                <h3 className="text-[17px] font-semibold text-black mb-2">
                  {feature.title}
                </h3>
                <p className="text-[15px] text-[#8e8e93] leading-relaxed">{feature.description}</p>
              </div>
            );
          })}
        </div>

        {/* Footer Info - Apple Style */}
        <div className={`text-center ${loaded ? 'opacity-100' : 'opacity-0'}`} style={{ animationDelay: '0.4s' }}>
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#f2f2f7] rounded-[10px]">
            <Shield className="w-4 h-4 text-[#007aff]" />
            <p className="text-[13px] text-[#8e8e93]">
              Privacy Protected • Apache 2.0
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Landing;

