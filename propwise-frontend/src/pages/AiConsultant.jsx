import React, { useState, useEffect, useRef, useContext } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Sparkles, Send, Bot, User, ShieldAlert, Loader2, Plus, Trash2, ChevronDown, Filter, Copy, Check, GitCompare } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';

// Helper to parse inline formatting: **bold**, *italic*, and `code`
const formatInlineText = (text) => {
  if (!text) return null;
  const parts = String(text).split(/(\*\*.*?\*\*|`.*?`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="px-1.5 py-0.5 bg-emerald-50 text-emerald-800 rounded text-xs font-mono border border-emerald-100">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
};

// ChatGPT-style Markdown & Table Renderer (Zero external dependencies needed)
const FormattedAiMessage = ({ content }) => {
  if (!content) return null;

  const lines = String(content).replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Skip empty lines
    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Detect Markdown Tables (| Col1 | Col2 |)
    if (trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.split('|').length > 2) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }

      // Filter out separator lines like |---|---|
      const dataRows = tableLines
        .filter(row => !/^\|[\s\-:|]+\|$/.test(row))
        .map(row =>
          row
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map(cell => cell.trim())
        );

      if (dataRows.length > 0) {
        const headers = dataRows[0];
        const bodyRows = dataRows.slice(1);

        blocks.push(
          <div key={`table-${i}`} className="my-4 overflow-x-auto rounded-xl border border-slate-200 shadow-sm bg-white">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-900 text-white border-b border-slate-200">
                  {headers.map((header, hIdx) => (
                    <th key={hIdx} className="py-3 px-4 font-bold uppercase tracking-wider text-[11px] whitespace-nowrap">
                      {header.replace(/\*\*/g, '')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white hover:bg-emerald-50/40' : 'bg-slate-50/60 hover:bg-emerald-50/40'}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-3 px-4 text-slate-700 leading-relaxed align-top">
                        {formatInlineText(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    // 2. Detect Horizontal Divider (---)
    if (/^-{3,}$/.test(trimmed) || /^\*{3,}$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-4 border-slate-200" />);
      i++;
      continue;
    }

    // 3. Detect Markdown Headings (#, ##, ###) or standalone **Bold Header** lines
    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h3 key={`h3-${i}`} className="text-base font-extrabold text-slate-900 mt-5 mb-2 flex items-center gap-1.5">
          {formatInlineText(trimmed.replace(/^###\s+/, ''))}
        </h3>
      );
      i++;
      continue;
    }
    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      blocks.push(
        <h2 key={`h2-${i}`} className="text-lg font-extrabold text-slate-900 mt-5 mb-2 border-b border-slate-100 pb-1.5">
          {formatInlineText(trimmed.replace(/^#{1,2}\s+/, ''))}
        </h2>
      );
      i++;
      continue;
    }
    if (/^\*\*[^*]+\*\*:?$/.test(trimmed) && trimmed.length < 90) {
      blocks.push(
        <h4 key={`h4-${i}`} className="text-sm sm:text-base font-extrabold text-emerald-900 mt-4 mb-1.5">
          {trimmed.replace(/\*\*/g, '')}
        </h4>
      );
      i++;
      continue;
    }

    // 4. Detect Unordered Bullet Lists (- or * or •)
    if (/^[-*•]\s+/.test(trimmed)) {
      const listItems = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-2.5 space-y-2 pl-1">
          {listItems.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-slate-700 leading-relaxed">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-2 shrink-0" />
              <span className="flex-1">{formatInlineText(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // 5. Detect Numbered Lists (1. , 2. )
    if (/^\d+\.\s+/.test(trimmed)) {
      const numItems = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const match = lines[i].trim().match(/^(\d+)\.\s+(.*)$/);
        if (match) {
          numItems.push({ num: match[1], text: match[2] });
        }
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-2.5 space-y-2 pl-1">
          {numItems.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-slate-700 leading-relaxed">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs shrink-0 mt-0.5">
                {item.num}
              </span>
              <span className="flex-1">{formatInlineText(item.text)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // 6. Detect Blockquote / Key Callout (> )
    if (trimmed.startsWith('> ')) {
      blocks.push(
        <div key={`quote-${i}`} className="my-3 p-3.5 bg-emerald-50/70 border-l-4 border-emerald-500 rounded-r-xl text-slate-700 text-xs sm:text-sm italic">
          {formatInlineText(trimmed.replace(/^>\s+/, ''))}
        </div>
      );
      i++;
      continue;
    }

    // 7. Standard Paragraph
    blocks.push(
      <p key={`p-${i}`} className="my-2 text-slate-700 leading-relaxed">
        {formatInlineText(trimmed)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1">{blocks}</div>;
};

export default function AiConsultant() {
  const { user } = useContext(AuthContext);
  const [searchParams] = useSearchParams();
  const targetArea = searchParams.get('area');
  const messagesEndRef = useRef(null);

  const defaultGreeting = {
    sender: 'ai',
    text: "Hello! I am your **PropWise AI Real-Estate Decision-Support Consultant**. How can I help you analyze emerging corridors, compare properties, or evaluate rental potential today?"
  };

  const [chatSessions, setChatSessions] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([defaultGreeting]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);

  // Helper to get active auth token
  const getToken = () => {
    let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
    if (!token) {
      const userData = localStorage.getItem('user');
      if (userData) {
        try {
          token = JSON.parse(userData).token;
        } catch {
          token = null;
        }
      }
    }
    return token;
  };

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Load sidebar chat list when user logs in or switches accounts
  const fetchChatSessions = async () => {
    try {
      const token = getToken();
      if (!token || !user) {
        setChatSessions([]);
        return;
      }
      const res = await fetch('http://localhost:5000/api/chat/sessions', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setChatSessions(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to load chat sessions:", err);
    }
  };

  useEffect(() => {
    if (user) {
      setActiveChatId(null);
      setMessages([defaultGreeting]);
      fetchChatSessions();
    } else {
      setChatSessions([]);
      setActiveChatId(null);
      setMessages([defaultGreeting]);
    }
  }, [user]);

  // Load a specific chat thread when clicked from the sidebar
  const loadChat = async (id) => {
    setActiveChatId(id);
    try {
      const token = getToken();
      const res = await fetch(`http://localhost:5000/api/chat/history/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages?.length > 0 ? data.messages : [defaultGreeting]);
      }
    } catch (err) {
      console.error("Failed to load chat history:", err);
    }
  };

  // Start a completely new chat
  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([defaultGreeting]);
  };

  // Delete a chat thread
  const handleDeleteChat = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm("Delete this conversation?")) return;
    try {
      const token = getToken();
      await fetch(`http://localhost:5000/api/chat/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (activeChatId === id) handleNewChat();
      fetchChatSessions();
    } catch (err) {
      console.error("Failed to delete chat", err);
    }
  };

  // Copy AI message to clipboard
  const handleCopyMessage = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // Handle Sending Messages
  const handleSend = async (queryText) => {
    const textToSend = queryText || inputQuery;
    if (!textToSend.trim()) return;

    setMessages([...messages, { sender: 'user', text: textToSend }]);
    setInputQuery('');
    setLoading(true);

    try {
      const token = getToken();
      const response = await fetch('http://localhost:5000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : '' 
        },
        body: JSON.stringify({ message: textToSend, chatId: activeChatId })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to fetch AI response');
      
      setMessages(prev => [...prev, { sender: 'ai', text: data.reply }]);
      
      if (!activeChatId && data.chatId) {
        setActiveChatId(data.chatId);
        fetchChatSessions();
      }
    } catch (error) {
      setMessages(prev => [...prev, { sender: 'ai', text: '⚠️ Sorry, I am having trouble connecting.' }]);
    } finally {
      setLoading(false);
    }
  };

  const samplePrompts = [
    "Find me a 3 BHK in Dwarka under 3 Crores",
    "Compare rental potential between Dwarka and Noida properties",
    "What are the best investment corridors for long-term appreciation?"
  ];

  // ---> LOGIN REQUIRED GUARD WHEN LOGGED OUT (Matches Screenshot Design) <---
  if (!user) {
    return (
      <div className="min-h-[82vh] bg-slate-50/40 flex flex-col items-center justify-center px-4 text-center">
        <GitCompare className="w-14 h-14 text-slate-300 mx-auto mb-4 stroke-[1.75]" />
        <h2 className="text-2xl font-extrabold text-slate-900">Login Required</h2>
        <p className="text-sm text-slate-500 mt-2 mb-6">
          You must be logged in to access the PropWise AI Real-Estate Consultant.
        </p>
        <Link
          to="/login"
          className="px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm shadow-sm transition"
        >
          Log In or Register
        </Link>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-4rem)] flex bg-white">
      
      {/* DARK SIDEBAR */}
      <div className="w-72 bg-[#1e1e1e] flex flex-col h-full shrink-0 border-r border-gray-800">
        <div className="p-4">
          <button 
            onClick={handleNewChat}
            className="w-full flex items-center justify-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 px-4 rounded-xl transition font-medium shadow-sm"
          >
            <Plus className="w-5 h-5" />
            <span>New Chat</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          <div className="text-xs font-semibold text-gray-400 mb-3 px-2 flex justify-between items-center">
            <span className="flex items-center cursor-pointer">
              All <ChevronDown className="w-3 h-3 ml-1"/>
            </span>
            <Filter className="w-3.5 h-3.5 cursor-pointer hover:text-white" />
          </div>

          {chatSessions.map(chat => (
            <div 
              key={chat._id}
              onClick={() => loadChat(chat._id)}
              className={`group flex items-center justify-between w-full px-3 py-2.5 rounded-lg text-sm transition cursor-pointer ${
                activeChatId === chat._id
                  ? 'bg-[#2b2b2b] text-white font-medium'
                  : 'text-gray-300 hover:bg-[#2b2b2b] hover:text-white'
              }`}
            >
              <div className="flex items-center space-x-2 overflow-hidden">
                <span className="truncate">{chat.title}</span>
              </div>
              <button 
                onClick={(e) => handleDeleteChat(chat._id, e)}
                className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-400 transition"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* MAIN CHAT AREA */}
      <div className="flex-1 flex flex-col h-full bg-slate-50">
        
        {/* Header */}
        <div className="bg-white px-8 py-5 border-b border-gray-200 flex items-center gap-4 shadow-sm">
          <div className="p-3 bg-emerald-100 rounded-xl text-emerald-700">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">PropWise AI Consultant</h1>
            <p className="text-gray-500 text-sm">Powered by Groq & Verified Real Estate Data</p>
          </div>
        </div>

        {/* Chat Feed (ChatGPT-Style Structured Bubbles) */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
          
          {messages.map((msg, index) => (
            <div key={index} className={`flex items-start max-w-4xl mx-auto gap-4 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.sender === 'ai' && (
                <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm mt-1">
                  <Bot className="w-5 h-5" />
                </div>
              )}
              
              {msg.sender === 'user' ? (
                <div className="max-w-xl rounded-2xl rounded-tr-none px-5 py-3.5 text-sm leading-relaxed bg-slate-900 text-white shadow-sm">
                  {msg.text}
                </div>
              ) : (
                <div className="flex-1 max-w-3xl bg-white border border-gray-200/90 rounded-2xl rounded-tl-none px-6 py-5 text-sm shadow-sm">
                  <FormattedAiMessage content={msg.text} />

                  {/* ChatGPT-style Bottom Action Bar */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-medium text-emerald-700 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> PropWise Verified Intelligence
                    </span>
                    <button
                      onClick={() => handleCopyMessage(msg.text, index)}
                      className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 font-semibold transition"
                    >
                      {copiedIndex === index ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-600">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy response</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {msg.sender === 'user' && (
                <div className="w-9 h-9 rounded-full bg-slate-800 text-white flex items-center justify-center flex-shrink-0 shadow-sm mt-1">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center space-x-3 text-slate-500 text-sm italic max-w-4xl mx-auto pl-12">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
              <span>PropWise AI is analyzing Delhi-NCR inventory & formatting insights...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="bg-white border-t border-gray-200 p-6">
          <div className="max-w-4xl mx-auto space-y-4">
            
            {/* Prompt Chips */}
            {messages.length <= 1 && (
              <div className="flex flex-wrap gap-2 mb-4 justify-center">
                {samplePrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(prompt)}
                    disabled={loading}
                    className="text-xs bg-slate-50 border border-gray-200 hover:border-emerald-500 hover:bg-emerald-50 text-gray-700 px-4 py-2 rounded-full transition shadow-sm disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex gap-3">
              <input 
                type="text" 
                value={inputQuery} 
                onChange={(e) => setInputQuery(e.target.value)} 
                placeholder="Ask about area growth, prices, or specific property recommendations..." 
                disabled={loading} 
                className="flex-grow px-5 py-4 bg-slate-50 border border-gray-300 rounded-xl text-sm focus:ring-emerald-500 focus:border-emerald-500 shadow-sm" 
              />
              <button 
                type="submit" 
                disabled={loading} 
                className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl transition flex items-center shadow disabled:opacity-50"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
            
            <div className="text-center">
              <span className="text-[11px] text-gray-400 flex items-center justify-center">
                <ShieldAlert className="w-3 h-3 mr-1" />
                PropWise AI insights do not constitute certified financial advice.
              </span>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}