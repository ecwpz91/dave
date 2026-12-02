import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ConfigService } from '../../services/config.service';

/**
 * Landing view for route `''` when the app shell includes {@code <router-outlet>}.
 * The default shell uses {@link AppComponent} only (no outlet), so this component
 * is optional until routing is wired that way.
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="home-container">
      <h1>{{ cfg.pageTitle }}</h1>
      <p class="intro">{{ intro }}</p>

      <div class="action-buttons">
        <a class="btn btn-primary" routerLink="/chat">
          Chat with {{ cfg.assistantName }}
        </a>
      </div>
    </div>
  `,
  styles: [`
    .home-container {
      max-width: 800px;
      margin: 0 auto;
      padding: 2rem;
      text-align: center;
    }

    h1 {
      font-size: 2.5rem;
      margin-bottom: 1rem;
      color: var(--dave-hero-title, #2c3e50);
    }

    .intro {
      font-size: 1.2rem;
      color: var(--dave-text-muted, #7f8c8d);
      margin-bottom: 2rem;
      line-height: 1.5;
    }

    .action-buttons {
      display: flex;
      gap: 1rem;
      justify-content: center;
      flex-wrap: wrap;
    }

    .btn {
      display: inline-block;
      padding: 1rem 2rem;
      font-size: 1.1rem;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.3s ease;
      text-decoration: none;
    }

    .btn-primary {
      background: linear-gradient(135deg, var(--dave-primary, #3498db) 0%, var(--dave-primary-light, #2980b9) 100%);
      color: white;
    }

    .btn-primary:hover {
      filter: brightness(1.05);
    }
  `]
})
export class HomeComponent {
  private readonly config = inject(ConfigService);

  readonly cfg = this.config.getConfig();

  get intro(): string {
    const tag = this.cfg.agencyTagline?.trim();
    if (tag) {
      return tag;
    }
    return 'Access tools and support for public services. Set agencyTagline in config.json to describe your agency.';
  }
}
