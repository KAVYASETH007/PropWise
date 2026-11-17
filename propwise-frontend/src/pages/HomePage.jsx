import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Sparkles, TrendingUp, ShieldCheck, ArrowRight } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50">
      
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-blue-900 via-indigo-950 to-slate-900 text-white py-20 px-4 text-center">
        <div className="max-w-4xl mx-auto">
          
          <div className="inline-flex items-center space-x-2 bg-blue-800/40 border border-blue-700/60 px-3 py-1.5 rounded-full text-blue-200 text-xs font-semibold tracking-wide uppercase mb-6">
            <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
            <span>Delhi-NCR Real-Estate Intelligence</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight mb-6 leading-tight">
            Discover Where <span className="text-blue-400">Delhi-NCR</span> Is Going Next.
          </h1>

          <p className="text-lg md:text-xl text-slate-300 max-w-2xl mx-auto mb-10 leading-relaxed font-normal">
            Understand regional growth, upcoming expressways, and rental potential before choosing a property. Area Intelligence first. Property second.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Link 
              to="/emerging-areas" 
              className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl font-medium bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg transition"
            >
              <Compass className="w-5 h-5 mr-2" />
              Explore Emerging Areas
            </Link>

            <Link 
              to="/upcoming-areas" 
              className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl font-medium bg-amber-600 hover:bg-amber-500 text-white shadow-lg transition"
            >
              <Sparkles className="w-5 h-5 mr-2" />
              Explore Upcoming Areas
            </Link>
          </div>

        </div>
      </section>

      {/* Two Core Pillars Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Our Two Primary Intelligence Pillars
          </h2>
          <p className="text-gray-600 mt-2 text-sm">
            Make decisions based on verified infrastructure timelines, not marketing claims.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Pillar 1: Emerging Areas */}
          <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-xl flex items-center justify-center mb-6">
              <Compass className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-3">1. Emerging Area Intelligence</h3>
            <p className="text-gray-600 text-sm leading-relaxed mb-6">
              Identifies micro-markets currently demonstrating high growth momentum—active residential construction, expanding commercial corridors, operational metro lines, and proven tenant demand.
            </p>
            <Link 
              to="/emerging-areas" 
              className="inline-flex items-center text-sm font-semibold text-emerald-600 hover:text-emerald-700"
            >
              View Emerging Hubs <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </div>

          {/* Pillar 2: Upcoming Areas */}
          <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 bg-amber-100 text-amber-700 rounded-xl flex items-center justify-center mb-6">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-3">2. Upcoming Area Intelligence</h3>
            <p className="text-gray-600 text-sm leading-relaxed mb-6">
              Analyzes early-stage regions positioned near proposed transit expansions, under-construction expressways, and government master plans—classified clearly by construction and certainty status.
            </p>
            <Link 
              to="/upcoming-areas" 
              className="inline-flex items-center text-sm font-semibold text-amber-600 hover:text-amber-700"
            >
              View Upcoming Corridors <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </div>

        </div>
      </section>

    </div>
  );
}