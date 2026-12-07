import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Head } from '@inertiajs/react';
import {
  Menu,
  ChevronRight,
  MessageSquare,
  Send,
  MapPin,
  Calendar,
  Loader2,
  ArrowLeft,
  Check,
  CheckCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Sidebar from '@/components/layout/Sidebar';
import MobileNav from '@/components/layout/MobileNav';
import { getStoredUser, type AuthUser } from '@/lib/auth-service';
import {
  getConversations,
  getMessages,
  sendMessage,
  subscribeToCommunicationStream,
  type ConversationItem,
  type MessageItem,
} from '@/lib/communication-service';

export default function MessagesPage() {
  const [searchParams] = useSearchParams();
  const initialConvId = Number(searchParams.get('conversation')) || null;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [user] = useState<AuthUser | null>(() => getStoredUser());

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<number | null>(initialConvId);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    const res = await getConversations();
    if (res.success) {
      setConversations(res.conversations);
      setSelectedConvId((prev) => prev ?? res.conversations[0]?.idconversation ?? null);
    }
    setLoadingConvs(false);
  }, []);

  const loadMessages = useCallback(async (convId: number) => {
    setLoadingMsgs(true);
    const res = await getMessages(convId);
    if (res.success) {
      setMessages(res.messages);
      setConversations((prev) =>
        prev.map((c) => (c.idconversation === convId ? { ...c, unread_count: 0 } : c))
      );
    }
    setLoadingMsgs(false);
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (selectedConvId) {
      loadMessages(selectedConvId);
    }
  }, [selectedConvId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Temps réel (SSE) : reçoit les nouveaux messages instantanément
  useEffect(() => {
    return subscribeToCommunicationStream({
      onNewMessage: ({ idconversation, message }) => {
        if (idconversation === selectedConvId) {
          setMessages((prev) =>
            prev.some((m) => m.idmessage === message.idmessage) ? prev : [...prev, message]
          );
          // Marquer comme lu côté serveur si la conversation est ouverte
          getMessages(idconversation);
        } else {
          setConversations((prev) =>
            prev.map((c) =>
              c.idconversation === idconversation
                ? {
                    ...c,
                    dernier_message: message.contenu,
                    dernier_message_at: message.created_at,
                    unread_count: (c.unread_count || 0) + 1,
                  }
                : c
            )
          );
        }
      },
    });
  }, [selectedConvId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConvId || !draft.trim() || sending) return;

    const text = draft.trim();
    setSending(true);
    setDraft('');

    const res = await sendMessage(selectedConvId, text);
    setSending(false);

    if (res.success && res.message) {
      setMessages((prev) => [...prev, res.message!]);
      setConversations((prev) =>
        prev.map((c) =>
          c.idconversation === selectedConvId
            ? {
                ...c,
                dernier_message: text,
                dernier_message_at: res.message!.created_at,
              }
            : c
        )
      );
    } else {
      setDraft(text);
    }
  };

  const activeConv = conversations.find((c) => c.idconversation === selectedConvId) || null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex font-sans pb-20 md:pb-0 overflow-x-hidden">
      <Head title="Messagerie - MoveTogether" />

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        customUser={user}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-72'
        }`}
      >
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-500">
              <Link to="/dashboard" className="hover:text-[#1D63ED]">
                Tableau de bord
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <span className="font-bold text-slate-900 dark:text-white">Messagerie</span>
            </div>
          </div>

          <Link to="/reservations">
            <Button variant="outline" size="sm" className="rounded-xl text-xs font-semibold">
              Mes réservations
            </Button>
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-11rem)] min-h-[480px]">
            {/* Colonne gauche : Liste des conversations */}
            <div
              className={`md:col-span-4 border-r border-slate-200/80 dark:border-slate-800 flex flex-col ${
                selectedConvId ? 'hidden md:flex' : 'flex'
              }`}
            >
              <div className="p-4 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Conversations ({conversations.length})
                </h2>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {loadingConvs ? (
                  <div className="py-12 flex justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#1D63ED]" />
                  </div>
                ) : conversations.length === 0 ? (
                  <div className="p-6 text-center space-y-2">
                    <MessageSquare className="w-8 h-8 mx-auto text-slate-300" />
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Aucune discussion pour le moment.
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Cliquez sur « Contacter » depuis une réservation pour démarrer une discussion.
                    </p>
                  </div>
                ) : (
                  conversations.map((conv) => {
                    const active = conv.idconversation === selectedConvId;
                    const name =
                      [conv.interlocuteur_firstname, conv.interlocuteur_lastname]
                        .filter(Boolean)
                        .join(' ') || 'Membre MoveTogether';

                    return (
                      <button
                        key={conv.idconversation}
                        type="button"
                        onClick={() => setSelectedConvId(conv.idconversation)}
                        className={`w-full p-4 text-left transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                          active
                            ? 'bg-blue-50/70 dark:bg-blue-950/30'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {name}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 capitalize">
                              {conv.interlocuteur_role}
                            </span>
                          </div>
                          <p className="text-[11px] font-semibold text-[#1D63ED] truncate">
                            {conv.lieu_depart} → {conv.lieu_arrivee}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {conv.dernier_message || 'Nouvelle conversation'}
                          </p>
                        </div>

                        {conv.unread_count > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#1D63ED] text-white text-[10px] font-black shrink-0">
                            {conv.unread_count}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Colonne droite : Fil de discussion */}
            <div
              className={`md:col-span-8 flex flex-col ${
                selectedConvId ? 'flex' : 'hidden md:flex'
              }`}
            >
              {!activeConv ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-2">
                  <MessageSquare className="w-10 h-10 text-slate-300" />
                  <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                    Sélectionnez une conversation
                  </p>
                </div>
              ) : (
                <>
                  {/* En-tête conversation */}
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedConvId(null)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {[activeConv.interlocuteur_firstname, activeConv.interlocuteur_lastname]
                            .filter(Boolean)
                            .join(' ') || 'Membre MoveTogether'}
                        </p>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#1D63ED]" />
                            {activeConv.lieu_depart} → {activeConv.lieu_arrivee}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {activeConv.datedepart}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
                    {loadingMsgs ? (
                      <div className="py-12 flex justify-center">
                        <Loader2 className="w-6 h-6 animate-spin text-[#1D63ED]" />
                      </div>
                    ) : messages.length === 0 ? (
                      <p className="text-center text-xs text-slate-400 py-8">
                        Aucun message encore. Envoyez le premier message !
                      </p>
                    ) : (
                      messages.map((msg) => {
                        const isMine = Number(msg.expediteur_id) === Number(user?.iduser);
                        return (
                          <div
                            key={msg.idmessage}
                            className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm space-y-1 ${
                                isMine
                                  ? 'bg-[#1D63ED] text-white rounded-br-sm'
                                  : 'bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                              }`}
                            >
                              <p className="leading-relaxed whitespace-pre-wrap">{msg.contenu}</p>
                              <div
                                className={`flex items-center justify-end gap-1 text-[10px] ${
                                  isMine ? 'text-blue-100' : 'text-slate-400'
                                }`}
                              >
                                <span>
                                  {new Date(msg.created_at).toLocaleTimeString('fr-FR', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                                {isMine &&
                                  (msg.lu ? (
                                    <CheckCheck className="w-3 h-3" />
                                  ) : (
                                    <Check className="w-3 h-3" />
                                  ))}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Saisie */}
                  <form
                    onSubmit={handleSend}
                    className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900"
                  >
                    <Input
                      placeholder="Écrivez votre message..."
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      className="h-11 rounded-xl bg-slate-50 dark:bg-slate-800"
                    />
                    <Button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      className="h-11 px-4 rounded-xl bg-[#1D63ED] hover:bg-[#1552C6] text-white font-bold shrink-0"
                    >
                      {sending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </Button>
                  </form>
                </>
              )}
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
