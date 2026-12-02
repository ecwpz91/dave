import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { AppConfig, ThemeTokens } from '../config/app-config.model';
import { DEFAULT_APP_CONFIG } from '../config/default-app.config';

@Injectable({
  providedIn: 'root'
})
export class ConfigService {
  private config: AppConfig | null = null;

  constructor(private http: HttpClient) {}

  async loadConfig(): Promise<AppConfig> {
    if (this.config) {
      return this.config;
    }

    try {
      const loaded = await firstValueFrom(
        this.http.get<Partial<AppConfig>>('/assets/config.json')
      );
      this.config = deepMergeAppConfig(DEFAULT_APP_CONFIG, loaded);
      this.applyTheme(this.config.theme);
      return this.config;
    } catch (error) {
      console.error('Failed to load config, using defaults', error);
      this.config = { ...DEFAULT_APP_CONFIG };
      this.applyTheme(this.config.theme);
      return this.config;
    }
  }

  getConfig(): AppConfig {
    if (!this.config) {
      throw new Error('Config not loaded. Call loadConfig() first.');
    }
    return this.config;
  }

  getApiUrl(): string {
    return this.getConfig().apiUrl;
  }

  getChatWsUrl(): string {
    return wsUrlFromApiUrl(this.getConfig().apiUrl);
  }

  private applyTheme(theme: ThemeTokens | undefined): void {
    if (typeof document === 'undefined' || !theme) {
      return;
    }
    const root = document.documentElement;
    for (const [key, value] of Object.entries(theme)) {
      root.style.setProperty(key, value);
    }
  }
}

function wsUrlFromApiUrl(apiUrl: string): string {
  try {
    const u = new URL(apiUrl);
    const wsProto = u.protocol === 'https:' ? 'wss:' : 'ws:';
    const basePath = u.pathname.replace(/\/$/, '');
    return `${wsProto}//${u.host}${basePath}/api/chat/ws`;
  } catch {
    return 'ws://localhost:8081/api/chat/ws';
  }
}

function deepMergeAppConfig(base: AppConfig, override: Partial<AppConfig>): AppConfig {
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(override) as (keyof AppConfig)[]) {
    const ov = override[key];
    if (ov === undefined) {
      continue;
    }
    const bv = base[key];
    if (key === 'theme' && ov && typeof ov === 'object' && !Array.isArray(ov) && bv && typeof bv === 'object') {
      out[key] = { ...(bv as ThemeTokens), ...(ov as ThemeTokens) };
    } else if (key === 'content' && ov && typeof ov === 'object' && !Array.isArray(ov) && bv && typeof bv === 'object') {
      out[key] = deepMergeContent(
        bv as AppConfig['content'],
        ov as Partial<AppConfig['content']>
      );
    } else if (Array.isArray(ov)) {
      out[key as string] = ov;
    } else if (ov !== null && typeof ov === 'object' && !Array.isArray(ov) && bv !== null && typeof bv === 'object' && !Array.isArray(bv)) {
      out[key as string] = deepMergePlain(bv as Record<string, unknown>, ov as Record<string, unknown>);
    } else {
      out[key as string] = ov;
    }
  }
  return out as unknown as AppConfig;
}

function deepMergePlain(
  base: Record<string, unknown>,
  override: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(override)) {
    const ov = override[key];
    if (ov === undefined) {
      continue;
    }
    const bv = base[key];
    if (Array.isArray(ov)) {
      out[key] = ov;
    } else if (ov !== null && typeof ov === 'object' && !Array.isArray(ov) && bv !== null && typeof bv === 'object' && !Array.isArray(bv)) {
      out[key] = deepMergePlain(bv as Record<string, unknown>, ov as Record<string, unknown>);
    } else {
      out[key] = ov;
    }
  }
  return out;
}

function deepMergeContent(
  base: AppConfig['content'],
  override: Partial<AppConfig['content']>
): AppConfig['content'] {
  return deepMergePlain(
    base as unknown as Record<string, unknown>,
    override as unknown as Record<string, unknown>
  ) as unknown as AppConfig['content'];
}
