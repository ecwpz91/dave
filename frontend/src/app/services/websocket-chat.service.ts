import { Injectable } from '@angular/core';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { Subject, Observable, Subscription, timer } from 'rxjs';
import { tap, retry, filter } from 'rxjs/operators';
import { ConfigService } from './config.service';

export interface ChatMessage {
  id: string;
  content: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  requiresHumanAssistance?: boolean;
  processingTimeMs?: number;
}

export interface ChatRequest {
  message: string;
}

export interface ChatResponse {
  response: string;
  sessionId: string;
  timestamp?: string;
  processingTimeMs?: number;
  requiresHumanAssistance: boolean;
  /** True only for the greeting sent when the WebSocket opens (not chat replies). */
  welcome?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class WebSocketChatService {
  private socket$: WebSocketSubject<any> | null = null;
  private socketSubscription: Subscription | null = null;
  private messagesSubject = new Subject<ChatMessage>();
  private isConnectedSubject = new Subject<boolean>();
  /** Emits when the socket drops so the UI can clear an in-flight loading state. */
  private disconnectedSubject = new Subject<void>();

  public messages$: Observable<ChatMessage> = this.messagesSubject.asObservable();
  public isConnected$: Observable<boolean> = this.isConnectedSubject.asObservable();
  public disconnected$: Observable<void> = this.disconnectedSubject.asObservable();

  constructor(private configService: ConfigService) {}

  connect(): void {
    if (this.socket$ && !this.socket$.closed) {
      return;
    }

    this.teardownSocket(false);

    const wsUrl = this.configService.getChatWsUrl();
    console.log('Connecting to WebSocket:', wsUrl);

    this.socket$ = webSocket({
      url: wsUrl,
      openObserver: {
        next: () => {
          console.log('WebSocket connected');
          this.isConnectedSubject.next(true);
        }
      },
      closeObserver: {
        next: () => {
          console.log('WebSocket disconnected');
          this.isConnectedSubject.next(false);
          this.disconnectedSubject.next();
          // Keep socket$ so retry() can re-subscribe the same subject.
          // Only clear the reference when the stream fully ends (see subscribe handlers).
        }
      },
      serializer: (value) => JSON.stringify(value),
      deserializer: (e) => JSON.parse(e.data)
    });

    const welcomeShownKey = 'dave-chat-welcome-shown';

    this.socketSubscription = this.socket$.pipe(
      filter((response: any) => {
        const chatResponse = response as ChatResponse;
        if (chatResponse.welcome === true) {
          if (sessionStorage.getItem(welcomeShownKey) === '1') {
            return false;
          }
          sessionStorage.setItem(welcomeShownKey, '1');
        }
        return true;
      }),
      tap((response: any) => {
        const chatResponse = response as ChatResponse;
        const message: ChatMessage = {
          id: this.generateId(),
          content: chatResponse.response,
          sender: 'bot',
          timestamp: new Date(),
          requiresHumanAssistance: chatResponse.requiresHumanAssistance,
          processingTimeMs: chatResponse.processingTimeMs
        };
        this.messagesSubject.next(message);
      }),
      retry({
        delay: () => {
          console.log('WebSocket error, retrying in 3s...');
          return timer(3000);
        }
      })
    ).subscribe({
      error: (err) => {
        console.error('WebSocket subscription error:', err);
        this.isConnectedSubject.next(false);
        this.disconnectedSubject.next();
        this.socket$ = null;
      },
      complete: () => {
        this.isConnectedSubject.next(false);
        this.socket$ = null;
      }
    });
  }

  sendMessage(content: string): void {
    if (!this.socket$ || this.socket$.closed) {
      console.error('WebSocket is not connected');
      this.isConnectedSubject.next(false);
      return;
    }

    const userMessage: ChatMessage = {
      id: this.generateId(),
      content: content,
      sender: 'user',
      timestamp: new Date()
    };
    this.messagesSubject.next(userMessage);

    const request: ChatRequest = { message: content };
    this.socket$.next(request);
  }

  disconnect(): void {
    this.teardownSocket(true);
  }

  private teardownSocket(complete: boolean): void {
    this.socketSubscription?.unsubscribe();
    this.socketSubscription = null;
    if (this.socket$) {
      if (complete) {
        try {
          this.socket$.complete();
        } catch {
          /* ignore */
        }
      }
      this.socket$ = null;
    }
    this.isConnectedSubject.next(false);
  }

  private generateId(): string {
    return Date.now() + Math.random().toString(36).substring(2);
  }
}
