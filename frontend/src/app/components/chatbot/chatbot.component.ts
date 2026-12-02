import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked, signal, effect, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WebSocketChatService, ChatMessage } from '../../services/websocket-chat.service';
import { ChatStateService } from '../../services/chat-state.service';
import { MarkdownPipe } from '../../pipes/markdown.pipe';
import { ConfigService } from '../../services/config.service';

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule, MarkdownPipe],
  templateUrl: './chatbot.component.html',
  styleUrls: ['./chatbot.component.scss']
})
export class ChatbotComponent implements OnInit, OnDestroy, AfterViewChecked {
  @Input() isOpen = false;
  @Output() toggleChat = new EventEmitter<void>();

  @ViewChild('messageInput', { static: false }) messageInput!: ElementRef<HTMLTextAreaElement>;
  @ViewChild('messagesContainer', { static: false }) messagesContainer!: ElementRef<HTMLDivElement>;

  // Using signals for local state
  currentMessage = signal('');
  isLargeSize = signal(false);
  private shouldScrollToBottom = false;

  // Access state from service as computed signals
  messages = computed(() => this.chatState.messages());
  isConnected = computed(() => this.chatState.isConnected());
  isLoading = computed(() => this.chatState.isLoading());

  readonly uiConfig = inject(ConfigService).getConfig();

  constructor(
    private webSocketService: WebSocketChatService,
    private chatState: ChatStateService
  ) {
    // Load saved size preference
    this.loadSavedSize();

    // Effect to save size when it changes
    effect(() => {
      localStorage.setItem('chatbox-large-size', this.isLargeSize().toString());
    });
  }

  ngOnInit() {
    // Connect to WebSocket
    this.webSocketService.connect();

    // Subscribe to messages
    this.webSocketService.messages$.subscribe(message => {
      this.chatState.addMessage(message);
      this.shouldScrollToBottom = true;

      // Set loading to false when we receive a bot response
      if (message.sender === 'bot') {
        this.chatState.setLoading(false);
      }
    });

    // Subscribe to connection status
    this.webSocketService.isConnected$.subscribe(isConnected => {
      this.chatState.setConnected(isConnected);
      console.log('Connection status:', isConnected);
    });

    // Drop mid-flight: clear spinner so the UI does not hang waiting for a reply
    // that will never arrive on this socket.
    this.webSocketService.disconnected$.subscribe(() => {
      if (this.chatState.isLoading()) {
        this.chatState.setLoading(false);
        this.chatState.addMessage({
          id: Date.now() + '-disconnect',
          content:
            'Connection lost while waiting for a reply. Reconnecting — please send your question again.',
          sender: 'bot',
          timestamp: new Date(),
          requiresHumanAssistance: false
        });
        this.shouldScrollToBottom = true;
      }
    });
  }

  ngOnDestroy() {
    this.webSocketService.disconnect();
  }

  ngAfterViewChecked() {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  sendMessage() {
    const msg = this.currentMessage().trim();
    if (!msg || !this.isConnected() || this.isLoading()) return;

    this.chatState.setLoading(true);
    this.webSocketService.sendMessage(msg);
    this.currentMessage.set('');

    setTimeout(() => {
      if (this.messageInput && document.activeElement === this.messageInput.nativeElement) {
        this.messageInput.nativeElement.focus();
      }
    }, 0);
  }

  reconnect() {
    this.webSocketService.disconnect();
    this.chatState.setLoading(false);
    this.webSocketService.connect();
  }

  clearConversation() {
    this.chatState.clearMessages();
  }

  private scrollToBottom(): void {
    if (this.messagesContainer) {
      const container = this.messagesContainer.nativeElement;
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth'
      });
    }
  }

  onKeyPress(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  closeChatbot() {
    this.toggleChat.emit();
  }

  onChatbotOpen() {
    if (this.isOpen && this.messageInput) {
      setTimeout(() => {
        const selection = window.getSelection();
        if (!selection || selection.toString().length === 0) {
          this.messageInput.nativeElement.focus();
        }
      }, 100);
    }
  }

  copyMessage(content: string) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(content).then(() => {
        this.showCopyConfirmation();
      }).catch(err => {
        console.error('Failed to copy text: ', err);
        this.fallbackCopy(content);
      });
    } else {
      this.fallbackCopy(content);
    }
  }

  private fallbackCopy(content: string) {
    const textArea = document.createElement('textarea');
    textArea.value = content;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
      document.execCommand('copy');
      this.showCopyConfirmation();
    } catch (err) {
      console.error('Fallback copy failed: ', err);
    }

    document.body.removeChild(textArea);
  }

  private showCopyConfirmation() {
    console.log('Message copied to clipboard');
  }

  toggleSize() {
    this.isLargeSize.update(v => !v);
  }

  private loadSavedSize() {
    const saved = localStorage.getItem('chatbox-large-size');
    if (saved) {
      this.isLargeSize.set(saved === 'true');
    }
  }
}
