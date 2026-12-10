'use client';

import { TURNSTILE_SITE_KEY } from './config';

/**
 * Cloudflare Turnstile: proves a real person (not a script) is signing in,
 * usually without them doing anything. Supabase checks the token on its side
 * (Attack Protection → CAPTCHA), so scripts cannot skip it by calling
 * Supabase directly with the public key.
 *
 * getCaptchaToken() returns a fresh single-use token, or undefined when no
 * site key is configured (bot check off). Only if Cloudflare is unsure does
 * a small "verify you are human" box appear, bottom right.
 */

interface TurnstileApi {
  render(
    el: HTMLElement,
    opts: {
      sitekey: string;
      action?: string;
      appearance?: 'always' | 'execute' | 'interaction-only';
      callback: (token: string) => void;
      'error-callback': () => void;
      'expired-callback'?: () => void;
      'timeout-callback'?: () => void;
    },
  ): string;
  remove(id: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<void> | null = null;

function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error('Turnstile failed to load'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export const captchaEnabled = Boolean(TURNSTILE_SITE_KEY);

export async function getCaptchaToken(action: string): Promise<string | undefined> {
  if (!captchaEnabled) return undefined;
  await loadTurnstile();
  const api = window.turnstile;
  if (!api) throw new Error('Turnstile unavailable');

  return new Promise<string>((resolve, reject) => {
    const host = document.createElement('div');
    host.className = 'cg-captcha';
    document.body.appendChild(host);
    let id = '';
    const done = () => {
      try {
        if (id) api.remove(id);
      } catch {
        // already gone
      }
      host.remove();
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error('Bot check timed out'));
    }, 60_000);
    id = api.render(host, {
      sitekey: TURNSTILE_SITE_KEY,
      action,
      appearance: 'interaction-only',
      callback: (token) => {
        clearTimeout(timer);
        done();
        resolve(token);
      },
      'error-callback': () => {
        clearTimeout(timer);
        done();
        reject(new Error('Bot check failed'));
      },
    });
  });
}
