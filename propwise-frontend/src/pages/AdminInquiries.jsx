import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { 
  MessageSquare, 
  Calendar, 
  Trash2, 
  Building2, 
  User, 
  Clock, 
  ArrowRight, 
  Lock, 
  Unlock, 
  ChevronDown, 
  ChevronUp, 
  Send, 
  Loader2 
} from 'lucide-react';

export default function AdminInquiries() {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  // Track expanded conversation drawers & admin replies
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [replyInputs, setReplyInputs] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState(null);
  const [togglingChatId, setTogglingChatId] = useState(null);

  const getToken = () => {
    let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
    if (!token) {
      const userData = localStorage.getItem('user');
      if (userData) {
        try {
          token = JSON.parse(userData).token;
        } catch (e) {
          // ignore parse error
        }
      }
    }
    return token;
  };

  const fetchInquiries = async () => {
    try {
      const token = getToken();
      let res = await fetch('http://localhost:5000/api/inquiries/all', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      // Fallback if /all isn't wired yet
      if (!res.ok) {
        res = await fetch('http://localhost:5000/api/inquiries', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
      }

      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.data || data.inquiries || []);
        setInquiries(list);
      }
    } catch (err) {
      console.error('Error loading inquiries:', err);
      toast.error('Could not load inquiries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInquiries();
  }, []);

  // Update status for Visit Inquiries (or general status override)
  const handleStatusChange = async (id, newStatus) => {
    try {
      const token = getToken();
      let res = await fetch(`http://localhost:5000/api/inquiries/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (!res.ok) {
        res = await fetch(`http://localhost:5000/api/inquiries/${id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ status: newStatus })
        });
      }

      if (res.ok) {
        const updated = await res.json();
        setInquiries(prev =>
          prev.map(item => (item._id === id ? { ...item, ...updated, status: newStatus } : item))
        );
        toast.success(`Inquiry marked as ${newStatus}`);
      } else {
        throw new Error('Failed to update status');
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Close or Reopen a Direct Message Chat Thread
  const handleToggleCloseChat = async (id, reopen = false) => {
    setTogglingChatId(id);
    try {
      const token = getToken();
      const res = await fetch(`http://localhost:5000/api/inquiries/${id}/close`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ reopen })
      });

      if (res.ok) {
        const updated = await res.json();
        setInquiries(prev => prev.map(item => (item._id === id ? updated : item)));
        toast.success(reopen ? 'Message chat reopened!' : 'Message chat closed!');
      } else {
        throw new Error('Failed to update chat state');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingChatId(null);
    }
  };

  // Send a reply in a Message thread from Admin Panel
  const handleSendAdminReply = async (id) => {
    const text = (replyInputs[id] || '').trim();
    if (!text) return;

    setSendingReplyId(id);
    try {
      const token = getToken();
      const res = await fetch(`http://localhost:5000/api/inquiries/${id}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ text })
      });

      const data = await res.json();
      if (res.ok) {
        setInquiries(prev => prev.map(item => (item._id === id ? data : item)));
        setReplyInputs(prev => ({ ...prev, [id]: '' }));
        toast.success('Reply added to conversation!');
      } else {
        toast.error(data.message || 'Failed to send reply');
      }
    } catch (err) {
      toast.error('Server error while sending reply');
    } finally {
      setSendingReplyId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this inquiry record permanently?')) return;
    try {
      const res = await fetch(`http://localhost:5000/api/inquiries/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${getToken()}` }
      });

      if (res.ok) {
        setInquiries(inquiries.filter(item => item._id !== id));
        toast.success('Inquiry deleted');
      } else {
        throw new Error('Failed to delete inquiry');
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'Approved': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'Declined': return 'bg-red-100 text-red-800 border-red-200';
      case 'Resolved': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Closed': return 'bg-slate-200 text-slate-700 border-slate-300';
      default: return 'bg-amber-100 text-amber-800 border-amber-200'; // Pending
    }
  };

  const filteredInquiries = inquiries.filter(inq => {
    const matchesType = filterType === 'All' || inq.type === filterType;
    const matchesStatus = filterStatus === 'All' || (inq.status || 'Pending') === filterStatus;
    return matchesType && matchesStatus;
  });

  if (loading) return <div className="p-8 text-center text-gray-500">Loading platform inquiries & leads...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inquiries & Leads</h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor buyer-owner message threads, visit requests, and chat statuses ({filteredInquiries.length} records)
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-white border border-gray-200 rounded-lg p-1 shadow-sm">
            {['All', 'Visit', 'Message'].map((type) => (
              <button
                key={type}
                onClick={() => setFilterType(type)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${
                  filterType === type
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {type === 'All' ? 'All Types' : type === 'Visit' ? '📅 Visits' : '💬 Messages'}
              </button>
            ))}
          </div>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-700 shadow-sm focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending / Active Chat</option>
            <option value="Approved">Approved</option>
            <option value="Declined">Declined</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed Chats</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-semibold">
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Property & Parties</th>
                <th className="px-6 py-4">Message / Conversation & Visit Slot</th>
                <th className="px-6 py-4">Status / Chat Control</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredInquiries.map((inq) => {
                const isVisit = inq.type === 'Visit';
                const isChatClosed = inq.status === 'Closed';
                const isExpanded = expandedRowId === inq._id;

                // Support both schema field 'property' and fallback 'propertyId'
                const propObj = inq.property || inq.propertyId;
                const propTitle = propObj?.title || 'Property Listing';
                const propId = propObj?._id || (typeof propObj === 'string' ? propObj : null);

                const senderObj = inq.sender || inq.senderId;
                const recipientObj = inq.recipient || inq.recipientId;

                const threadMessages =
                  inq.conversation && inq.conversation.length > 0
                    ? inq.conversation
                    : [
                        {
                          sender: senderObj,
                          senderName: senderObj?.name || 'Buyer',
                          text: inq.message,
                          createdAt: inq.createdAt
                        }
                      ];

                const latestMessage = threadMessages[threadMessages.length - 1];

                return (
                  <React.Fragment key={inq._id}>
                    <tr className="hover:bg-gray-50 transition-colors">
                      {/* Type Badge */}
                      <td className="px-6 py-4 whitespace-nowrap align-top">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                          isVisit ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                        }`}>
                          {isVisit ? <Calendar className="w-3.5 h-3.5 mr-1" /> : <MessageSquare className="w-3.5 h-3.5 mr-1" />}
                          {isVisit ? 'Visit Inquiry' : 'Direct Message'}
                        </span>
                      </td>

                      {/* Property, Sender & Recipient */}
                      <td className="px-6 py-4 align-top">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-blue-500 shrink-0" />
                          {propId ? (
                            <Link to={`/property/${propId}`} className="text-sm font-bold text-blue-600 hover:underline line-clamp-1">
                              {propTitle}
                            </Link>
                          ) : (
                            <span className="text-sm font-bold text-gray-800">{propTitle}</span>
                          )}
                        </div>

                        <div className="mt-1.5 space-y-0.5 text-xs text-gray-500">
                          {senderObj?.name && (
                            <p className="flex items-center gap-1">
                              <User className="w-3 h-3 text-gray-400" />
                              <span className="font-semibold text-gray-700">Buyer:</span> {senderObj.name} ({senderObj.email})
                            </p>
                          )}
                          {recipientObj?.name && (
                            <p className="flex items-center gap-1">
                              <ArrowRight className="w-3 h-3 text-gray-400" />
                              <span className="font-semibold text-gray-700">Owner:</span> {recipientObj.name} ({recipientObj.email})
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Message / Conversation Summary & Visit Slot */}
                      <td className="px-6 py-4 max-w-md align-top">
                        <div className="bg-gray-50 p-2.5 rounded-lg border border-gray-100 space-y-1.5">
                          <p className="text-xs text-gray-700 whitespace-pre-wrap line-clamp-2">
                            {latestMessage?.text || inq.message}
                          </p>

                          {!isVisit && (
                            <div className="flex items-center justify-between pt-1 border-t border-gray-200/70">
                              <span className="text-[11px] font-semibold text-gray-500">
                                💬 {threadMessages.length} {threadMessages.length === 1 ? 'message' : 'messages'} in chat
                              </span>
                              <button
                                type="button"
                                onClick={() => setExpandedRowId(isExpanded ? null : inq._id)}
                                className="inline-flex items-center text-xs font-bold text-blue-600 hover:text-blue-800"
                              >
                                {isExpanded ? (
                                  <>Hide Thread <ChevronUp className="w-3.5 h-3.5 ml-1" /></>
                                ) : (
                                  <>View Thread <ChevronDown className="w-3.5 h-3.5 ml-1" /></>
                                )}
                              </button>
                            </div>
                          )}
                        </div>

                        {inq.requestedDate && (
                          <p className="text-xs font-bold text-purple-700 mt-1.5 flex items-center">
                            <Clock className="w-3.5 h-3.5 mr-1" />
                            Visit Slot: {new Date(inq.requestedDate).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short'
                            })}
                          </p>
                        )}
                      </td>

                      {/* Status Dropdown (for Visits) OR Chat Status + Close/Reopen (for Messages) */}
                      <td className="px-6 py-4 whitespace-nowrap align-top">
                        {isVisit ? (
                          <select
                            value={inq.status || 'Pending'}
                            onChange={(e) => handleStatusChange(inq._id, e.target.value)}
                            className={`text-xs font-bold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none ${getStatusBadgeStyle(inq.status || 'Pending')}`}
                          >
                            <option value="Pending">Pending</option>
                            <option value="Approved">Approved</option>
                            <option value="Declined">Declined</option>
                            <option value="Resolved">Resolved</option>
                          </select>
                        ) : (
                          <div className="flex flex-col items-start gap-2">
                            {isChatClosed ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-700 border border-slate-300">
                                <Lock className="w-3 h-3 mr-1" /> Chat Closed
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <MessageSquare className="w-3 h-3 mr-1" /> Active Chat
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => handleToggleCloseChat(inq._id, isChatClosed)}
                              disabled={togglingChatId === inq._id}
                              className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold border transition ${
                                isChatClosed
                                  ? 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                                  : 'bg-white text-red-600 border-red-200 hover:bg-red-50'
                              } disabled:opacity-50`}
                            >
                              {togglingChatId === inq._id ? (
                                <Loader2 className="w-3 h-3 animate-spin mr-1" />
                              ) : isChatClosed ? (
                                <Unlock className="w-3 h-3 mr-1" />
                              ) : (
                                <Lock className="w-3 h-3 mr-1" />
                              )}
                              {isChatClosed ? 'Reopen Chat' : 'Close Chat'}
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Created Date */}
                      <td className="px-6 py-4 text-xs text-gray-500 whitespace-nowrap align-top">
                        {new Date(inq.createdAt || Date.now()).toLocaleDateString('en-US', {
                          month: 'short', day: 'numeric', year: 'numeric'
                        })}
                      </td>

                      {/* Delete Action */}
                      <td className="px-6 py-4 text-right align-top">
                        <button
                          onClick={() => handleDelete(inq._id)}
                          className="text-red-600 hover:text-red-900 p-2 rounded-lg hover:bg-red-50 transition"
                          title="Delete Inquiry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>

                    {/* Expandable Full Conversation Thread Row for Direct Messages */}
                    {!isVisit && isExpanded && (
                      <tr className="bg-slate-50/90 border-b border-gray-200">
                        <td colSpan="6" className="px-6 py-5">
                          <div className="max-w-3xl mx-auto bg-white border border-gray-200 rounded-xl p-4 shadow-sm space-y-4">
                            <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                              <div className="text-xs font-extrabold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                                <MessageSquare className="w-4 h-4 text-blue-600" />
                                Conversation History: {senderObj?.name || 'Buyer'} ↔ {recipientObj?.name || 'Property Owner'}
                              </div>
                              <span className="text-[11px] text-gray-400">
                                {threadMessages.length} {threadMessages.length === 1 ? 'message' : 'messages'}
                              </span>
                            </div>

                            <div className="max-h-64 overflow-y-auto space-y-3 pr-1">
                              {threadMessages.map((msg, idx) => {
                                const msgSenderId = (msg.sender?._id || msg.sender || '').toString();
                                const ownerId = (recipientObj?._id || recipientObj || '').toString();
                                const isOwnerMsg = msgSenderId && ownerId && msgSenderId === ownerId;
                                const senderLabel =
                                  msg.sender?.name ||
                                  msg.senderName ||
                                  (isOwnerMsg ? recipientObj?.name || 'Owner' : senderObj?.name || 'Buyer');

                                return (
                                  <div
                                    key={idx}
                                    className={`flex flex-col ${isOwnerMsg ? 'items-end' : 'items-start'}`}
                                  >
                                    <div className="flex items-center gap-2 mb-1 px-1">
                                      <span className="text-[11px] font-bold text-gray-700">
                                        {senderLabel} {isOwnerMsg ? '(Owner)' : '(Buyer)'}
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
                                      className={`max-w-md px-3.5 py-2 rounded-xl text-xs leading-relaxed ${
                                        isOwnerMsg
                                          ? 'bg-emerald-600 text-white rounded-br-none'
                                          : 'bg-slate-100 text-gray-800 border border-gray-200 rounded-bl-none'
                                      }`}
                                    >
                                      {msg.text}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Admin Reply or Closed Notice */}
                            {isChatClosed ? (
                              <div className="flex items-center justify-between bg-slate-100 px-3.5 py-2 rounded-lg text-xs text-slate-600 font-semibold">
                                <span className="flex items-center">
                                  <Lock className="w-3.5 h-3.5 mr-1.5 text-slate-500" />
                                  This chat thread is closed.
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleCloseChat(inq._id, true)}
                                  className="text-blue-600 hover:underline font-bold"
                                >
                                  Reopen Thread
                                </button>
                              </div>
                            ) : (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleSendAdminReply(inq._id);
                                }}
                                className="flex gap-2 pt-2 border-t border-gray-100"
                              >
                                <input
                                  type="text"
                                  value={replyInputs[inq._id] || ''}
                                  onChange={(e) =>
                                    setReplyInputs(prev => ({
                                      ...prev,
                                      [inq._id]: e.target.value
                                    }))
                                  }
                                  placeholder="Post an official Admin note / reply to this thread..."
                                  disabled={sendingReplyId === inq._id}
                                  className="flex-1 px-3.5 py-2 bg-slate-50 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <button
                                  type="submit"
                                  disabled={
                                    sendingReplyId === inq._id ||
                                    !(replyInputs[inq._id] || '').trim()
                                  }
                                  className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold rounded-lg transition flex items-center gap-1.5 disabled:opacity-50"
                                >
                                  {sendingReplyId === inq._id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Send className="w-3.5 h-3.5" />
                                  )}
                                  <span>Send</span>
                                </button>
                              </form>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}

              {filteredInquiries.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-gray-400">
                    No inquiries or visit leads match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}