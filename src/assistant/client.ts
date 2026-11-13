import { Capacitor } from '@capacitor/core';
import { buildFallbackStudioResponse } from './localAssistant';

// Android bundles static assets and has no Vite/Node server. Keep the original
// command engine available offline; an optional HTTPS backend enables Gemini.
export async function requestStudioAgent(options: RequestInit): Promise<Response> {
  const backend = import.meta.env.VITE_STUDIO_API_URL?.replace(/\/$/, '');
  const payload = JSON.parse(String(options.body || '{}'));
  const localResponse = () => Response.json(
    buildFallbackStudioResponse(payload.prompt || '', payload.studioState, payload.language)
  );

  if (Capacitor.isNativePlatform() && !backend) return localResponse();

  try {
    const response = await fetch(`${backend || ''}/api/studio-agent`, options);
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
      return localResponse();
    }
    return response;
  } catch {
    return localResponse();
  }
}
