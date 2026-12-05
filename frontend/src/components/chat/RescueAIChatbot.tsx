import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Bot,
  RotateCcw,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  Building2,
  MapPin,
  ExternalLink,
  Minimize2,
  Maximize2,
  Globe,
  Loader2,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { SupportedLanguage } from '../../types';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  language?: SupportedLanguage;
  action_buttons?: Array<{ label: string; path: string }>;
  matched_ngos?: any[];
  model?: string;
  log_id?: string;
  feedback?: 'like' | 'dislike';
}

const STORAGE_KEY = 'annasetu_rescueai_chat_history';
const SESSION_KEY = 'annasetu_rescueai_session_id';

const WELCOME_MESSAGES: Record<SupportedLanguage, string> = {
  en: "Welcome to FoodRescue! I'm your AI assistant. I can help you donate surplus food, discover nearby NGOs, find volunteer opportunities, and understand how FoodRescue works.",
  kn: "FoodRescue ಗೆ ಸುಸ್ವಾಗತ! ನಾನು ನಿಮ್ಮ AI ಸಹಾಯಕ. ಹೆಚ್ಚುವರಿ ಆಹಾರವನ್ನು ದಾನ ಮಾಡಲು, ಹತ್ತಿರದ NGOಗಳನ್ನು ಹುಡುಕಲು, ಸ್ವಯಂಸೇವಕ ಅವಕಾಶಗಳನ್ನು ಅನ್ವೇಷಿಸಲು ಮತ್ತು FoodRescue ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ ಎಂಬುದನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಲು ನಾನು ನಿಮಗೆ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ.",
  hi: "FoodRescue में आपका स्वागत है! मैं आपका एआई सहायक हूँ। मैं अतिरिक्त भोजन दान करने, नजदीकी एनजीओ खोजने, स्वयंसेवी अवसरों का पता लगाने और FoodRescue कैसे काम करता है यह समझने में आपकी मदद कर सकता हूँ।",
};

const SUGGESTIONS: Record<SupportedLanguage, string[]> = {
  en: [
    'How can I donate food?',
    'Check food freshness (FreshCheck AI)',
    'Find nearby NGOs.',
    'How can I register as an NGO?',
    'How can I become a volunteer?',
    'Track my donation.',
    'How does FoodRescue work?',
  ],
  kn: [
    'ನಾನು ಆಹಾರವನ್ನು ಹೇಗೆ ದಾನ ಮಾಡಬಹುದು?',
    'ಆಹಾರದ ತಾಜಾತನ ಪರಿಶೀಲಿಸಿ (FreshCheck AI)',
    'ಹತ್ತಿರದ NGO ಗಳನ್ನು ಹುಡುಕಿ.',
    'NGO ಆಗಿ ನೋಂದಾಯಿಸುವುದು ಹೇಗೆ?',
    'ಸ್ವಯಂಸೇವಕರಾಗುವುದು ಹೇಗೆ?',
    'ನನ್ನ ದಾನವನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.',
    'FoodRescue ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ?',
  ],
  hi: [
    'मैं खाना कैसे दान कर सकता हूँ?',
    'भोजन की ताजगी जांचें (FreshCheck AI)',
    'नजदीकी एनजीओ खोजें।',
    'एनजीओ के रूप में पंजीकरण कैसे करें?',
    'स्वयंसेवक कैसे बनें?',
    'मेरे दान की स्थिति ट्रैक करें।',
    'FoodRescue कैसे काम करता है?',
  ],
};

export const RescueAIChatbot: React.FC = () => {
  const { user } = useAuth();
  const { language: appLanguage } = useLanguage();
  const navigate = useNavigate();

  // Chat window state
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [language, setLanguage] = useState<SupportedLanguage>(appLanguage || 'en');
  const [inputMessage, setInputMessage] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string>('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync language with global app language when changed externally
  useEffect(() => {
    if (appLanguage) {
      setLanguage(appLanguage);
      if (messages.length === 1 && messages[0].id.startsWith('welcome')) {
        setMessages([
          {
            id: `welcome-${Date.now()}`,
            sender: 'bot',
            text: WELCOME_MESSAGES[appLanguage] || WELCOME_MESSAGES.en,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            language: appLanguage,
          },
        ]);
      }
    }
  }, [appLanguage]);

  // Initialize session and history
  useEffect(() => {
    let currentSession = sessionStorage.getItem(SESSION_KEY);
    if (!currentSession) {
      currentSession = `session_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      sessionStorage.setItem(SESSION_KEY, currentSession);
    }
    setSessionId(currentSession);

    // Restore history if present
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          return;
        }
      } catch (e) {
        console.error('Failed to parse chat history:', e);
      }
    }

    // Default Initial Welcome Message
    const initialLang = appLanguage || 'en';
    const initialMsg: ChatMessage = {
      id: 'welcome-1',
      sender: 'bot',
      text: WELCOME_MESSAGES[initialLang] || WELCOME_MESSAGES.en,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      language: initialLang,
    };
    setMessages([initialMsg]);
  }, []);

  // Save history on change
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    }
  }, [messages]);

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && !isMinimized) {
      scrollToBottom();
    }
  }, [messages, isTyping, isOpen, isMinimized]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && !isMinimized) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, isMinimized]);

  // Toggle Language
  const handleLanguageChange = (newLang: SupportedLanguage) => {
    setLanguage(newLang);
    // If only welcome message, swap to other language welcome
    if (messages.length === 1 && messages[0].id.startsWith('welcome')) {
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          sender: 'bot',
          text: WELCOME_MESSAGES[newLang],
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          language: newLang,
        },
      ]);
    }
  };

  // Clear conversation / New Session
  const handleClearConversation = () => {
    const newSession = `session_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    sessionStorage.setItem(SESSION_KEY, newSession);
    setSessionId(newSession);

    const welcomeMsg: ChatMessage = {
      id: `welcome-${Date.now()}`,
      sender: 'bot',
      text: WELCOME_MESSAGES[language],
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      language: language,
    };
    setMessages([welcomeMsg]);
    localStorage.removeItem(STORAGE_KEY);
  };

  // Send message
  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputMessage).trim();
    if (!query || isTyping) return;

    setInputMessage('');

    // Append user message
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-user`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      language: language,
    };

    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setIsTyping(true);

    try {
      // Build brief history for session continuity
      const historyPayload = newMessages.slice(-6).map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('model' as const),
        text: m.text,
      }));

      const res = await api.sendChatMessage({
        message: query,
        sessionId,
        language,
        history: historyPayload,
      });

      const botMsg: ChatMessage = {
        id: `msg-${Date.now()}-bot`,
        sender: 'bot',
        text: res.reply || 'Thank you for reaching out to FoodRescue!',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        language: res.language || language,
        action_buttons: res.action_buttons,
        matched_ngos: res.matched_ngos,
        model: res.model,
        log_id: res.log_id,
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      console.error('Chat error:', err);
      const fallbackMsg: ChatMessage = {
        id: `msg-${Date.now()}-bot-err`,
        sender: 'bot',
        text:
          language === 'kn'
            ? 'ಕ್ಷಮಿಸಿ, ಸಂದೇಶವನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ನೇರವಾಗಿ ಬೆಂಬಲ ತಂಡವನ್ನು ಸಂಪರ್ಕಿಸಿ.'
            : 'I apologize, but I encountered a connection issue. Please try asking again or reach out to our Bagalkote support desk at +91 8354 220000.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        language: language,
        action_buttons: [{ label: language === 'kn' ? 'ನಕ್ಷೆ ನೋಡಿ' : 'Explore Map', path: '/map' }],
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  // Submit Feedback
  const handleFeedback = async (msgId: string, logId: string | undefined, feedback: 'like' | 'dislike') => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, feedback } : m))
    );

    if (logId) {
      try {
        await api.sendChatFeedback({ logId, feedback });
      } catch (e) {
        console.error('Feedback failed:', e);
      }
    }
  };

  // Copy to clipboard
  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Format simple markdown (bold, lists)
  const renderFormattedText = (text: string) => {
    const lines = text.split('\n');
    return (
      <div className="space-y-1.5 leading-relaxed text-[13px] sm:text-sm">
        {lines.map((line, idx) => {
          if (!line.trim()) return <div key={idx} className="h-1" />;

          // Bullet points
          if (line.trim().startsWith('•') || line.trim().startsWith('-')) {
            const content = line.trim().replace(/^[•\-]\s*/, '');
            return (
              <div key={idx} className="flex items-start gap-1.5 pl-1">
                <span className="text-[#F47745] font-bold mt-0.5">•</span>
                <span>{renderInlineBold(content)}</span>
              </div>
            );
          }

          // Numbered list
          if (/^\d+\.\s/.test(line.trim())) {
            return (
              <div key={idx} className="pl-1 font-medium">
                {renderInlineBold(line.trim())}
              </div>
            );
          }

          return <p key={idx}>{renderInlineBold(line)}</p>;
        })}
      </div>
    );
  };

  const renderInlineBold = (str: string) => {
    const parts = str.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-bold text-[#17243A] dark:text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return part;
    });
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* 1. Main Chat Window */}
      {isOpen && (
        <div
          className={`bg-white dark:bg-dark-card rounded-3xl shadow-2xl dark:shadow-dark-elevated border border-[#17243A]/10 dark:border-dark-border flex flex-col overflow-hidden transition-all duration-200 mb-4 ${
            isMinimized
              ? 'w-72 h-14'
              : 'w-[calc(100vw-2rem)] sm:w-[410px] h-[580px] max-h-[85vh]'
          }`}
        >
          {/* Header */}
          <div className="bg-[#17243A] dark:bg-dark-surface text-white p-3.5 sm:p-4 flex items-center justify-between shrink-0 select-none border-b border-white/10 dark:border-dark-border">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#F47745] to-[#F4C96B] flex items-center justify-center text-white shadow-md">
                  <Bot className="w-5 h-5" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#17243A]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-bold text-sm tracking-tight text-white">
                    {language === 'kn' ? 'RescueAI – ಆಹಾರ ಸಹಾಯಕ' : language === 'hi' ? 'नमस्ते! मैं हूँ RescueAI' : "Hello! I'm RescueAI"}
                  </h3>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/15 text-orange-200 font-semibold uppercase tracking-wider">
                    Online
                  </span>
                </div>
                <p className="text-[11px] text-gray-300">
                  {language === 'kn' ? 'ಸ್ಮಾರ್ಟ್ ಆಹಾರ ಸಂರಕ್ಷಣಾ AI' : language === 'hi' ? 'आपका स्मार्ट खाद्य बचाव सहायक' : 'Your Smart Food Rescue Assistant'}
                </p>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-1">
              {/* Language Toggle */}
              <div className="bg-white/10 rounded-xl p-0.5 flex items-center text-xs mr-1">
                <button
                  type="button"
                  onClick={() => handleLanguageChange('en')}
                  className={`px-1.5 py-0.5 rounded-lg font-semibold transition-all ${
                    language === 'en'
                      ? 'bg-[#F47745] text-white shadow-xs'
                      : 'text-gray-300 hover:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange('kn')}
                  className={`px-1.5 py-0.5 rounded-lg font-semibold transition-all ${
                    language === 'kn'
                      ? 'bg-[#F47745] text-white shadow-xs'
                      : 'text-gray-300 hover:text-white'
                  }`}
                >
                  ಕನ್ನಡ
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange('hi')}
                  className={`px-1.5 py-0.5 rounded-lg font-semibold transition-all ${
                    language === 'hi'
                      ? 'bg-[#F47745] text-white shadow-xs'
                      : 'text-gray-300 hover:text-white'
                  }`}
                >
                  हिन्दी
                </button>
              </div>

              {/* Reset History */}
              <button
                type="button"
                onClick={handleClearConversation}
                title="New Conversation"
                className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {/* Minimize */}
              <button
                type="button"
                onClick={() => setIsMinimized(!isMinimized)}
                title={isMinimized ? 'Expand' : 'Minimize'}
                className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
              </button>

              {/* Close */}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close Chat"
                className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body Content (hidden when minimized) */}
          {!isMinimized && (
            <>
              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#F7F5F0]/60 dark:bg-dark-bg/80 scrollbar-thin">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl p-3 sm:p-3.5 shadow-sm text-sm ${
                        msg.sender === 'user'
                          ? 'bg-[#17243A] dark:bg-secondary text-white rounded-br-xs'
                          : 'bg-white dark:bg-dark-card text-[#263247] dark:text-dark-text border border-gray-100 dark:border-dark-border rounded-bl-xs'
                      }`}
                    >
                      {/* Avatar header for bot */}
                      {msg.sender === 'bot' && (
                        <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-gray-100 dark:border-dark-border text-[11px] text-gray-400 dark:text-dark-muted">
                          <span className="font-semibold text-[#F47745] flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            RescueAI
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopyText(msg.id, msg.text)}
                              title="Copy response"
                              className="text-gray-400 hover:text-gray-600 dark:hover:text-dark-text transition-colors"
                            >
                              {copiedId === msg.id ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                            <span>{msg.timestamp}</span>
                          </div>
                        </div>
                      )}

                      {/* Main Message Text */}
                      {renderFormattedText(msg.text)}

                      {/* Matched NGOs Preview Cards */}
                      {msg.matched_ngos && msg.matched_ngos.length > 0 && (
                        <div className="mt-3 pt-2 border-t border-gray-100 dark:border-dark-border space-y-2">
                          <p className="text-[11px] font-bold text-gray-500 dark:text-dark-muted uppercase tracking-wider">
                            Verified NGOs Found:
                          </p>
                          <div className="space-y-1.5">
                            {msg.matched_ngos.slice(0, 2).map((ngo: any) => (
                              <div
                                key={ngo.id || ngo.ngo_name}
                                className="p-2 rounded-xl bg-orange-50/50 dark:bg-dark-elevated border border-orange-200/60 dark:border-dark-border text-xs space-y-0.5"
                              >
                                <div className="flex items-center justify-between font-bold text-[#17243A] dark:text-dark-text">
                                  <span>{ngo.ngo_name}</span>
                                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                    Verified
                                  </span>
                                </div>
                                <p className="text-[11px] text-gray-500 dark:text-dark-muted flex items-center gap-1">
                                  <MapPin className="w-2.5 h-2.5 text-[#F47745]" />
                                  {ngo.address || ngo.city || 'Bagalkote'}
                                </p>
                                <div className="flex items-center justify-between text-[10px] text-gray-600 dark:text-dark-muted pt-1">
                                  <span>Cap: {ngo.available_capacity_kg || 0} kg</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsOpen(false);
                                      navigate('/map');
                                    }}
                                    className="font-bold text-[#F47745] hover:underline flex items-center gap-0.5"
                                  >
                                    View on Map
                                    <ChevronRight className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Smart Action Buttons */}
                      {msg.action_buttons && msg.action_buttons.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-dark-border flex flex-wrap gap-1.5">
                          {msg.action_buttons.map((btn, bIdx) => (
                            <button
                              key={bIdx}
                              type="button"
                              onClick={() => {
                                setIsOpen(false);
                                navigate(btn.path);
                              }}
                              className="px-3 py-1.5 bg-[#F47745] hover:bg-[#F47745]/90 text-white rounded-xl text-xs font-semibold shadow-xs transition-all flex items-center gap-1.5"
                            >
                              <span>{btn.label}</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Bot Message Feedback & User Timestamp */}
                      {msg.sender === 'bot' && (
                        <div className="mt-2.5 pt-1.5 border-t border-gray-50 dark:border-dark-border/40 flex items-center justify-between text-[11px] text-gray-400 dark:text-dark-muted">
                          <span className="text-[10px] text-gray-400 dark:text-dark-muted">
                            {msg.model?.includes('gemini') ? 'Gemini 1.5' : 'RescueAI Core'}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px]">Helpful?</span>
                            <button
                              type="button"
                              onClick={() => handleFeedback(msg.id, msg.log_id, 'like')}
                              className={`p-1 rounded hover:bg-gray-100 dark:hover:bg-dark-elevated transition-colors ${
                                msg.feedback === 'like' ? 'text-emerald-600' : 'text-gray-400 dark:text-dark-muted'
                              }`}
                              title="Yes, helpful"
                            >
                              <ThumbsUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFeedback(msg.id, msg.log_id, 'dislike')}
                              className={`p-1 rounded hover:bg-gray-100 dark:hover:bg-dark-elevated transition-colors ${
                                msg.feedback === 'dislike' ? 'text-red-500' : 'text-gray-400 dark:text-dark-muted'
                              }`}
                              title="Not helpful"
                            >
                              <ThumbsDown className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {msg.sender === 'user' && (
                      <span className="text-[10px] text-gray-400 dark:text-dark-muted mt-1 mr-1">
                        {msg.timestamp}
                      </span>
                    )}
                  </div>
                ))}

                {/* Typing Indicator */}
                {isTyping && (
                  <div className="flex items-start gap-2">
                    <div className="w-7 h-7 rounded-xl bg-orange-100 text-[#F47745] flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4" />
                    </div>
                    <div className="bg-white dark:bg-dark-card p-3 rounded-2xl rounded-bl-xs border border-gray-100 dark:border-dark-border shadow-xs flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#F47745] animate-bounce" />
                      <span className="w-2 h-2 rounded-full bg-[#F47745] animate-bounce [animation-delay:0.2s]" />
                      <span className="w-2 h-2 rounded-full bg-[#F47745] animate-bounce [animation-delay:0.4s]" />
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Suggestions Chips */}
              <div className="px-3 py-2 bg-white dark:bg-dark-card border-t border-gray-100 dark:border-dark-border overflow-x-auto scrollbar-thin">
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  {SUGGESTIONS[language].map((chip, cIdx) => (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={() => handleSendMessage(chip)}
                      className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-dark-elevated hover:bg-orange-50 dark:hover:bg-secondary/20 hover:text-[#F47745] dark:hover:text-secondary hover:border-orange-200 dark:border-dark-border border border-transparent text-[11px] text-gray-700 dark:text-dark-text font-medium transition-all"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Footer */}
              <div className="p-3 bg-white dark:bg-dark-card border-t border-gray-100 dark:border-dark-border">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder={
                      language === 'kn'
                        ? 'RescueAI ಬಳಿ ಏನಾದರೂ ಕೇಳಿ...'
                        : language === 'hi'
                        ? 'RescueAI से कुछ भी पूछें...'
                        : 'Ask RescueAI anything...'
                    }
                    className="flex-1 bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-charcoal dark:text-dark-text rounded-xl px-3.5 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#F47745]/30 focus:border-[#F47745] transition-all"
                  />
                  <button
                    type="submit"
                    disabled={!inputMessage.trim() || isTyping}
                    className="w-9 h-9 rounded-xl bg-[#F47745] hover:bg-[#F47745]/90 disabled:bg-gray-200 dark:disabled:bg-dark-elevated text-white flex items-center justify-center transition-all shadow-xs shrink-0"
                  >
                    {isTyping ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </form>
                <div className="flex items-center justify-between text-[10px] text-gray-400 dark:text-dark-muted mt-2 px-1">
                  <span>Press Enter to send</span>
                  <span>Karnataka Smart Food Grid</span>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* 2. Floating Chatbot Launcher Button */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (isMinimized) setIsMinimized(false);
        }}
        className="group relative flex items-center gap-2.5 px-4 py-3 bg-[#17243A] dark:bg-dark-card hover:bg-[#17243A]/90 dark:hover:bg-dark-elevated text-white rounded-full shadow-2xl dark:shadow-dark-elevated transition-all duration-300 hover:scale-105 border-2 border-white/20 dark:border-dark-border"
        aria-label="Open RescueAI Chatbot"
      >
        <div className="relative">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#F47745] to-[#F4C96B] flex items-center justify-center text-white shadow-sm group-hover:rotate-6 transition-transform">
            <Sparkles className="w-4 h-4" />
          </div>
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#17243A] animate-pulse" />
        </div>
        <div className="text-left hidden sm:block">
          <p className="text-xs font-extrabold tracking-tight">RescueAI</p>
          <p className="text-[10px] text-gray-300 leading-none">Smart Assistant</p>
        </div>
      </button>
    </div>
  );
};
export default RescueAIChatbot;
