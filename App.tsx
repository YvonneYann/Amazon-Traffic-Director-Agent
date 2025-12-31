
import React, { useState, useRef } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { calculateMARSMetrics } from './services/dataEngine';
import { generateStrategicNarrative } from './services/aiService';
import { MARSContext, AnalysisConfig, RawData } from './types';
import ConfigScreen from './components/ConfigScreen';
import Scorecard from './components/Scorecard';
import NarrativeReport from './components/NarrativeReport';
import MicroAudit from './components/MicroAudit';
import ActionPlan from './components/ActionPlan';
import BusinessTrendChart from './components/BusinessTrendChart';
import ComparisonModule from './components/ComparisonModule';
import KeywordRankModule from './components/KeywordRankModule';
import QuickVerdict from './components/QuickVerdict';
import ActionTimelineModule from './components/ActionTimelineModule';

const App: React.FC = () => {
  const [appState, setAppState] = useState<'config' | 'analyzing' | 'report'>('config');
  const [data, setData] = useState<MARSContext | null>(null);
  const [report, setReport] = useState<string>("");
  const [isExporting, setIsExporting] = useState(false);
  
  // Ref to capture the report content
  const reportRef = useRef<HTMLDivElement>(null);

  const startAnalysis = async (config: AnalysisConfig, rawData: RawData) => {
    setAppState('analyzing');
    
    const processedData = calculateMARSMetrics(rawData, config);
    setData(processedData);

    try {
        const aiResult = await generateStrategicNarrative(processedData);
        setReport(aiResult.narrative);
        setData(prevData => prevData ? { ...prevData, strategic_plan: aiResult.strategic_plan } : null);
    } catch (e) {
        console.error("AI Analysis Failed", e);
        setReport("⚠️ AI Analysis failed. Showing data only.");
    } finally {
        setAppState('report');
    }
  };

  // --- Export Functions ---

  const handleDownloadImage = async () => {
    if (!reportRef.current || !data) return;
    setIsExporting(true);

    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2, // Higher resolution
        useCORS: true,
        backgroundColor: '#f8fafc', // Match body bg
        logging: false
      });

      const image = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = image;
      link.download = `ATDA_Report_${data.context.asin}_${new Date().toISOString().split('T')[0]}.png`;
      link.click();
    } catch (err) {
      console.error("Export Image Failed", err);
      alert("导出图片失败，请重试");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current || !data) return;
    setIsExporting(true);

    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#f8fafc',
        logging: false
      });

      const imgData = canvas.toDataURL('image/png');
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;

      // Create a PDF with custom dimensions matching the content (Long PDF)
      // This avoids cutting charts in half with page breaks
      const pdf = new jsPDF({
        orientation: imgWidth > imgHeight ? 'l' : 'p',
        unit: 'px',
        format: [imgWidth, imgHeight]
      });

      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
      pdf.save(`ATDA_Report_${data.context.asin}_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (err) {
      console.error("Export PDF Failed", err);
      alert("导出 PDF 失败，请重试");
    } finally {
      setIsExporting(false);
    }
  };

  if (appState === 'config') return <ConfigScreen onStartAnalysis={startAnalysis} />;

  if (appState === 'analyzing') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <div className="relative mb-6">
           <div className="animate-spin w-16 h-16 border-4 border-indigo-200 rounded-full border-t-indigo-600"></div>
           <div className="absolute top-0 left-0 w-16 h-16 border-4 border-transparent rounded-full border-b-purple-500 animate-pulse"></div>
        </div>
        
        <h2 className="text-slate-800 font-bold text-xl animate-pulse tracking-tight">初始化 Amazon Hybrid Engine...</h2>
        
        <div className="mt-4 space-y-2 text-center">
            <p className="text-slate-500 text-sm flex items-center justify-center gap-2">
               <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></span>
               解析 A9 销售归因 (Sales Attribution)
            </p>
            <p className="text-purple-600 text-sm font-medium flex items-center justify-center gap-2">
               <span className="w-2 h-2 bg-purple-500 rounded-full animate-bounce delay-100"></span>
               构建 COSMO 意图图谱 (Knowledge Graph)
            </p>
            <p className="text-slate-400 text-xs">正在进行语义对齐与属性鸿沟分析...</p>
        </div>
      </div>
    );
  }

  if (!data) return <div>Error loading report.</div>;

  return (
    <div className="min-h-screen bg-slate-50/50 p-4 md:p-8 font-sans text-slate-900">
      
      {/* Header Actions - Floating Glassmorphism Style */}
      <div className="max-w-[1400px] mx-auto mb-6 flex justify-between items-center sticky top-2 z-50 bg-white/85 backdrop-blur-md py-3 px-6 rounded-2xl shadow-sm border border-slate-200/60 transition-all">
          <div className="flex items-center">
            <button 
              onClick={() => setAppState('config')}
              className="group flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-indigo-600 transition-colors px-3 py-2 rounded-lg hover:bg-indigo-50/50"
            >
              <span className="group-hover:-translate-x-1 transition-transform">←</span>
              <span>配置中心 (Config)</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
             <button 
               onClick={handleDownloadImage}
               disabled={isExporting}
               className="group relative overflow-hidden flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl shadow-sm text-sm font-bold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
             >
               {isExporting ? <span className="animate-spin">⏳</span> : <span className="text-lg">✂️</span>}
               <span>保存长图</span>
             </button>
             
             <button 
               onClick={handleDownloadPDF}
               disabled={isExporting}
               className="group relative overflow-hidden flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-lg shadow-indigo-500/20 text-sm font-bold hover:shadow-indigo-500/40 hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
             >
               {/* Shine effect overlay */}
               <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 pointer-events-none"></div>
               
               {isExporting ? <span className="animate-spin">⏳</span> : <span className="text-lg">📄</span>}
               <span className="relative">导出 PDF</span>
             </button>
          </div>
      </div>
      
      {/* Report Container to be captured */}
      <div ref={reportRef} className="max-w-[1400px] mx-auto space-y-6 bg-slate-50/50 p-2 md:p-4 rounded-3xl">
        <Scorecard data={data} />
        
        {/* QuickVerdict now includes the KPI Grid */}
        <QuickVerdict data={data} />

        {/* Core Comparison & Narrative */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
           <div className="lg:col-span-7">
              <ComparisonModule data={data} />
           </div>
           <div className="lg:col-span-5 flex flex-col">
              <NarrativeReport markdown={report} />
           </div>
        </div>

        {/* Action Timeline & Trend */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
           <div className="lg:col-span-4">
               <ActionTimelineModule data={data} />
           </div>
           <div className="lg:col-span-8 min-h-[400px]">
             <BusinessTrendChart data={data.trend_data} events={data.events} />
           </div>
        </div>

        {/* Keyword Ranking Module & Micro Audit & Strategic Plan */}
        <div className="flex flex-col gap-6">
           <KeywordRankModule data={data} />
           <MicroAudit data={data} />
           
           <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                 <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                    🛡️ 智能行动建议 (Action Plan)
                    <span className="text-[10px] bg-gradient-to-r from-indigo-500 to-purple-600 text-white px-2 py-0.5 rounded-full font-medium">
                       A9 + COSMO Powered
                    </span>
                 </h3>
                 <div>
                    <ActionPlan data={data} />
                 </div>
           </div>
        </div>
        
        <footer className="text-center text-slate-400 text-xs py-6">
          &copy; 2025 ATDA System v4.0 • A9 & COSMO Dual-Engine
        </footer>
      </div>
    </div>
  );
};

export default App;
