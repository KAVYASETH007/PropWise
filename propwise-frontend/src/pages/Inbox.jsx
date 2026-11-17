import React, { useState, useEffect, useContext } from 'react';
import { 
  Inbox as InboxIcon, 
  Send, 
  Clock, 
  CheckCircle, 
  XCircle, 
  Calendar, 
  MessageSquare, 
  MapPin, 
  Phone, 
  Mail,
  Loader2,
  ArrowRight,
  Lock,
  Unlock
} from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';

export default function Inbox() {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState('received');
  const [inquiries, setInquiries] = useState({ received: [], sent: [] });
  const [isLoading, setIsLoading] = useState(true);

  // Track reply input text and loading state per inquiry ID
  const [replyInputs, setReplyInputs] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState(null);
  const [closingChatId, setClosingChatId] = useState(null);

  const getToken = () => {
    let token = localStorage.getItem('propwise_token') || localStorage.getItem('token');
    if (!token) {
      const savedUser = localStorage.getItem('user');
      if (savedUser) {
        try {
          token = JSON.parse(savedUser).token;
        } catch (e) {
          // ignore parse error
        }
      }
    }
    return token;
  };

  useEffect(() => {
    if (!user) return;

    const fetchInquiries = async () => {
      try {
        const token = getToken();
        const headers = { Authorization: `Bearer ${token}` };

        const [receivedRes, sentRes] = await Promise.all([
          fetch('http://localhost:5000/api/inquiries/inbox', { headers }),
          fetch('http://localhost:5000/api/inquiries/sent', { headers })
        ]);

        const receivedData = receivedRes.ok ? await receivedRes.json() : [];
        const sentData = sentRes.ok ? await sentRes.json() : [];

        setInquiries({
          received: Array.isArray(receivedData) ? receivedData : [],
          sent: Array.isArray(sentData) ? sentData : []
        });
      } catch (error) {
        console.error('Failed to fetch inquiries:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchInquiries();
  }, [user]);

  // Helper to update an inquiry object across both received and sent lists
  const syncInquiryInState = (updatedInquiry) => {
    setInquiries(prev => ({
      received: prev.received.map(inq => inq._id === updatedInquiry._id ? updatedInquiry : inq),
      sent: prev.sent.map(inq => inq._id === updatedInquiry._id ? updatedInquiry : inq)
    }));
  };

  // Update status for Visit Requests (Approve / Decline)
  const handleUpdateStatus = async (inquiryId, newStatus) => {
    try {
      const token = getToken();
      const res = await fetch(`http://localhost:5000/api/inquiries/${inquiryId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (res.ok) {
        const updated = await res.json();
        syncInquiryInState(updated);
        toast.success(`Visit request ${newStatus.toLowerCase()}!`);
      }
    } catch (error) {
      console.error('Failed to update status:', error);
      toast.error('Failed to update request status.');
    }
  };

  // Send a reply in a Message thread (Both Buyer and Property Owner can reply)
  const handleSendReply = async (inquiryId) => {
    const text = (replyInputs[inquiryId] || '').trim();
    if (!text) return;

    setSendingReplyId(inquiryId);
    try {
      const token = getToken();
      const res = await fetch(`http://localhost:5000/api/inquiries/${inquiryId}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ text })
      });

      const data = await res.json();
      if (res.ok) {
        syncInquiryInState(data);
        setReplyInputs(prev => ({ ...prev, [inquiryId]: '' }));
        toast.success('Reply sent!');
      } else {
        toast.error(data.message || 'Could not send reply.');
      }
    } catch (error) {
      console.error('Failed to send reply:', error);
      toast.error('Server error while sending reply.');
    } finally {
      setSendingReplyId(null);
    }
  };

  // Property Owner can Close (or Reopen) a Message Chat
  const handleToggleCloseChat = async (inquiryId, reopen = false) => {
    setClosingChatId(inquiryId);
    try {
      const token = getToken();
      const res = await fetch(`http://localhost:5000/api/inquiries/${inquiryId}/close`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ reopen })
      });

      const data = await res.json();
      if (res.ok) {
        syncInquiryInState(data);
        toast.success(reopen ? 'Chat reopened!' : 'Chat closed by owner.');
      } else {
        toast.error(data.message || 'Failed to update chat state.');
      }
    } catch (error) {
      console.error('Failed to close chat:', error);
      toast.error('Server error while updating chat.');
    } finally {
      setClosingChatId(null);
    }
  };

  const token = getToken();

  if (!user && token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!user && !token) {
    return <Navigate to="/login" replace />;
  }

  const currentData = activeTab === 'received' ? inquiries.received : inquiries.sent;
  const currentUserId = (user?._id || user?.id || '').toString();

  const getStatusBadge = (inquiry) => {
    const { status, type } = inquiry;

    if (status === 'Closed') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full bg-slate-200 text-slate-700 border border-slate-300">
          <Lock className="w-3 h-3 mr-1" /> Chat Closed
        </span>
      );
    }

    // For Message threads that are still open, show "Active Chat" instead of "Pending"
    if (type === 'Message' && status === 'Pending') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
          <MessageSquare className="w-3 h-3 mr-1" /> Active Chat
        </span>
      );
    }

    switch (status) {
      case 'Approved':
        return (
          <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle className="w-3.5 h-3.5 mr-1" /> Approved
          </span>
        );
      case 'Declined':
        return (
          <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full bg-red-100 text-red-800 border border-red-200">
            <XCircle className="w-3.5 h-3.5 mr-1" /> Declined
          </span>
        );
      case 'Resolved':
        return (
          <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full bg-gray-100 text-gray-800 border border-gray-200">
            Resolved
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-200">
            <Clock className="w-3.5 h-3.5 mr-1" /> Pending
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="inline-flex items-center justify-center p-3 bg-blue-100 text-blue-700 rounded-xl">
              <InboxIcon className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-gray-900">PropWise Inbox</h1>
              <p className="text-sm text-gray-500 mt-1">Manage your property leads, visit requests, and direct messages.</p>
            </div>
          </div>

          <div className="flex bg-slate-100 p-1 rounded-xl w-full md:w-auto">
            <button
              onClick={() => setActiveTab('received')}
              className={`flex-1 md:flex-none flex items-center justify-center px-6 py-2.5 text-sm font-bold rounded-lg transition-all ${
                activeTab === 'received' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <InboxIcon className="w-4 h-4 mr-2" /> Received
              {inquiries.received.filter(i => i.status === 'Pending').length > 0 && (
                <span className="ml-2 bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                  {inquiries.received.filter(i => i.status === 'Pending').length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('sent')}
              className={`flex-1 md:flex-none flex items-center justify-center px-6 py-2.5 text-sm font-bold rounded-lg transition-all ${
                activeTab === 'sent' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Send className="w-4 h-4 mr-2" /> Sent
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-gray-200 shadow-sm">
            <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-3" />
            <p className="text-gray-500 font-medium">Loading messages...</p>
          </div>
        ) : currentData.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-16 text-center shadow-sm">
            {activeTab === 'received' ? (
              <>
                <InboxIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-gray-800">No Received Inquiries</h3>
                <p className="text-gray-500 mt-2 text-sm max-w-sm mx-auto">You haven't received any messages or visit requests for your properties yet.</p>
              </>
            ) : (
              <>
                <Send className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-gray-800">No Sent Requests</h3>
                <p className="text-gray-500 mt-2 text-sm max-w-sm mx-auto">You haven't contacted any owners or requested property visits yet.</p>
                <Link to="/properties" className="mt-6 inline-flex items-center px-4 py-2 bg-blue-600 text-white font-bold text-sm rounded-xl hover:bg-blue-700 transition">
                  Browse Properties
                </Link>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {currentData.map((inquiry) => {
              const otherParty = activeTab === 'received' ? inquiry.sender : inquiry.recipient;
              const property = inquiry.property || {};
              const isVisitRequest = inquiry.type === 'Visit';
              const isChatClosed = inquiry.status === 'Closed';
              const isPropertyOwner = activeTab === 'received' || (inquiry.recipient?._id || inquiry.recipient || '').toString() === currentUserId;

              // Build the chat history for 'Message' inquiries (supports both new and legacy records)
              const threadMessages =
                inquiry.conversation && inquiry.conversation.length > 0
                  ? inquiry.conversation
                  : [
                      {
                        sender: inquiry.sender,
                        senderName: inquiry.sender?.name || 'Buyer',
                        text: inquiry.message,
                        createdAt: inquiry.createdAt
                      }
                    ];

              return (
                <div key={inquiry._id} className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex flex-col lg:flex-row gap-6">
                    
                    {/* Left Column: Property Info */}
                    <div className="w-full lg:w-1/3 bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-2 gap-2">
                          <span className={`px-2 py-1 text-[10px] font-bold uppercase rounded ${
                            isVisitRequest ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                          }`}>
                            {isVisitRequest ? 'Visit Inquiry' : 'Direct Message'}
                          </span>
                          {getStatusBadge(inquiry)}
                        </div>
                        <h4 className="font-bold text-gray-900 line-clamp-1">{property.title || 'Property Unavailable'}</h4>
                        <p className="text-xs text-gray-500 flex items-center mt-1">
                          <MapPin className="w-3.5 h-3.5 mr-1" /> {property.location?.city || 'Delhi-NCR'}
                        </p>
                      </div>
                      
                      {property._id && (
                        <Link to={`/property/${property._id}`} className="text-xs font-bold text-blue-600 hover:text-blue-800 mt-4 inline-flex items-center">
                          View Listing <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </Link>
                      )}
                    </div>

                    {/* Right Column: Inquiry / Conversation Details */}
                    <div className="w-full lg:w-2/3 flex flex-col justify-between">
                      <div>
                        {/* Header with Contact Details & Owner Close Chat Option */}
                        <div className="flex flex-wrap items-center justify-between border-b border-gray-100 pb-3 mb-3 gap-2">
                          <div>
                            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                              {activeTab === 'received' ? 'From' : 'To'}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                              <span className="font-bold text-gray-900">{otherParty?.name || 'Unknown User'}</span>
                              {(otherParty?.phone || otherParty?.mobileNumber) && (
                                <span className="text-xs text-gray-600 flex items-center">
                                  <Phone className="w-3 h-3 mr-1" /> {otherParty.phone || otherParty.mobileNumber}
                                </span>
                              )}
                              {otherParty?.email && (
                                <span className="text-xs text-gray-600 flex items-center">
                                  <Mail className="w-3 h-3 mr-1" /> {otherParty.email}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-xs text-gray-400 font-medium">
                              {new Date(inquiry.createdAt).toLocaleDateString()}
                            </span>

                            {/* Owner Option to Close or Reopen a Message Chat */}
                            {!isVisitRequest && isPropertyOwner && (
                              <button
                                type="button"
                                onClick={() => handleToggleCloseChat(inquiry._id, isChatClosed)}
                                disabled={closingChatId === inquiry._id}
                                className={`inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold transition border ${
                                  isChatClosed
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                                } disabled:opacity-50`}
                              >
                                {closingChatId === inquiry._id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                                ) : isChatClosed ? (
                                  <Unlock className="w-3.5 h-3.5 mr-1" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5 mr-1" />
                                )}
                                {isChatClosed ? 'Reopen Chat' : 'Close Chat'}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* CASE 1: VISIT INQUIRY (Keeps Accept / Decline Workflow) */}
                        {isVisitRequest ? (
                          <>
                            {inquiry.requestedDate && (
                              <div className="mb-3 inline-flex items-center px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-sm font-semibold border border-indigo-100">
                                <Calendar className="w-4 h-4 mr-2" />
                                Requested Visit: {new Date(inquiry.requestedDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                              </div>
                            )}

                            <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-700 relative">
                              <MessageSquare className="w-4 h-4 text-gray-300 absolute top-4 left-4" />
                              <p className="pl-6">{inquiry.message}</p>
                            </div>

                            {activeTab === 'received' && inquiry.status === 'Pending' && (
                              <div className="flex gap-3 mt-4 justify-end border-t border-gray-100 pt-4">
                                <button
                                  onClick={() => handleUpdateStatus(inquiry._id, 'Declined')}
                                  className="px-4 py-2 text-sm font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition"
                                >
                                  Decline
                                </button>
                                <button
                                  onClick={() => handleUpdateStatus(inquiry._id, 'Approved')}
                                  className="px-4 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition"
                                >
                                  Approve Request
                                </button>
                              </div>
                            )}
                          </>
                        ) : (
                          /* CASE 2: DIRECT MESSAGE (Two-Way Back-and-Forth Chat Thread) */
                          <div className="space-y-3">
                            {/* Scrollable Conversation Thread */}
                            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 max-h-64 overflow-y-auto space-y-3">
                              {threadMessages.map((msg, idx) => {
                                const msgSenderId = (msg.sender?._id || msg.sender || '').toString();
                                const isMe = msgSenderId === currentUserId;
                                const senderLabel = isMe
                                  ? 'You'
                                  : msg.sender?.name || msg.senderName || otherParty?.name || 'User';

                                return (
                                  <div
                                    key={idx}
                                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                                  >
                                    <div className="flex items-center gap-2 mb-1 px-1">
                                      <span className="text-[11px] font-bold text-gray-600">
                                        {senderLabel}
                                      </span>
                                      {msg.createdAt && (
                                        <span className="text-[10px] text-gray-400">
                                          {new Date(msg.createdAt).toLocaleString([], {
                                            month: 'short',
                                            day: 'numeric',
                                            hour: '2-digit',
                                            minute: '2-digit'
                                          })}
                                        </span>
                                      )}
                                    </div>
                                    <div
                                      className={`max-w-md px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm ${
                                        isMe
                                          ? 'bg-blue-600 text-white rounded-br-none'
                                          : 'bg-white border border-gray-200 text-gray-800 rounded-bl-none'
                                      }`}
                                    >
                                      {msg.text}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Reply Input Box OR Closed Chat Notice */}
                            {isChatClosed ? (
                              <div className="flex items-center justify-between bg-slate-100 border border-slate-200 text-slate-600 px-4 py-2.5 rounded-xl text-xs font-semibold">
                                <span className="flex items-center">
                                  <Lock className="w-3.5 h-3.5 mr-2 text-slate-500" />
                                  This conversation has been closed by the property owner.
                                </span>
                                {isPropertyOwner && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleCloseChat(inquiry._id, true)}
                                    className="text-blue-600 hover:underline font-bold ml-3"
                                  >
                                    Reopen
                                  </button>
                                )}
                              </div>
                            ) : (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleSendReply(inquiry._id);
                                }}
                                className="flex gap-2 pt-1"
                              >
                                <input
                                  type="text"
                                  value={replyInputs[inquiry._id] || ''}
                                  onChange={(e) =>
                                    setReplyInputs(prev => ({
                                      ...prev,
                                      [inquiry._id]: e.target.value
                                    }))
                                  }
                                  placeholder={`Reply to ${otherParty?.name || 'message'}...`}
                                  disabled={sendingReplyId === inquiry._id}
                                  className="flex-1 px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                />
                                <button
                                  type="submit"
                                  disabled={
                                    sendingReplyId === inquiry._id ||
                                    !(replyInputs[inquiry._id] || '').trim()
                                  }
                                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                                >
                                  {sendingReplyId === inquiry._id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Send className="w-4 h-4" />
                                  )}
                                  <span>Reply</span>
                                </button>
                              </form>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}