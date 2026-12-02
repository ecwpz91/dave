import { Injectable, signal, computed, effect } from '@angular/core';
import { ChatMessage } from './websocket-chat.service';

export interface ChatState {
  messages: ChatMessage[];
  isConnected: boolean;
  isLoading: boolean;
  sessionId: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class ChatStateService {
  // Private signals for state
  private messagesSignal = signal<ChatMessage[]>([]);
  private isConnectedSignal = signal(false);
  private isLoadingSignal = signal(false);
  private sessionIdSignal = signal<string | null>(null);

  // Public readonly computed signals
  messages = this.messagesSignal.asReadonly();
  isConnected = this.isConnectedSignal.asReadonly();
  isLoading = this.isLoadingSignal.asReadonly();
  sessionId = this.sessionIdSignal.asReadonly();

  // Computed values
  messageCount = computed(() => this.messagesSignal().length);
  hasMessages = computed(() => this.messagesSignal().length > 0);
  lastMessage = computed(() => {
    const msgs = this.messagesSignal();
    return msgs.length > 0 ? msgs[msgs.length - 1] : null;
  });

  constructor() {
    // Load chat history from localStorage
    this.loadChatHistory();

    // Persist chat history when messages change
    effect(() => {
      this.saveChatHistory(this.messagesSignal());
    });
  }

  // State mutations
  addMessage(message: ChatMessage) {
    this.messagesSignal.update(messages => [...messages, message]);
  }

  clearMessages() {
    this.messagesSignal.set([]);
    try {
      sessionStorage.removeItem('dave-chat-welcome-shown');
    } catch {
      /* ignore */
    }
  }

  setConnected(connected: boolean) {
    this.isConnectedSignal.set(connected);
  }

  setLoading(loading: boolean) {
    this.isLoadingSignal.set(loading);
  }

  setSessionId(sessionId: string) {
    this.sessionIdSignal.set(sessionId);
  }

  // Persistence
  private saveChatHistory(messages: ChatMessage[]) {
    try {
      localStorage.setItem('chat-history', JSON.stringify(messages.slice(-50))); // Keep last 50 messages
    } catch (error) {
      console.error('Failed to save chat history:', error);
    }
  }

  private loadChatHistory() {
    try {
      const saved = localStorage.getItem('chat-history');
      if (saved) {
        const messages = JSON.parse(saved);
        this.messagesSignal.set(messages);
      }
    } catch (error) {
      console.error('Failed to load chat history:', error);
    }
  }
}
