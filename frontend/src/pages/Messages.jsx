
import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Send,
  Users,
  Shield,
  Flag,
  AlertTriangle,
  CheckCircle2,
  User as UserIcon
} from 'lucide-react';

import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function Messages() {
  const { user, isAdmin } = useAuth();
  const { lang, t } = useLanguage();

  const [contacts, setContacts] = useState([]);
  const [selectedContact, setSelectedContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [reportModalMsgId, setReportModalMsgId] = useState(null);
  const [reportReason, setReportReason] = useState('');

  const chatBottomRef = useRef(null);

  // Fetch contacts list
  const fetchContacts = async () => {
    try {
      const res = await api.get('/api/messages/conversations');

      setContacts(res.data);

      if (!selectedContact && res.data.length > 0) {
        setSelectedContact(res.data[0]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Fetch conversation messages
  const fetchMessages = async () => {
    if (!selectedContact) return;

    try {
      const res = await api.get('/api/messages/history', {
        params: { target_id: selectedContact.id },
      });

      setMessages(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  useEffect(() => {
    fetchMessages();

    const interval = setInterval(fetchMessages, 5000);

    return () => clearInterval(interval);
  }, [selectedContact]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({
      behavior: 'smooth'
    });
  }, [messages]);

  // Send message
  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!inputText.trim() || sending || !selectedContact) return;

    setSending(true);

    try {
      await api.post('/api/messages/send', {
        recipient_id: selectedContact.is_group
          ? null
          : selectedContact.id,
        is_group: selectedContact.is_group,
        message_text: inputText.trim(),
      });

      setInputText('');
      fetchMessages();

    } catch (err) {
      alert(
        err.response?.data?.detail ||
        'Failed to send message'
      );
    } finally {
      setSending(false);
    }
  };

  // Report message
  const handleReportMessage = async () => {
    if (!reportModalMsgId) return;

    try {
      await api.post(
        `/api/messages/report/${reportModalMsgId}`,
        {
          reason: reportReason || 'Inappropriate content',
        }
      );

      alert(
        lang === 'ta'
          ? 'செய்தி நிர்வாகியின் பார்வைக்கு அனுப்பப்பட்டது.'
          : 'Message reported to admin.'
      );

      setReportModalMsgId(null);
      setReportReason('');

      fetchMessages();

    } catch (err) {
      alert('Failed to report message');
    }
  };

  return (
    <div className="space-y-4">

      {/* PAGE HEADER */}

      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <MessageSquare className="w-6 h-6 text-indigo-600" />
          <span>{t('messages.title')}</span>
        </h1>

        <p className="text-xs text-slate-500 mt-0.5">
          {lang === 'ta'
            ? 'அங்கீகரிக்கப்பட்ட குடும்ப உறுப்பினர்கள் மற்றும் நிர்வாகியுடன் பாதுகாப்பான தொடர்பு.'
            : 'Secure communication with verified members and the organization administrator.'}
        </p>
      </div>

      {/* MAIN CHAT INTERFACE */}

      <div className="kite-card h-[680px] min-h-0 grid grid-cols-1 md:grid-cols-3 overflow-hidden">

        {/* LEFT: CONTACT DIRECTORY */}

        <div className="border-r border-slate-200 bg-slate-50/70 flex flex-col h-full min-h-0 overflow-hidden">

          {/* CONTACT HEADER */}

          <div className="shrink-0 p-3.5 border-b border-slate-200 bg-white font-bold text-xs uppercase tracking-wider text-slate-600">
            {t('messages.selectContact')}
          </div>

          {/* SCROLLABLE MEMBERS LIST */}

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100 p-2 space-y-1">

            {contacts.map((c) => {
              const isSelected =
                selectedContact?.id === c.id;

              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedContact(c)}
                  className={`w-full text-left p-3 rounded-xl flex items-center gap-3 transition-all ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'hover:bg-slate-200/60 text-slate-700'
                  }`}
                >

                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold text-xs ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : c.is_group
                        ? 'bg-teal-100 text-teal-800'
                        : c.role === 'admin'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {c.is_group ? (
                      <Users className="w-4 h-4" />
                    ) : c.role === 'admin' ? (
                      <Shield className="w-4 h-4" />
                    ) : (
                      c.name.charAt(0)
                    )}
                  </div>

                  <div className="flex-1 min-w-0">

                    <p
                      className={`text-xs font-bold truncate ${
                        isSelected
                          ? 'text-white'
                          : 'text-slate-900'
                      }`}
                    >
                      {c.name}
                    </p>

                    <p
                      className={`text-[11px] truncate ${
                        isSelected
                          ? 'text-blue-100'
                          : 'text-slate-500'
                      }`}
                    >
                      {c.is_group
                        ? lang === 'ta'
                          ? 'அனைத்து உறுப்பினர்கள்'
                          : 'Public Group'
                        : c.role === 'admin'
                        ? lang === 'ta'
                          ? 'நிர்வாகி (தலைவர்)'
                          : 'Administrator'
                        : lang === 'ta'
                        ? 'குடும்ப உறுப்பினர்'
                        : 'Member'}
                    </p>

                  </div>

                </button>
              );
            })}

          </div>
        </div>

        {/* RIGHT: MESSAGE WINDOW */}

        <div className="md:col-span-2 flex flex-col h-full min-h-0 overflow-hidden bg-white">

          {/* CHAT HEADER */}

          <div className="shrink-0 p-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">

            <div className="flex items-center gap-2.5">

              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-xs">
                {selectedContact?.is_group ? (
                  <Users className="w-4 h-4" />
                ) : (
                  <UserIcon className="w-4 h-4" />
                )}
              </div>

              <div>
                <h3 className="font-bold text-xs text-slate-900">
                  {selectedContact?.name}
                </h3>

                <span className="text-[10px] text-teal-700 font-semibold block">
                  {selectedContact?.is_group
                    ? lang === 'ta'
                      ? 'பொது அறிவிப்புகள் மற்றும் கலந்துரையாடல்'
                      : 'Organization Announcements'
                    : lang === 'ta'
                    ? 'தனிப்பட்ட அரட்டை'
                    : 'End-to-end Private Chat'}
                </span>
              </div>

            </div>

          </div>

          {/* SCROLLABLE MESSAGES STREAM */}

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3 bg-slate-50/30">

            {messages.length === 0 ? (

              <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                <MessageSquare className="w-8 h-8 mb-2 text-slate-300" />

                <p>
                  {lang === 'ta'
                    ? 'உரையாடலைத் தொடங்க கீழே தட்டச்சு செய்யவும்.'
                    : 'Type below to start conversation.'}
                </p>
              </div>

            ) : (

              messages.map((m) => {
                const isMine = m.is_mine;

                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      isMine ? 'items-end' : 'items-start'
                    } group`}
                  >

                    <span className="text-[10px] font-bold text-slate-500 mb-0.5 px-1">
                      {isMine
                        ? lang === 'ta'
                          ? 'நீங்கள்'
                          : 'You'
                        : m.sender_name}
                    </span>

                    <div className="flex items-center gap-1.5 max-w-[80%]">

                      {!isMine && !m.is_reported && (
                        <button
                          onClick={() =>
                            setReportModalMsgId(m.id)
                          }
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-slate-400 hover:text-rose-600"
                          title={t('messages.report')}
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <div
                        className={`p-3 rounded-2xl text-xs leading-relaxed shadow-xs ${
                          isMine
                            ? 'bg-blue-600 text-white rounded-br-none'
                            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'
                        }`}
                      >

                        <p>{m.message_text}</p>

                        <span
                          className={`text-[9px] block text-right mt-1 ${
                            isMine
                              ? 'text-blue-100'
                              : 'text-slate-400'
                          }`}
                        >
                          {new Date(
                            m.created_at
                          ).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>

                      </div>

                    </div>

                    {m.is_reported && (
                      <span className="text-[9px] text-amber-600 font-semibold mt-0.5 px-1">
                        ⚠️{' '}
                        {lang === 'ta'
                          ? 'புகார் செய்யப்பட்டுள்ளது'
                          : 'Under admin review'}
                      </span>
                    )}

                  </div>
                );
              })

            )}

            <div ref={chatBottomRef} />

          </div>

          {/* MESSAGE INPUT BOX */}

          <form
            onSubmit={handleSendMessage}
            className="shrink-0 p-3 border-t border-slate-200 bg-white flex gap-2"
          >

            <input
              type="text"
              value={inputText}
              onChange={(e) =>
                setInputText(e.target.value)
              }
              placeholder={t('messages.typePlaceholder')}
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-blue-600 outline-none"
            />

            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />

              <span className="hidden sm:inline">
                {t('messages.send')}
              </span>
            </button>

          </form>

        </div>
      </div>

      {/* REPORT MODAL */}

      {reportModalMsgId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">

          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200">

            <div className="flex items-center gap-2 text-rose-600 font-bold mb-3">
              <AlertTriangle className="w-5 h-5" />
              <span>{t('messages.report')}</span>
            </div>

            <p className="text-xs text-slate-600 mb-3">
              {t('messages.reportConfirm')}
            </p>

            <input
              type="text"
              value={reportReason}
              onChange={(e) =>
                setReportReason(e.target.value)
              }
              placeholder={
                lang === 'ta'
                  ? 'காரணத்தை உள்ளிடவும் (விரும்பினால்)'
                  : 'Reason (optional)'
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs mb-4"
            />

            <div className="flex gap-2">

              <button
                type="button"
                onClick={() => setReportModalMsgId(null)}
                className="flex-1 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg"
              >
                {lang === 'ta' ? 'ரத்து' : 'Cancel'}
              </button>

              <button
                type="button"
                onClick={handleReportMessage}
                className="flex-1 py-2 text-xs font-bold text-white bg-rose-600 rounded-lg"
              >
                {t('messages.report')}
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}
