import React from 'react';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 py-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          
          {/* Brand Info */}
          <div>
            <h3 className="text-white font-bold text-lg mb-2">PropWise</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              AI-Powered Delhi-NCR Real-Estate Intelligence & Decision Support Platform. 
              Prioritizing Area Intelligence First, Property Intelligence Second.
            </p>
          </div>

          {/* Decision Support Philosophy */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-2">Platform Scope</h4>
            <ul className="text-sm text-slate-400 space-y-1">
              <li>• Emerging Area Intelligence</li>
              <li>• Upcoming Infrastructure Analysis</li>
              <li>• Rental & Investment Outlook</li>
              <li>• Data-Driven Property Shortlists</li>
            </ul>
          </div>

          {/* Ethics & Compliance Disclaimer */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-2">Disclaimer</h4>
            <p className="text-xs text-slate-400 leading-relaxed bg-slate-800/60 p-3 rounded-lg border border-slate-700/50">
              PropWise is an analytical decision-support system. Insights are based on available verified regional indicators and estimates. They should not be treated as guaranteed investment returns or financial valuations.
            </p>
          </div>

        </div>

        <div className="border-t border-slate-800 pt-6 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} PropWise. Delhi-NCR Scope.
        </div>
      </div>
    </footer>
  );
}