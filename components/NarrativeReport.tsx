import React from 'react';
import ReactMarkdown from 'react-markdown';

interface Props {
  markdown: string;
}

const NarrativeReport: React.FC<Props> = ({ markdown }) => {
  return (
    <div className="bg-indigo-600 rounded-2xl p-6 text-white h-full flex flex-col justify-center shadow-lg relative overflow-hidden">
      {/* Decro */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-10 rounded-full blur-2xl -mr-10 -mt-10"></div>
      
      <div className="flex items-center gap-3 mb-4 relative z-10">
        <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center text-lg backdrop-blur-sm">
          💡
        </div>
        <h3 className="font-bold text-indigo-100 uppercase tracking-widest text-xs">
           AI Analyst Note
        </h3>
      </div>
      
      <div className="text-sm text-indigo-50 font-medium leading-relaxed relative z-10 space-y-2">
          {/* We will let AI generate succinct bullet points, but here we style it */}
          <ReactMarkdown
             components={{
               ul: ({node, ...props}) => <ul className="space-y-3" {...props} />,
               li: ({node, ...props}) => <li className="flex items-start gap-2 opacity-90" {...props}><span className="mt-1.5 w-1.5 h-1.5 bg-indigo-300 rounded-full shrink-0"></span><span>{props.children}</span></li>,
               strong: ({node, ...props}) => <span className="text-white font-bold bg-indigo-500/50 px-1 rounded" {...props} />,
               p: ({node, ...props}) => <p className="mb-2" {...props} />
             }}
          >
            {markdown}
          </ReactMarkdown>
      </div>
    </div>
  );
};

export default NarrativeReport;
