import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { ChatbotComponent } from './components/chatbot/chatbot.component';
import { ConfigService } from './services/config.service';
import type { NavLink } from './config/app-config.model';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, ChatbotComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  private readonly title = inject(Title);
  private readonly configService = inject(ConfigService);

  readonly cfg = this.configService.getConfig();
  readonly currentYear = new Date().getFullYear();

  isChatOpen = signal(false);

  constructor() {
    this.title.setTitle(this.cfg.pageTitle);
  }

  toggleChat() {
    this.isChatOpen.update(v => !v);
  }

  onNavClick(event: MouseEvent, link: NavLink) {
    if (link.action === 'openChat') {
      event.preventDefault();
      this.toggleChat();
    }
  }

  iconClass(icon: string): string {
    return icon.includes(' ') ? icon : `fas ${icon}`;
  }
}
