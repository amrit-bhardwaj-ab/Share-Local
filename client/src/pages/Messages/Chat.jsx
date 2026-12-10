/**
 * pages/Messages/Chat.jsx
 *
 * Real-time community messaging interface between members.
 * Supports context-aware dialogues linked to specific listings or exchanges,
 * with Socket.IO real-time message delivery and auto-scroll.
 */

import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { messagingService } from '../../services/messagingService.js';
import { getAccessToken, getSocketUrl } from '../../services/api.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import {
  MessageSquare,
  Send,
  MapPin,
  ShieldCheck,
  Package,
  Sparkles,
  ArrowLeft,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function Chat() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawId = searchParams.get('id');
  const selectedConversationId =
    rawId && rawId !== 'undefined' && rawId !== 'null' ? rawId : null;

  const [messageText, setMessageText] = useState('');
  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);
  const selectedIdRef = useRef(selectedConversationId);

  useEffect(() => {
    selectedIdRef.current = selectedConversationId;
    setMessageText('');
  }, [selectedConversationId]);

  // ── Fetch Conversations List ──────────────────────────────────────────────
  const { data: conversations = [], isLoading: isLoadingConversations } = useQuery({
    queryKey: ['myConversations'],
    queryFn: () => messagingService.getMyConversations(),
  });

  // Automatically select the first conversation if URL id is missing or invalid
  useEffect(() => {
    if (conversations.length === 0) return;
    if (!selectedConversationId) {
      setSearchParams({ id: conversations[0]._id }, { replace: true });
    } else if (rawId === 'undefined' || rawId === 'null') {
      setSearchParams({ id: conversations[0]._id }, { replace: true });
    }
  }, [conversations, selectedConversationId, rawId, setSearchParams]);

  // ── Fetch Active Conversation Details & Messages ──────────────────────────
  const {
    data: activeConvoData,
    isLoading: isLoadingMessages,
  } = useQuery({
    queryKey: ['conversation', selectedConversationId],
    queryFn: () => messagingService.getConversationDetails(selectedConversationId),
    enabled: !!selectedConversationId,
    refetchInterval: 30000, // Gentle fallback polling; real-time comes via Socket.IO
  });

  const messages = activeConvoData?.messages || [];
  const otherParticipant = activeConvoData?.otherParticipant;
  const linkedListing = activeConvoData?.conversation?.listing;

  // ── Real-Time Socket.IO Setup (Single Persistent Authenticated Socket) ────
  const userId = user?.id || user?._id;
  useEffect(() => {
    const token = getAccessToken();
    if (!token || !userId) return;

    const socket = io(getSocketUrl(), {
      withCredentials: true,
      auth: { token },
    });
    socketRef.current = socket;

    const appendToConversationCache = (convoId, incomingMsg) => {
      if (!convoId || !incomingMsg?._id) return;
      queryClient.setQueryData(['conversation', convoId], (oldData) => {
        if (!oldData) return oldData;
        if (oldData.messages?.some((m) => String(m._id) === String(incomingMsg._id))) {
          return oldData;
        }
        return {
          ...oldData,
          messages: [...(oldData.messages || []), incomingMsg],
        };
      });
    };

    socket.on('connect', () => {
      if (selectedIdRef.current) {
        socket.emit('join_conversation', selectedIdRef.current);
      }
    });

    socket.on('new_message', (newMessage) => {
      const msgConvoId = String(newMessage?.conversation?._id || newMessage?.conversation || '');
      if (!msgConvoId) return;

      appendToConversationCache(msgConvoId, newMessage);
      queryClient.invalidateQueries({ queryKey: ['myConversations'] });

      // Clear unread count cleanly if the recipient is actively reading this thread
      if (msgConvoId === String(selectedIdRef.current || '')) {
        const senderId = String(newMessage?.sender?._id || newMessage?.sender || '');
        if (senderId && senderId !== String(userId)) {
          queryClient.invalidateQueries({ queryKey: ['conversation', msgConvoId] });
        }
      }
    });

    socket.on('message_notification', (payload) => {
      const msgConvoId = String(payload?.conversationId || payload?.message?.conversation || '');
      if (msgConvoId && payload?.message) {
        appendToConversationCache(msgConvoId, payload.message);
      }
      queryClient.invalidateQueries({ queryKey: ['myConversations'] });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [userId, queryClient]);

  // Switch conversation room cleanly without tearing down the socket connection
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !selectedConversationId) return;

    socket.emit('join_conversation', selectedConversationId);
    return () => {
      socket.emit('leave_conversation', selectedConversationId);
    };
  }, [selectedConversationId]);

  // Auto-scroll to bottom of message list
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // ── Send Message Mutation ─────────────────────────────────────────────────
  const sendMutation = useMutation({
    mutationFn: ({ conversationId, text }) =>
      messagingService.sendMessage(conversationId, text),
    onSuccess: (newMsg, variables) => {
      setMessageText('');
      const targetId = String(
        newMsg?.conversation?._id || newMsg?.conversation || variables.conversationId
      );
      queryClient.setQueryData(['conversation', targetId], (oldData) => {
        if (!oldData) return oldData;
        if (oldData.messages?.some((m) => String(m._id) === String(newMsg._id))) return oldData;
        return {
          ...oldData,
          messages: [...(oldData.messages || []), newMsg],
        };
      });
      queryClient.invalidateQueries({ queryKey: ['myConversations'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Could not send message');
    },
  });

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!messageText.trim() || !selectedConversationId) return;
    sendMutation.mutate({
      conversationId: selectedConversationId,
      text: messageText.trim(),
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="bg-white rounded-3xl shadow-card border border-gray-100 overflow-hidden grid grid-cols-1 md:grid-cols-3 h-[78vh]">
        {/* ── Left Column: Conversations List ─────────────────────────── */}
        <div
          className={`border-r border-gray-100 flex flex-col h-full min-h-0 bg-gray-50/50 ${
            selectedConversationId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-gray-100 bg-white">
            <h2 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
              <MessageSquare className="w-5 h-5 text-primary-500" />
              <span>Messages</span>
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {isLoadingConversations ? (
              <div className="p-8 text-center text-xs text-gray-400">
                Loading conversations...
              </div>
            ) : conversations.length > 0 ? (
              conversations.map((convo) => {
                const isSelected = String(convo._id) === String(selectedConversationId || '');
                const other = convo.otherParticipant;

                return (
                  <button
                    key={convo._id}
                    onClick={() => setSearchParams({ id: convo._id })}
                    className={`w-full p-4 text-left flex items-start space-x-3 transition-colors ${
                      isSelected
                        ? 'bg-primary-50/70 border-l-4 border-primary-500'
                        : 'hover:bg-gray-100/70'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-primary-500 to-primary-600 text-white font-bold flex items-center justify-center text-sm flex-shrink-0 shadow-sm">
                      {other?.name ? other.name.charAt(0).toUpperCase() : 'U'}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-gray-900 truncate">
                          {other?.name || 'Community Member'}
                        </span>
                        {convo.unreadCount > 0 && (
                          <span className="w-5 h-5 rounded-full bg-primary-500 text-white text-[10px] font-bold flex items-center justify-center">
                            {convo.unreadCount}
                          </span>
                        )}
                      </div>

                      {convo.listing?.title && (
                        <p className="text-[11px] font-semibold text-primary-600 truncate mt-0.5">
                          Re: {convo.listing.title}
                        </p>
                      )}

                      <p className="text-xs text-gray-500 truncate mt-1">
                        {convo.lastMessage?.text || 'No messages yet'}
                      </p>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-8 text-center space-y-2">
                <MessageSquare className="w-8 h-8 text-gray-300 mx-auto" />
                <p className="text-xs text-gray-500">No active conversations</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Right Column: Active Chat Window ────────────────────────── */}
        <div
          className={`md:col-span-2 flex flex-col h-full min-h-0 bg-white ${
            !selectedConversationId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {selectedConversationId && activeConvoData ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white z-10">
                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={() => setSearchParams({})}
                    className="md:hidden p-1.5 rounded-lg text-gray-600 hover:bg-gray-100"
                    title="Back to conversations"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="w-10 h-10 rounded-2xl bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">
                    {otherParticipant?.name
                      ? otherParticipant.name.charAt(0).toUpperCase()
                      : 'U'}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center space-x-1.5">
                      <span>{otherParticipant?.name || 'Community Member'}</span>
                      <ShieldCheck className="w-4 h-4 text-green-600" />
                    </h3>
                    <p className="text-xs text-gray-500 flex items-center space-x-1">
                      <MapPin className="w-3 h-3 text-primary-600" />
                      <span>
                        {otherParticipant?.neighbourhood || otherParticipant?.city || 'Local Member'}
                      </span>
                    </p>
                  </div>
                </div>

                {linkedListing && (
                  <Link
                    to={`/listings/${linkedListing._id}`}
                    className="hidden sm:flex items-center space-x-2 text-xs text-gray-600 bg-gray-50 hover:bg-gray-100 px-3 py-1.5 rounded-xl border border-gray-200 transition-colors"
                  >
                    <Package className="w-3.5 h-3.5 text-primary-600" />
                    <span className="font-medium truncate max-w-[150px]">
                      {linkedListing.title}
                    </span>
                  </Link>
                )}
              </div>

              {/* Messages Scroll Area */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-gray-50/30">
                {messages.length > 0 ? (
                  messages.map((msg) => {
                    const currentUserId = String(user?.id || user?._id || '');
                    const senderId = String(msg.sender?._id || msg.sender || '');
                    const isMe = Boolean(currentUserId && senderId && currentUserId === senderId);

                    return (
                      <div
                        key={msg._id}
                        className={`flex flex-col ${
                          isMe ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-md px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                            isMe
                              ? 'bg-primary-600 text-white rounded-br-none shadow-sm'
                              : 'bg-white text-gray-900 border border-gray-200/80 rounded-bl-none shadow-card'
                          }`}
                        >
                          {msg.text}
                        </div>
                        <span className="text-[10px] text-gray-400 mt-1 px-1">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-2 text-gray-400">
                    <Sparkles className="w-8 h-8 text-primary-400" />
                    <p className="text-xs max-w-sm">
                      Agree on a safe public meetup spot, inspect the product in person before
                      paying, and then both parties confirm in Requests & Exchanges.
                    </p>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input Box */}
              <form
                onSubmit={handleSendMessage}
                className="p-3 sm:p-4 border-t border-gray-100 bg-white flex items-center space-x-2"
              >
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Type a message to coordinate pickup or terms..."
                  className="input text-sm flex-1"
                />
                <button
                  type="submit"
                  disabled={!messageText.trim() || sendMutation.isPending}
                  className="btn-primary p-2.5 rounded-xl shadow-md shadow-primary-500/20 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 p-8 text-gray-400">
              <MessageSquare className="w-12 h-12 text-gray-300" />
              <h3 className="text-base font-bold text-gray-700">No conversation selected</h3>
              <p className="text-xs max-w-sm">
                Select a dialogue on the left, or contact a provider directly from any listing page.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

