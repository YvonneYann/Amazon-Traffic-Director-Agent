
import React, { useState, useRef, useEffect } from 'react';
import { read, utils } from 'xlsx';
import { AnalysisConfig, DateRange, RawData } from '../types';

interface Props {
  onStartAnalysis: (config: AnalysisConfig, data: RawData) => void;
}

// 映射表：将文件中的 Root Key 映射到系统内部 Key
// 系统会自动忽略 Key 的空格
const KEY_MAPPING: Record<string, keyof RawData> = {
  'business_report': 'business_report',
  'searchterm_report': 'searchterm_report',
  'amz_change_history': 'amz_change_history',
  'organic_ranking': 'organic_ranking'
};

const ConfigScreen: React.FC<Props> = ({ onStartAnalysis }) => {
  // --- Config State ---
  // Default to today's date formatted as YYYY-MM-DD
  const [adjustmentDate, setAdjustmentDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [targetAcoas, setTargetAcoas] = useState(15);
  const [targetAcos, setTargetAcos] = useState(30); // New default for break-even ACOS
  const [targetCvr, setTargetCvr] = useState(17);
  const [excludedPeriods, setExcludedPeriods] = useState<DateRange[]>([]);

  // --- Upload State ---
  const [isProcessing, setIsProcessing] = useState(false);
  const [rawPayload, setRawPayload] = useState<Partial<RawData>>({});
  const [fileNames, setFileNames] = useState<Record<string, string>>({}); // Track filenames
  const [lastError, setLastError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Helpers ---
  const addExclusion = () => {
    setExcludedPeriods([...excludedPeriods, { id: Date.now().toString(), start: '', end: '' }]);
  };

  const removeExclusion = (id: string) => {
    setExcludedPeriods(excludedPeriods.filter(p => p.id !== id));
  };

  const updateExclusionRange = (id: string, start: string, end: string) => {
    setExcludedPeriods(prev => prev.map(p => 
      p.id === id ? { ...p, start, end } : p
    ));
  };

  const downloadTemplate = () => {
    alert("正在准备模板下载链接... (模拟)");
  };

  // --- File Processing Logic ---
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLastError(null);
    if (e.target.files && e.target.files.length > 0) {
      processFiles(Array.from(e.target.files));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    setLastError(null);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(Array.from(e.dataTransfer.files));
    }
  };

  const processFiles = async (files: File[]) => {
    setIsProcessing(true);
    
    // Clone current state to avoid race conditions
    const newPayload = { ...rawPayload };
    const newFileNames = { ...fileNames };
    let errorMsg = null;

    for (const file of files) {
      try {
        let json: any;
        const lowerName = file.name.toLowerCase();

        // Branch 1: JSON Processing
        if (lowerName.endsWith('.json')) {
            let text = await readFileAsText(file);
            // Pre-process: Strip BOM and trim
            text = text.trim();
            if (text.charCodeAt(0) === 0xFEFF) {
                text = text.slice(1);
            }
            try {
                json = JSON.parse(text);
            } catch (e) {
                console.error(`JSON Parse Error for ${file.name}`, e);
                errorMsg = `解析失败 ${file.name}: JSON 格式错误。`;
                continue; 
            }
        } 
        // Branch 2: Excel / CSV Processing
        else if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls') || lowerName.endsWith('.csv')) {
            try {
                const arrayBuffer = await readFileAsArrayBuffer(file);
                const workbook = read(arrayBuffer, { type: 'array', cellDates: true }); // cellDates ensures dates are parsed correctly
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                
                // Convert to JSON (Array of Objects)
                // defval: "" ensures empty cells are empty strings rather than undefined, preserving structure
                // raw: false attempts to format data (dates/percents) as strings which matches our parsing logic better
                json = utils.sheet_to_json(worksheet, { defval: "", raw: false });
            } catch (e) {
                console.error(`Excel Parse Error for ${file.name}`, e);
                errorMsg = `解析失败 ${file.name}: 表格读取错误，请检查文件是否损坏。`;
                continue;
            }
        } else {
            // Unsupported type
            continue;
        }

        let identified = false;

        // 3. Root Key Detection (Only applies if JSON was an object with keys, not a direct array)
        if (typeof json === 'object' && !Array.isArray(json)) {
            Object.keys(json).forEach(key => {
               const normalizedKey = key.trim(); // 忽略空格
               if (KEY_MAPPING[normalizedKey]) {
                  const internalKey = KEY_MAPPING[normalizedKey];
                  
                  let dataContent = json[key];
                  // 容错: 如果里面的内容是单条对象而非数组，强制转数组
                  if (typeof dataContent === 'object' && !Array.isArray(dataContent)) {
                      dataContent = [dataContent];
                  }

                  if (Array.isArray(dataContent)) {
                      newPayload[internalKey] = dataContent;
                      newFileNames[internalKey] = file.name;
                      identified = true;
                      console.log(`[Success] Identified ${normalizedKey} from Root Key in ${file.name}`);
                  }
               }
            });

            // COMPATIBILITY PATCH: Handle generic { data: [...] } structure
            // If explicit Root Key mapping failed, check if there is a generic "data" key.
            // If so, unwrap it so Step 5 can perform content fingerprinting on the array.
            if (!identified) {
                 const potentialKeys = ['data', 'list', 'rows', 'results'];
                 for (const pk of potentialKeys) {
                     if (Array.isArray(json[pk])) {
                         console.log(`[Compatibility] Auto-unwrapping generic key '${pk}' from ${file.name}`);
                         json = json[pk]; // Unwrap and overwrite 'json' variable to fall through to Step 5
                         break;
                     }
                 }
            }
        }

        // 4. Auto-Boxing (针对单条数据 { "日期":... } 没有包裹在数组里的情况)
        if (!identified && !Array.isArray(json) && typeof json === 'object') {
             json = [json];
        }

        // 5. Content Fingerprinting (针对纯数组结构 [...], Excel 通常是这种情况)
        if (!identified && Array.isArray(json) && json.length > 0) {
             const row = json[0];
             
             // Helper to check if row has property (Loose check)
             const has = (k: string) => Object.prototype.hasOwnProperty.call(row, k);

             // --- 指纹识别逻辑 ---

             // A. Business Report
             if (has('Sessions-Total') || has('PV-Total')) {
                newPayload['business_report'] = json;
                newFileNames['business_report'] = file.name;
                identified = true;
             }
             // B. Search Term Report
             else if (has('用户搜索词')) {
                newPayload['searchterm_report'] = json;
                newFileNames['searchterm_report'] = file.name;
                identified = true;
             }
             // C. Organic Ranking
             else if (has('自然排名') || (has('关键词') && has('词对产品曝光综合贡献'))) {
                newPayload['organic_ranking'] = json;
                newFileNames['organic_ranking'] = file.name;
                identified = true;
             }
             // D. AMZ Change History
             else if (has('操作记录') || has('执行操作')) {
                newPayload['amz_change_history'] = json;
                newFileNames['amz_change_history'] = file.name;
                console.log(`[Success] Identified AMZ History by content fingerprint in ${file.name}`);
                identified = true;
             }
        }

        if (!identified) {
            console.warn(`Could not identify data type for ${file.name}`);
        }

      } catch (err) {
        console.error(`System Error processing ${file.name}`, err);
        errorMsg = `系统错误 ${file.name}`;
      }
      
      await new Promise(r => setTimeout(r, 50)); 
    }

    setRawPayload(newPayload);
    setFileNames(newFileNames);
    setIsProcessing(false);
    
    if (errorMsg) {
        // alert(errorMsg); 
        setLastError(errorMsg);
    }
  };

  const readFileAsText = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve((e.target && e.target.result) as string);
      reader.onerror = (e) => reject(e);
      reader.readAsText(file);
    });
  };

  const readFileAsArrayBuffer = (file: File): Promise<ArrayBuffer> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve((e.target && e.target.result) as ArrayBuffer);
      reader.onerror = (e) => reject(e);
      reader.readAsArrayBuffer(file);
    });
  };

  const handleStart = () => {
    if (!rawPayload.business_report || !rawPayload.searchterm_report) {
       alert("启动失败：缺少必要的核心数据。\n请至少上传 'Business Report' 和 'Search Term Report'。");
       return;
    }

    const config: AnalysisConfig = {
      adjustmentDate,
      targetAcoas,
      targetAcos, // Pass new config
      targetCvr,
      excludedPeriods: excludedPeriods.filter(p => p.start && p.end)
    };
    
    onStartAnalysis(config, rawPayload as RawData);
  };

  // Status Checks
  const status = {
      business_report: !!rawPayload.business_report,
      searchterm_report: !!rawPayload.searchterm_report,
      amz_change_history: !!rawPayload.amz_change_history,
      organic_ranking: !!rawPayload.organic_ranking,
  };
  
  const readyCount = Object.values(status).filter(Boolean).length;
  const totalRequired = 4;
  const isReady = status.business_report && status.searchterm_report;

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-slate-50 font-sans text-slate-800">
      
      {/* ================= LEFT PANEL: DATA INGESTION (Enhanced Dark Mode) ================= */}
      <div className="lg:w-[380px] xl:w-[420px] bg-slate-900 border-r border-slate-800 p-8 flex flex-col shadow-2xl z-20 relative overflow-hidden">
         {/* Decorative Background Blur */}
         <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-indigo-900/20 to-transparent pointer-events-none"></div>

         <div className="mb-8 relative">
            <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
              <span className="bg-indigo-500 text-white w-8 h-8 rounded-lg flex items-center justify-center text-sm shadow-[0_0_15px_rgba(99,102,241,0.5)]">1</span>
              数据源接入
            </h1>
            <p className="text-sm text-slate-400 mt-3 leading-relaxed">
              请上传 Amazon 原始报表。系统将自动识别 <span className="font-mono text-indigo-300 bg-indigo-900/50 px-1 rounded">.json</span> <span className="font-mono text-indigo-300 bg-indigo-900/50 px-1 rounded">.xlsx</span> 或 <span className="font-mono text-indigo-300 bg-indigo-900/50 px-1 rounded">.csv</span> 文件。
            </p>
         </div>

         {/* Interactive Hero Dropzone */}
         <div 
            onClick={() => !isProcessing && fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`
              relative border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-300 ease-out group overflow-hidden
              ${isDragOver 
                 ? 'bg-indigo-900/20 border-indigo-400 scale-[1.02] shadow-[0_0_20px_rgba(99,102,241,0.2)]' 
                 : (isProcessing ? 'bg-slate-800/50 border-indigo-500/30' : 'bg-white/5 border-slate-700 hover:border-indigo-400 hover:shadow-lg hover:bg-white/10')
              }
              ${lastError ? 'border-rose-500/50 bg-rose-900/20' : ''}
            `}
         >
            <input 
               type="file" 
               ref={fileInputRef} 
               onChange={handleFileSelect} 
               accept=".json,application/json,.csv,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" 
               multiple 
               className="hidden" 
            />
            
            {/* Animated Background Effect */}
            {!isDragOver && !isProcessing && (
                 <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
            )}

            <div className={`mb-4 inline-flex items-center justify-center w-16 h-16 rounded-2xl shadow-sm transition-all duration-300 group-hover:-translate-y-1
                ${lastError ? 'bg-rose-900/50 text-rose-400' : (isDragOver ? 'bg-indigo-600 text-white scale-110 rotate-3' : 'bg-slate-700 text-indigo-400')}
            `}>
              {isProcessing ? <span className="animate-spin text-2xl">⏳</span> : <span className="text-3xl">{lastError ? '⚠️' : (isDragOver ? '📥' : '📂')}</span>}
            </div>
            
            <h3 className={`text-base font-bold mb-1 ${lastError ? 'text-rose-400' : 'text-slate-200'}`}>
               {isProcessing ? '正在解析数据指纹...' : (lastError ? '文件解析失败' : (isDragOver ? '释放文件以添加' : '点击或拖拽上传报表'))}
            </h3>
            
            {!isProcessing && !lastError && (
               <div className="flex flex-col gap-1 items-center">
                   <p className="text-xs text-slate-500">支持 Business Report, Search Term 等报表</p>
                   {!isDragOver && (
                      <span className="mt-2 text-[10px] font-bold text-indigo-300 bg-indigo-900/50 px-2 py-0.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity transform translate-y-1 group-hover:translate-y-0">
                         支持批量上传
                      </span>
                   )}
               </div>
            )}
            
            {lastError && (
                <p className="text-xs text-rose-400 mt-1 px-4">{lastError}</p>
            )}

            {/* Idle Pulse Ring */}
            {!isProcessing && !isDragOver && !lastError && (
                <div className="absolute inset-0 border-2 border-indigo-400/30 rounded-2xl opacity-0 group-hover:animate-pulse pointer-events-none"></div>
            )}
         </div>
         
         <div className="mt-3 flex justify-center">
            <button onClick={downloadTemplate} className="text-[10px] font-medium text-slate-500 hover:text-indigo-400 flex items-center gap-1 transition-colors">
            </button>
         </div>
         
         {/* Data Status Checklist */}
         <div className="flex-1 overflow-y-auto custom-scrollbar mt-8 pr-1">
            <div className="flex items-center justify-between mb-4">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Reports Checklist</h4>
                <div className="h-px flex-1 bg-slate-800 ml-3"></div>
            </div>
            <div className="space-y-3">
               <StatusItem label="Business Report" done={status.business_report} required fileName={fileNames['business_report']} />
               <StatusItem label="Search Term Report" done={status.searchterm_report} required fileName={fileNames['searchterm_report']} />
               <StatusItem label="AMZ History" done={status.amz_change_history} fileName={fileNames['amz_change_history']} />
               <StatusItem label="Organic Ranking" done={status.organic_ranking} fileName={fileNames['organic_ranking']} />
            </div>
         </div>

         {/* Footer Progress */}
         <div className="mt-auto pt-6 border-t border-slate-800 relative">
            <div className="flex justify-between items-end text-xs font-bold text-slate-400 mb-2">
               <span className="flex items-center gap-1">
                 {isReady ? '⚡ 全部就绪' : '等待数据...'}
               </span>
               <span className={isReady ? 'text-indigo-400 text-lg' : 'text-slate-600'}>{readyCount} / {totalRequired}</span>
            </div>
            
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden shadow-inner">
               <div 
                  className={`h-full transition-all duration-700 ease-out relative ${isReady ? 'bg-gradient-to-r from-indigo-500 to-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.5)]' : 'bg-slate-700'}`} 
                  style={{ width: `${(readyCount/totalRequired)*100}%` }}
               >
                  {/* Shimmer Effect when ready */}
                  {isReady && (
                      <div className="absolute top-0 left-0 h-full w-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full"></div>
                  )}
               </div>
            </div>
         </div>
      </div>

      {/* ================= RIGHT PANEL: CONFIGURATION ================= */}
      <div className="flex-1 p-8 lg:p-12 overflow-y-auto bg-slate-50/50">
          
          <div className="max-w-4xl mx-auto">
             <div className="flex items-center gap-3 mb-8">
                {/* Updated Badge Step 2: Now matches Step 1 style */}
                <span className="bg-indigo-500 text-white w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold shadow-lg shadow-indigo-500/30">2</span>
                <div>
                   <h2 className="text-2xl font-bold text-slate-800">审计参数配置</h2>
                   <p className="text-sm text-slate-500">设定 MARS 模型的时间锚点与归因目标</p>
                </div>
             </div>
             
             <div className="relative">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
                    
                    {/* Left Column: Time Settings */}
                    <div className="space-y-6">
                        {/* MODULE 1: Action Date - Indigo/Blue Border */}
                        <section className="bg-white p-6 rounded-2xl border-2 border-indigo-100 shadow-[0_4px_20px_-12px_rgba(99,102,241,0.2)] hover:border-indigo-300 transition-all duration-300 group">
                            <label className="block text-xs font-bold text-indigo-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                               📅 核心调整日 (ACTION DATE)
                            </label>
                            {/* Updated Date Input Container with Custom Icon */}
                            <div className="relative group">
                              <input 
                                type="date" 
                                value={adjustmentDate} 
                                onChange={(e) => setAdjustmentDate(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xl rounded-xl px-4 py-4 focus:ring-4 focus:ring-indigo-50 focus:bg-white focus:border-indigo-400 outline-none transition-all [&::-webkit-calendar-picker-indicator]:opacity-0"
                              />
                              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-indigo-500 group-hover:text-indigo-600 transition-colors">
                                 <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                 </svg>
                              </div>
                            </div>
                            <p className="block text-xs font-bold text-indigo-900 uppercase tracking-wider mb-4 flex items-center gap-2 mt-6 leading-relaxed bg-indigo-50 p-4 rounded-xl border border-indigo-100/50">
                              <svg className="w-4 h-4 text-indigo-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              <span className="opacity-80">系统将自动对比该日期前 7 天 (Baseline) 与后 7 天 (After) 的各项指标变化，并结合操作记录进行归因。</span>
                            </p>
                        </section>

                        {/* MODULE 2: Exclusions - Rose/Red Border */}
                        <section className="bg-white p-6 rounded-2xl border-2 border-rose-100 shadow-[0_4px_20px_-12px_rgba(244,63,94,0.2)] hover:border-rose-300 transition-all duration-300">
                            <div className="flex justify-between items-center mb-4">
                               <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider flex items-center gap-2">
                                 🚫 异常排除期 (EXCLUSIONS)
                               </label>
                               <button 
                                 onClick={addExclusion}
                                 className="text-[10px] font-bold bg-rose-50 text-rose-600 px-3 py-1.5 rounded-lg hover:bg-rose-100 transition-colors border border-rose-100"
                               >
                                 + 添加
                               </button>
                            </div>
                            
                            <div className="space-y-3">
                              {excludedPeriods.length === 0 ? (
                                <div className="flex items-center justify-center border-2 border-dashed border-slate-100 rounded-xl bg-slate-50/30 p-4 gap-2">
                                  <span className="text-xs text-slate-400">暂无排除日期</span>
                                  <span className="text-[10px] text-slate-300">(建议排除：大促秒杀或断货日，避免数据失真。)</span>
                                </div>
                              ) : (
                                excludedPeriods.map((period) => (
                                  <div key={period.id} className="flex items-center gap-2 animate-fadeIn bg-slate-50 p-3 rounded-xl border border-slate-100">
                                     
                                     {/* Unified Date Range Picker */}
                                     <DateRangePicker 
                                        startDate={period.start} 
                                        endDate={period.end}
                                        onChange={(s, e) => updateExclusionRange(period.id, s, e)}
                                     />

                                     <button onClick={() => removeExclusion(period.id)} className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors ml-1 shrink-0">
                                       <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                                     </button>
                                  </div>
                                ))
                              )}
                            </div>
                        </section>
                    </div>

                    {/* Right Column: Targets & Submit */}
                    <div className="flex flex-col gap-6">
                        {/* MODULE 3: Targets - Emerald/Green Border */}
                        <section className="bg-white p-6 rounded-2xl border-2 border-emerald-100 shadow-[0_4px_20px_-12px_rgba(16,185,129,0.2)] hover:border-emerald-300 transition-all duration-300">
                             <h3 className="text-xs font-bold text-emerald-900 uppercase tracking-wider mb-6 flex items-center gap-2">
                                 🎯 预期目标 (TARGETS)
                             </h3>
                             <div className="space-y-6">
                                {/* ACOAS Slider */}
                                <div>
                                   <div className="flex justify-between mb-2">
                                      <label className="text-sm font-bold text-slate-600">ACOAS <span className="text-[10px] text-slate-400 font-normal">(Macro)</span></label>
                                      <span className="text-sm font-mono text-indigo-600 font-bold">{targetAcoas}%</span>
                                   </div>
                                   <input 
                                     type="range" 
                                     min="5" max="50" 
                                     value={targetAcoas} 
                                     onChange={(e) => setTargetAcoas(Number(e.target.value))}
                                     className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 hover:accent-indigo-500 transition-all"
                                   />
                                   <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                                     <span>5%</span>
                                     <span>50%</span>
                                   </div>
                                </div>

                                {/* ACOS Slider (New) */}
                                <div>
                                   <div className="flex justify-between mb-2">
                                      <label className="text-sm font-bold text-slate-600">ACOS <span className="text-[10px] text-slate-400 font-normal">(Micro/Keyword)</span></label>
                                      <span className="text-sm font-mono text-blue-600 font-bold">{targetAcos}%</span>
                                   </div>
                                   <input 
                                     type="range" 
                                     min="10" max="100" 
                                     value={targetAcos} 
                                     onChange={(e) => setTargetAcos(Number(e.target.value))}
                                     className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-500 hover:accent-blue-400 transition-all"
                                   />
                                   <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                                     <span>10%</span>
                                     <span>100%</span>
                                   </div>
                                </div>

                                <div className="pt-4 border-t border-slate-50">
                                   <div className="flex justify-between mb-2">
                                      <label className="text-sm font-bold text-slate-600">广告CVR</label>
                                      <span className="text-sm font-mono text-emerald-600 font-bold">{targetCvr}%</span>
                                   </div>
                                   <input 
                                     type="range" 
                                     min="1" max="40" 
                                     value={targetCvr} 
                                     onChange={(e) => setTargetCvr(Number(e.target.value))}
                                     className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-500 hover:accent-emerald-400 transition-all"
                                   />
                                   <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                                     <span>1%</span>
                                     <span>30%</span>
                                   </div>
                                </div>
                             </div>
                        </section>

                        <div className="flex-1 flex flex-col justify-end">
                           <button 
                             onClick={handleStart}
                             disabled={!isReady} 
                             className={`w-full py-5 rounded-2xl font-bold text-lg shadow-xl flex items-center justify-center gap-3 transition-all transform active:scale-[0.98] relative overflow-hidden group
                               ${isReady 
                                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white hover:shadow-indigo-500/30' 
                                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                               }
                             `}
                           >
                             {isReady && <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>}
                             <span>启动 MARS 审计引擎</span>
                             {isReady ? <span className="animate-bounce">🚀</span> : '🔒'}
                           </button>
                           <p className="text-center text-xs text-slate-400 mt-3 flex items-center justify-center gap-1">
                             {isReady ? <span className="text-emerald-600 font-medium">● 系统已准备就绪</span> : '请先在左侧上传必要的数据文件'}
                           </p>
                        </div>
                    </div>

                 </div>
             </div>
          </div>

      </div>

    </div>
  );
};

// --- Sub-components ---

const StatusItem: React.FC<{ label: string; done: boolean; required?: boolean; fileName?: string }> = ({ label, done, required, fileName }) => (
  <div className={`group flex items-start gap-3 p-3 rounded-xl transition-all duration-300 border ${done ? 'bg-emerald-950/30 border-emerald-500/20 shadow-sm' : 'bg-slate-800 border-slate-700 hover:border-slate-600 hover:bg-slate-700'}`}>
     
     {/* Icon Box */}
     <div className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all duration-500 ${done ? 'bg-emerald-500 scale-100 rotate-0 shadow-[0_0_10px_rgba(16,185,129,0.4)]' : 'bg-slate-700 scale-90'}`}>
        {done && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
     </div>

     <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center">
            <span className={`text-xs font-bold ${done ? 'text-emerald-400' : 'text-slate-400'} ${required && !done ? "after:content-['*'] after:text-rose-500 after:ml-0.5" : ""}`}>
                {label}
            </span>
            {done && <span className="text-[9px] font-extrabold text-emerald-400 bg-emerald-900/50 border border-emerald-500/30 px-1.5 py-0.5 rounded ml-2 animate-in fade-in zoom-in duration-300">OK</span>}
        </div>
        
        {fileName ? (
            <div className="text-[10px] text-emerald-500/80 mt-1 truncate font-mono flex items-center gap-1" title={fileName}>
               <span className="opacity-50">📄</span> {fileName}
            </div>
        ) : (
            <div className="text-[10px] text-slate-500 mt-0.5 italic">
               {required ? "等待上传..." : "等待上传..."}
            </div>
        )}
     </div>
  </div>
);

// --- Custom Date Range Picker Component ---
const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

const DateRangePicker: React.FC<{
  startDate: string;
  endDate: string;
  onChange: (start: string, end: string) => void;
}> = ({ startDate, endDate, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [viewDate, setViewDate] = useState(new Date());
  const containerRef = useRef<HTMLDivElement>(null);

  // Initialize view based on startDate if exists
  useEffect(() => {
    if (startDate) {
      const d = new Date(startDate);
      if (!isNaN(d.getTime())) setViewDate(d);
    }
  }, []); // Only on mount/first interaction

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleDateClick = (year: number, month: number, day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    // Logic for range selection
    if (!startDate || (startDate && endDate)) {
       // Start new range (clearing old)
       onChange(dateStr, "");
    } else {
       // Complete range
       if (dateStr < startDate) {
          onChange(dateStr, startDate); // Swap: clicked is start, old start is end
          setIsOpen(false);
       } else {
          onChange(startDate, dateStr); // Standard: old start is start, clicked is end
          setIsOpen(false);
       }
    }
  };
  
  const changeMonth = (offset: number) => {
      const newDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + offset, 1);
      setViewDate(newDate);
  };

  // Render Logic
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth(); // 0-indexed
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month); // 0 = Sun
  
  const days = [];
  for (let i = 0; i < firstDay; i++) days.push(null);
  for (let i = 1; i <= daysInMonth; i++) days.push(i);

  const isSelected = (d: number) => {
      const current = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return current === startDate || current === endDate;
  };
  
  const isInRange = (d: number) => {
      if (!startDate || !endDate) return false;
      const current = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return current > startDate && current < endDate;
  };

  return (
    <div className="relative w-full" ref={containerRef}>
        {/* Trigger Input */}
        <div 
           onClick={() => setIsOpen(!isOpen)}
           className={`
             w-full flex items-center justify-between px-3 py-2.5 bg-white border rounded-lg cursor-pointer transition-all
             ${isOpen ? 'border-rose-400 ring-1 ring-rose-200' : 'border-slate-200 hover:border-rose-300'}
           `}
        >
             <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-700">
                <span className={startDate ? "text-slate-800" : "text-slate-400"}>{startDate || "Start Date"}</span>
                <span className="text-slate-300">→</span>
                <span className={endDate ? "text-slate-800" : "text-slate-400"}>{endDate || "End Date"}</span>
             </div>
             <svg className={`w-4 h-4 text-slate-400 transition-colors ${isOpen ? 'text-rose-500' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
        </div>

        {/* Popover */}
        {isOpen && (
            <div className="absolute top-full left-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-100 p-4 z-50 w-64 animate-fadeIn">
                 {/* Header */}
                 <div className="flex justify-between items-center mb-4">
                     <button onClick={() => changeMonth(-1)} className="p-1 hover:bg-slate-100 rounded text-slate-500 font-bold">←</button>
                     <span className="text-sm font-bold text-slate-700">{year}年 {month+1}月</span>
                     <button onClick={() => changeMonth(1)} className="p-1 hover:bg-slate-100 rounded text-slate-500 font-bold">→</button>
                 </div>
                 
                 {/* Grid */}
                 <div className="grid grid-cols-7 gap-1 text-center mb-2">
                     {['日','一','二','三','四','五','六'].map(d => <span key={d} className="text-[10px] font-bold text-slate-400">{d}</span>)}
                 </div>
                 <div className="grid grid-cols-7 gap-1">
                     {days.map((d, i) => {
                         if (!d) return <div key={i}></div>;
                         const selected = isSelected(d);
                         const inRange = isInRange(d);
                         return (
                             <div 
                               key={i}
                               onClick={() => handleDateClick(year, month, d)}
                               className={`
                                 h-8 flex items-center justify-center text-xs rounded-lg cursor-pointer transition-all
                                 ${selected ? 'bg-rose-500 text-white font-bold shadow-md transform scale-105' : 'text-slate-600 hover:bg-slate-100'}
                                 ${inRange ? 'bg-rose-50 text-rose-700' : ''}
                               `}
                             >
                               {d}
                             </div>
                         )
                     })}
                 </div>
                 
                 <div className="mt-3 pt-3 border-t border-slate-50 text-[10px] text-center text-slate-400">
                     {startDate && !endDate ? "请选择结束日期" : (startDate && endDate ? "已选择范围" : "请选择开始日期")}
                 </div>
            </div>
        )}
    </div>
  );
};

export default ConfigScreen;
