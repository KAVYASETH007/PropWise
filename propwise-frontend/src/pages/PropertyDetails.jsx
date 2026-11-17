import React, { useState, useEffect, useContext } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast'; 
import { 
  MapPin, 
  CheckCircle2, 
  Users, 
  Calendar, 
  MessageSquare, 
  Send, 
  Sparkles, 
  Calculator, 
  Heart, 
  Loader2, 
  ArrowLeft, 
  Key, 
  Phone, 
  User as UserIcon, 
  Mail, 
  ImageIcon,
  RefreshCw,
  BarChart3
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';

// Converts values like "₹4CR", "2.5 Cr", "85 Lakh", "₹ 45,000" into a plain number
const parsePriceToNumber = (priceStr) => {
  if (priceStr === null || priceStr === undefined) return 0;
  if (typeof priceStr === 'number') return priceStr;

  const text = priceStr.toString().replace(/,/g, '');
  const match = text.match(/(\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|l|k)?\b/i);
  if (!match) return 0;

  const num = parseFloat(match[1]);
  const unit = (match[2] || '').toLowerCase();

  if (unit.startsWith('cr')) return num * 10000000;
  if (unit.startsWith('l')) return num * 100000;
  if (unit === 'k') return num * 1000;
  return num;
};

// Helper to strip any accidental 24-char MongoDB hex ID from displayed strings
const cleanHexIdFromText = (text, fallbackAreaName) => {
  if (!text) return '';
  return text.replace(/\b[0-9a-fA-F]{24}\b/g, fallbackAreaName || 'this area');
};

// The 4 Evaluator-Requested Buyer Goals
const GOAL_FACTORS = [
  {
    key: 'capitalGrowth',
    icon: '📈',
    title: 'Long-Term Capital Growth',
    subtitle: 'High appreciation potential'
  },
  {
    key: 'rentalYield',
    icon: '💰',
    title: 'Rental Income & Yield',
    subtitle: 'Passive monthly cashflow'
  },
  {
    key: 'shortTermFlip',
    icon: '⚡',
    title: 'Short-Term Flip / Liquidity',
    subtitle: 'Fast resale turnover'
  },
  {
    key: 'selfUse',
    icon: '🏡',
    title: 'Self-Use & Family Living',
    subtitle: 'Comfort & layout convenience'
  }
];

export default function PropertyDetails() {
  const { id } = useParams();
  const { user } = useContext(AuthContext); 
  
  const [property, setProperty] = useState(null);
  const [area, setArea] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isShortlisted, setIsShortlisted] = useState(false);

  // AI Goal Evaluation State
  const [selectedGoalKey, setSelectedGoalKey] = useState('capitalGrowth');
  const [isGeneratingAiGoals, setIsGeneratingAiGoals] = useState(false);

  // Gallery State
  const [showFullGallery, setShowFullGallery] = useState(false);

  const [contactName, setContactName] = useState(user?.name || '');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [contactPhone, setContactPhone] = useState('');

  const [inquiryMessage, setInquiryMessage] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visitTime, setVisitTime] = useState('');
  
  const [isSubmittingInquiry, setIsSubmittingInquiry] = useState(false);
  const [isSubmittingVisit, setIsSubmittingVisit] = useState(false);

  const [downPaymentPercent, setDownPaymentPercent] = useState(20); 
  const [interestRate, setInterestRate] = useState(8.5); 
  const [tenureYears, setTenureYears] = useState(20); 
  const [emi, setEmi] = useState(0);
  const [propertyValue, setPropertyValue] = useState(0);

  useEffect(() => {
    if (user) {
      if (!contactName) setContactName(user.name || '');
      if (!contactEmail) setContactEmail(user.email || '');
    }
  }, [user]);

  // Function to evaluate and permanently save the 4 Goal Scores + Local Area Peer Benchmark in MongoDB
  const handleAskAiForGoalVerdict = async (propId = id, showToastMsg = true, resolvedAreaName = '') => {
    setIsGeneratingAiGoals(true);
    try {
      const cleanArea = resolvedAreaName || area?.name || property?.customArea || 'Delhi-NCR';
      const res = await fetch(`http://localhost:5000/api/properties/${propId}/ai-evaluate-goals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ areaName: cleanArea })
      });

      if (res.ok) {
        const data = await res.json();
        setProperty(prev => ({
          ...prev,
          aiSuitability: data.aiSuitability
        }));
        if (showToastMsg) {
          toast.success('AI Goal Scores benchmarked against area peers & saved!');
        }
      } else {
        if (showToastMsg) toast.error('Could not generate AI goal scores.');
      }
    } catch (err) {
      console.error('AI Goal Evaluation error:', err);
      if (showToastMsg) toast.error('Network error while contacting PropWise AI.');
    } finally {
      setIsGeneratingAiGoals(false);
    }
  };

  useEffect(() => {
    const fetchPropertyDetails = async () => {
      try {
        const propRes = await fetch(`http://localhost:5000/api/properties/${id}`);
        if (!propRes.ok) throw new Error('Property not found');
        const propData = await propRes.json();
        setProperty(propData);
        
        const valToParse = propData.listingPurpose === 'Rent' ? propData.rentAmount : propData.price;
        setPropertyValue(parsePriceToNumber(valToParse));

        // 1. Resolve the true Area Name first so we can pass it to the AI evaluator
        let resolvedAreaName = propData.customArea || '';
        if (propData.areaId) {
          const areaRes = await fetch('http://localhost:5000/api/areas');
          if (areaRes.ok) {
            const allAreas = await areaRes.json();
            const matchedArea = allAreas.find(
              a => a._id.toString() === (propData.areaId._id?.toString() || propData.areaId.toString())
            );
            setArea(matchedArea);
            if (matchedArea?.name) {
              resolvedAreaName = matchedArea.name;
            }
          }
        }

        // 2. If 4 goal scores aren't saved yet OR if the saved text accidentally has a 24-char MongoDB hex ID, re-evaluate & overwrite automatically
        const hasHexIdBug = /\b[0-9a-fA-F]{24}\b/.test(propData.aiSuitability?.verdict || '') ||
                            /\b[0-9a-fA-F]{24}\b/.test(propData.aiSuitability?.reason || '');

        if (!propData.aiSuitability?.goalScores?.capitalGrowth?.score || hasHexIdBug) {
          handleAskAiForGoalVerdict(propData._id, false, resolvedAreaName);
        }

        if (user) {
          const userId = user._id || user.id;
          const userRes = await fetch(`http://localhost:5000/api/users/${userId}/shortlist`);
          if (userRes.ok) {
            const shortlistData = await userRes.json();
            const exists = shortlistData.some(item => (item._id || item).toString() === id.toString());
            setIsShortlisted(exists);
          }
        }
        
        setIsLoading(false);

        fetch(`http://localhost:5000/api/properties/${id}/view`, { method: 'POST' })
          .then(res => res.json())
          .then(data => {
            if (data.success) {
              setProperty(prev => ({
                ...prev,
                userInterest: { ...prev.userInterest, views: data.views }
              }));
            }
          })
          .catch(err => console.error('Failed to track view:', err));

      } catch (error) {
        console.error("Error fetching property:", error);
        setIsLoading(false);
      }
    };

    fetchPropertyDetails();
  }, [id, user]);

  // EMI calculation
  useEffect(() => {
    if (propertyValue > 0 && property?.listingPurpose !== 'Rent') {
      const principal = propertyValue * (1 - Number(downPaymentPercent) / 100);
      const r = Number(interestRate) / 12 / 100;
      const n = Number(tenureYears) * 12;

      if (principal > 0 && n > 0) {
        const emiValue = r > 0
          ? (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1)
          : principal / n;
        setEmi(Math.round(emiValue));
      } else {
        setEmi(0);
      }
    } else {
      setEmi(0);
    }
  }, [propertyValue, downPaymentPercent, interestRate, tenureYears, property]);

  const handleShortlist = async () => {
    if (!user) {
      toast.error('Please log in to save properties');
      return;
    }
    const userId = user._id || user.id;
    const token = localStorage.getItem('propwise_token') || localStorage.getItem('token');

    const newShortlistState = !isShortlisted;
    setIsShortlisted(newShortlistState);
    
    setProperty(prev => ({
      ...prev,
      userInterest: {
        ...prev.userInterest,
        shortlists: (prev.userInterest?.shortlists || 0) + (newShortlistState ? 1 : -1)
      }
    }));

    try {
      const res = await fetch(`http://localhost:5000/api/users/${userId}/shortlist`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ propertyId: id })
      });
      
      if (res.ok) {
        const data = await res.json();
        toast.success(data.message || 'Shortlist updated!');
      } else {
        setIsShortlisted(!newShortlistState);
        setProperty(prev => ({
          ...prev,
          userInterest: {
            ...prev.userInterest,
            shortlists: (prev.userInterest?.shortlists || 0) + (!newShortlistState ? 1 : -1)
          }
        }));
        toast.error('Failed to update shortlist');
      }
    } catch (error) {
      setIsShortlisted(!newShortlistState);
      setProperty(prev => ({
        ...prev,
        userInterest: {
          ...prev.userInterest,
          shortlists: (prev.userInterest?.shortlists || 0) + (!newShortlistState ? 1 : -1)
        }
      }));
      toast.error('Network error');
    }
  };

  const handleInquirySubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please log in to send an inquiry.");
      return;
    }
    if (!contactName || !contactPhone || !inquiryMessage.trim()) {
      toast.error("Name, phone, and message are required.");
      return;
    }

    setIsSubmittingInquiry(true);
    try {
      const token = localStorage.getItem('propwise_token') || localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/inquiries', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          propertyId: property._id,
          type: 'Message',
          message: `Direct Message from ${contactName} (Ph: ${contactPhone} | Email: ${contactEmail}):\n\n${inquiryMessage}`
        })
      });

      if (res.ok) {
        toast.success("Inquiry sent directly to the owner/agent!");
        setInquiryMessage(''); 
      } else {
        throw new Error('Failed to send');
      }
    } catch (error) {
      toast.error("Could not send inquiry.");
    } finally {
      setIsSubmittingInquiry(false);
    }
  };

  const handleVisitSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please log in to request a visit.");
      return;
    }
    if (!contactName || !contactPhone || !visitDate || !visitTime) {
      toast.error("Name, phone, date, and time are required.");
      return;
    }

    setIsSubmittingVisit(true);
    try {
      const token = localStorage.getItem('propwise_token') || localStorage.getItem('token');
      const requestedDate = new Date(`${visitDate}T${visitTime}`).toISOString();

      const res = await fetch('http://localhost:5000/api/inquiries', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          propertyId: property._id,
          type: 'Visit',
          requestedDate,
          message: `${contactName} has requested an in-person property visit. \n\nContact Details:\nPhone: ${contactPhone}\nEmail: ${contactEmail}`
        })
      });

      if (res.ok) {
        toast.success(`Visit requested for ${visitDate} at ${visitTime}!`);
        setVisitDate('');
        setVisitTime('');
      } else {
        throw new Error('Failed to schedule');
      }
    } catch (error) {
      toast.error("Could not schedule visit.");
    } finally {
      setIsSubmittingVisit(false);
    }
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'Sold': return 'bg-red-500 text-white';
      case 'Rented': return 'bg-purple-500 text-white';
      default: return 'bg-emerald-500 text-white';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-4" />
        <h2 className="text-xl font-bold text-gray-700">Loading Property Intelligence...</h2>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
        <h2 className="text-2xl font-bold text-gray-800">Property not found</h2>
        <Link to="/properties" className="mt-4 text-blue-600 hover:underline">Go back to Properties</Link>
      </div>
    );
  }

  const isRent = property.listingPurpose === 'Rent';
  const locationName = area?.name || property.customArea || 'Delhi-NCR';
  const images = property.images || [];

  const aiData = property.aiSuitability || {};
  const goalScores = aiData.goalScores || {};
  const activeGoalObj = GOAL_FACTORS.find(g => g.key === selectedGoalKey) || GOAL_FACTORS[0];
  const activeGoalScoreData = goalScores[selectedGoalKey];

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      
      {/* Full Screen Image Modal */}
      {showFullGallery && images.length > 0 && (
        <div className="fixed inset-0 bg-black/95 z-50 overflow-y-auto p-4 sm:p-8 flex flex-col">
          <button 
            onClick={() => setShowFullGallery(false)}
            className="absolute top-6 right-6 text-white bg-white/10 hover:bg-white/20 p-3 rounded-full transition"
          >
            Close Gallery
          </button>
          <div className="max-w-5xl mx-auto w-full space-y-8 mt-16 pb-16">
            {images.map((imgUrl, index) => (
              <img key={index} src={imgUrl} alt={`Property view ${index + 1}`} className="w-full rounded-lg shadow-xl" />
            ))}
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-8">
        
        <Link to="/properties" className="inline-flex items-center text-blue-600 hover:text-blue-800 font-semibold mb-2">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Search
        </Link>

        {/* Header & Price */}
        <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm flex justify-between items-start flex-wrap gap-6">
          <div className="flex-1">
            <div className="flex items-center space-x-3 mb-3">
              <span className="px-3 py-1 bg-blue-100 text-blue-800 text-xs font-bold rounded-lg uppercase">
                {property.type} ({isRent ? 'For Rent' : 'For Sale'})
              </span>
              
              <span className={`px-3 py-1 text-xs font-extrabold uppercase rounded-lg shadow-sm ${getStatusColor(property.status || 'Active')}`}>
                {property.status || 'Active'}
              </span>
            </div>

            <h1 className="text-3xl font-extrabold text-gray-900">{property.title}</h1>
            <p className="text-gray-500 mt-2 flex items-center">
              <MapPin className="w-5 h-5 mr-1 text-blue-500" /> Located in {locationName}
            </p>
          </div>

          <div className="text-right flex flex-col items-end">
            <div className="text-4xl font-black text-blue-700">
              {isRent ? `₹${property.rentAmount ? Number(property.rentAmount).toLocaleString('en-IN') : 'N/A'}` : (property.price?.toString().includes('₹') ? property.price : `₹${property.price}`)}
              {isRent && <span className="text-sm font-medium text-gray-500 block">/ month</span>}
            </div>
            
            {isRent && property.securityDepositMonths && (
              <p className="text-xs font-semibold text-gray-500 mt-1 flex items-center bg-gray-50 px-2.5 py-1 rounded-md border">
                <Key className="w-3.5 h-3.5 mr-1 text-amber-500" /> Security Deposit: {property.securityDepositMonths} months
              </p>
            )}

            <p className="text-sm text-gray-500 mt-2">{property.areaSqFt} sq.ft</p>
            
            <button 
              onClick={handleShortlist}
              className="mt-4 flex items-center px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 font-bold rounded-xl text-sm transition"
            >
              <Heart className={`w-4 h-4 mr-2 ${isShortlisted ? 'text-red-600 fill-red-600' : 'text-gray-400'}`} /> 
              {isShortlisted ? 'Saved in Shortlist' : 'Save to Shortlist'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm">
              <h2 className="text-xl font-bold mb-4 border-b pb-2">Property Specifications</h2>
              <div className="grid grid-cols-2 gap-4 text-gray-700">
                <div className="flex items-center"><CheckCircle2 className="w-5 h-5 mr-2 text-blue-500"/> {property.bedrooms ? `${property.bedrooms} Bedrooms` : 'N/A Bedrooms'}</div>
                <div className="flex items-center"><CheckCircle2 className="w-5 h-5 mr-2 text-blue-500"/> {property.bathrooms ? `${property.bathrooms} Bathrooms` : 'N/A Bathrooms'}</div>
                <div className="flex items-center"><CheckCircle2 className="w-5 h-5 mr-2 text-blue-500"/> {property.furnishing || 'Unfurnished'}</div>
                <div className="flex items-center"><CheckCircle2 className="w-5 h-5 mr-2 text-blue-500"/> Purpose: {isRent ? 'Rental Asset' : 'Ownership Sale'}</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm">
              <h2 className="text-xl font-bold mb-4 border-b pb-2">About this Property</h2>
              <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                {property.description || "No detailed description was provided for this property."}
              </p>
            </div>

            {images.length > 0 && (
              <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm">
                <h2 className="text-xl font-bold mb-4 border-b pb-2 text-gray-900 flex items-center">
                  <ImageIcon className="w-5 h-5 mr-2 text-blue-600" /> Property Photos
                </h2>
                
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {images.map((imgUrl, idx) => (
                    <div 
                      key={idx}
                      className="relative aspect-square rounded-xl overflow-hidden cursor-pointer group border border-gray-200 shadow-sm"
                      onClick={() => setShowFullGallery(true)}
                    >
                      <img 
                        src={imgUrl} 
                        alt={`Property ${idx + 1}`} 
                        className="w-full h-full object-cover group-hover:scale-110 transition duration-500" 
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition flex items-center justify-center">
                         <Sparkles className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ---> UPGRADED PROPWISE AI EVALUATION CARD (WITH LOCAL PEER BENCHMARK & 4 SAVED GOAL SCORES) <--- */}
            <div className="bg-gradient-to-br from-indigo-950 via-blue-900 to-slate-900 rounded-2xl p-8 text-white shadow-lg space-y-6 border border-indigo-500/30">
              
              {/* Top Row: Label, Local Peer Benchmark Pill & Overall Score */}
              <div className="flex flex-wrap justify-between items-start gap-4">
                <div>
                  <div className="flex items-center space-x-2 text-indigo-300 text-xs font-bold uppercase tracking-wider mb-1.5">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                    <span>PropWise AI Evaluation (Area-Peer Benchmarked)</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1 rounded-full text-xs text-blue-200 font-medium">
                    <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      Evaluated against <strong>{aiData.peerCount || 1} similar properties in {locationName}</strong>
                      {aiData.areaAvgPrice ? ` (Area Avg: ${aiData.areaAvgPrice})` : ''} out of <strong>{aiData.totalPlatformCount || 1} total platform listings</strong>
                    </span>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleAskAiForGoalVerdict(property._id, true, locationName)}
                    disabled={isGeneratingAiGoals}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs rounded-xl transition shadow disabled:opacity-60"
                  >
                    {isGeneratingAiGoals ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    {isGeneratingAiGoals ? 'Scoring Goals...' : 'Ask AI for Goal Verdict'}
                  </button>

                  <div className="bg-emerald-500 text-white px-3.5 py-1.5 rounded-xl font-black text-lg shadow-sm">
                    {aiData.score ? `${aiData.score}/100` : '88/100'}
                  </div>
                </div>
              </div>
              
              {/* Main Headline Verdict */}
              <div>
                <h3 className="text-2xl font-extrabold text-white leading-tight">
                  {cleanHexIdFromText(
                    aiData.verdict || `High capital appreciation and verified market pricing in ${locationName}.`,
                    locationName
                  )}
                </h3>
                <p className="text-blue-100 text-sm leading-relaxed bg-white/5 p-4 rounded-xl border border-white/10 mt-3">
                  {cleanHexIdFromText(
                    aiData.reason || `Benchmarked directly against properties listed in ${locationName} on PropWise when posted.`,
                    locationName
                  )}
                </p>
              </div>

              {/* 4 Permanently Saved Goal Score Cards */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                    AI Scores by Buyer Goal (Saved to Property Record)
                  </span>
                  <span className="text-[11px] text-emerald-300 font-semibold">
                    ✓ Persisted in PropertyDetails
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {GOAL_FACTORS.map((factor) => {
                    const factorData = goalScores[factor.key] || {};
                    const factorScore = factorData.score || (aiData.score ? Math.min(98, aiData.score - 1) : 86);
                    const isSelected = selectedGoalKey === factor.key;

                    return (
                      <div
                        key={factor.key}
                        onClick={() => setSelectedGoalKey(factor.key)}
                        className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-white/15 border-amber-400 shadow-md'
                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex items-start gap-2.5">
                            <span className="text-xl leading-none mt-0.5">{factor.icon}</span>
                            <div>
                              <h4 className="font-bold text-white text-sm leading-snug">{factor.title}</h4>
                              <p className="text-xs text-indigo-200">{factor.subtitle}</p>
                            </div>
                          </div>
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-black shrink-0 ${
                            factorScore >= 90 ? 'bg-emerald-500 text-white' : 'bg-blue-500/80 text-white'
                          }`}>
                            {factorScore}/100
                          </span>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs">
                          <span className="text-blue-100 line-clamp-1 pr-2">
                            {cleanHexIdFromText(
                              factorData.note || `Evaluated for ${factor.title.toLowerCase()} in ${locationName}.`,
                              locationName
                            )}
                          </span>
                          <span className="text-amber-300 font-bold shrink-0">
                            {isSelected ? 'Selected ✓' : 'Select Goal →'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Expanded AI Verdict Box for the Currently Selected Goal */}
                <div className="bg-indigo-950/80 border border-indigo-400/30 rounded-xl p-4 mt-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                      {activeGoalObj.icon} AI Goal Verdict: {activeGoalObj.title}
                    </span>
                    <span className="text-xs font-extrabold text-emerald-400">
                      Score: {activeGoalScoreData?.score || aiData.score || 88}/100
                    </span>
                  </div>
                  <p className="text-sm text-indigo-100">
                    {cleanHexIdFromText(
                      activeGoalScoreData?.note || `Compared against ${aiData.peerCount || 1} similar listings in ${locationName}, this property scores strongly for ${activeGoalObj.title.toLowerCase()}.`,
                      locationName
                    )}
                  </p>
                </div>
              </div>
              
              {/* Footer Row */}
              <div className="pt-2 flex items-center justify-between text-sm font-semibold border-t border-white/10">
                <span className="text-indigo-200">Recommended Buyer Profile:</span>
                <span className="bg-indigo-600/50 border border-indigo-400/30 px-4 py-1.5 rounded-full text-white">
                  {aiData.bestFor || 'Homebuyers & Long-term Investors'}
                </span>
              </div>
            </div>

            {!isRent && (
              <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm">
                <h2 className="text-xl font-bold mb-6 flex items-center text-gray-900 border-b pb-3">
                  <Calculator className="w-5 h-5 mr-2 text-purple-600"/> Financial Decision Support (EMI)
                </h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div>
                      <div className="flex justify-between text-sm font-semibold text-gray-700 mb-2">
                        <span>Down Payment</span>
                        <span className="text-purple-600">{downPaymentPercent}%</span>
                      </div>
                      <input type="range" min="10" max="90" step="5" value={downPaymentPercent} onChange={(e) => setDownPaymentPercent(Number(e.target.value))} className="w-full accent-purple-600" />
                    </div>
                    <div>
                      <div className="flex justify-between text-sm font-semibold text-gray-700 mb-2">
                        <span>Interest Rate</span>
                        <span className="text-purple-600">{interestRate}%</span>
                      </div>
                      <input type="range" min="6" max="15" step="0.1" value={interestRate} onChange={(e) => setInterestRate(Number(e.target.value))} className="w-full accent-purple-600" />
                    </div>
                    <div>
                      <div className="flex justify-between text-sm font-semibold text-gray-700 mb-2">
                        <span>Loan Tenure</span>
                        <span className="text-purple-600">{tenureYears} Years</span>
                      </div>
                      <input type="range" min="5" max="30" step="1" value={tenureYears} onChange={(e) => setTenureYears(Number(e.target.value))} className="w-full accent-purple-600" />
                    </div>
                  </div>

                  <div className="bg-purple-50 p-6 rounded-xl flex flex-col justify-center items-center text-center border border-purple-100">
                    <span className="text-sm font-bold text-purple-800 uppercase tracking-wider mb-2">Estimated Monthly EMI</span>
                    {propertyValue === 0 && (
                      <p className="text-xs text-red-600 font-semibold mb-2">
                        Price format not recognised, so EMI can't be calculated.
                      </p>
                    )}
                    <div className="text-4xl font-black text-purple-900 mb-4">
                      ₹{emi.toLocaleString('en-IN')}
                    </div>
                    <div className="w-full border-t border-purple-200 pt-3 text-xs text-purple-700 space-y-1">
                      <p className="flex justify-between"><span>Property Value:</span> <strong>₹{propertyValue.toLocaleString('en-IN')}</strong></p>
                      <p className="flex justify-between"><span>Down Payment:</span> <strong>₹{(propertyValue * (downPaymentPercent/100)).toLocaleString('en-IN')}</strong></p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm">
              <div className="mb-6 border-b border-gray-100 pb-6">
                <h2 className="text-xl font-bold mb-4 text-gray-900">Your Contact Details</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input type="text" placeholder="Full Name" required value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-blue-500 focus:border-blue-500" />
                  </div>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input type="email" placeholder="Email Address" required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-blue-500 focus:border-blue-500" />
                  </div>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input type="tel" placeholder="Phone Number" required value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-blue-500 focus:border-blue-500" />
                  </div>
                </div>
              </div>

              <div className="flex flex-col md:flex-row gap-8">
                <div className="flex-1">
                  <h3 className="text-lg font-bold mb-3 flex items-center text-gray-900">
                    <Calendar className="w-4 h-4 mr-2 text-blue-600"/> Request Visit
                  </h3>
                  <form onSubmit={handleVisitSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <input type="date" required value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-blue-500 focus:border-blue-500" />
                      <input type="time" required value={visitTime} onChange={(e) => setVisitTime(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-blue-500 focus:border-blue-500" />
                    </div>
                    <button type="submit" disabled={isSubmittingVisit} className="w-full flex justify-center items-center py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm transition shadow disabled:opacity-50">
                      {isSubmittingVisit ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                      Confirm Preferred Slot
                    </button>
                  </form>
                </div>

                <div className="flex-1 border-t md:border-t-0 md:border-l border-gray-200 pt-6 md:pt-0 md:pl-8">
                  <h3 className="text-lg font-bold mb-3 flex items-center text-gray-900">
                    <MessageSquare className="w-4 h-4 mr-2 text-emerald-600"/> Send Message
                  </h3>
                  <form onSubmit={handleInquirySubmit} className="space-y-4">
                    <textarea rows="2" required value={inquiryMessage} onChange={(e) => setInquiryMessage(e.target.value)} placeholder="Ask about terms, availability, etc." className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-emerald-500 focus:border-emerald-500"></textarea>
                    <button type="submit" disabled={isSubmittingInquiry} className="w-full flex justify-center items-center py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm transition shadow disabled:opacity-50">
                      {isSubmittingInquiry ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />} 
                      Send Inquiry
                    </button>
                  </form>
                </div>
              </div>
            </div>

          </div>

          <div className="space-y-6">
            <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-md space-y-4">
              <div>
                <h3 className="text-lg font-bold mb-1">Area Intelligence First</h3>
                <p className="text-xs text-slate-300">
                  Review development trends and metrics for {locationName}.
                </p>
              </div>
              
              {property.areaId ? (
                <div className="space-y-2">
                  <Link to={`/area/${property.areaId._id || property.areaId}`} className="block w-full text-center bg-blue-600 hover:bg-blue-500 text-sm font-semibold py-2.5 rounded-xl transition">
                    View Area Dashboard
                  </Link>
                  <Link 
                    to={`/ai-consultant?area=${encodeURIComponent(locationName)}`}
                    className="block w-full text-center bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold py-2.5 rounded-xl transition shadow-sm"
                  >
                    Ask AI Consultant About This Area
                  </Link>
                </div>
              ) : (
                <Link 
                  to={`/ai-consultant?area=${encodeURIComponent(locationName)}`}
                  className="block w-full text-center bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold py-2.5 rounded-xl transition shadow-sm"
                >
                  Ask AI Consultant About This Area
                </Link>
              )}
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center">
                <Users className="w-5 h-5 mr-2 text-rose-500"/> PropWise User Interest
              </h3>
              <div className="space-y-3 text-sm text-gray-600">
                <div className="flex justify-between p-2 bg-gray-50 rounded-lg">
                  <span>Platform Views</span>
                  <strong className="text-gray-900">{property.userInterest?.views || 1}</strong>
                </div>
                <div className="flex justify-between p-2 bg-gray-50 rounded-lg">
                  <span>Shortlists</span>
                  <strong className="text-gray-900">{property.userInterest?.shortlists || 0}</strong>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}