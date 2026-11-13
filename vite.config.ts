import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildFallbackStudioResponse } from './src/assistant/localAssistant.ts';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

function collectProjectFiles(rootDir: string): string[] {
  const results: string[] = [];
  const rootFiles = [
    'package.json',
    'index.html',
    'vite.config.ts',
    'tsconfig.json',
    'metadata.json',
    '.env.example',
    'public/manifest.json',
    'public/icon.svg',
  ];

  for (const rel of rootFiles) {
    const abs = path.join(rootDir, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      results.push(rel);
    }
  }

  const walk = (dirRel: string) => {
    const dirAbs = path.join(rootDir, dirRel);
    if (!fs.existsSync(dirAbs)) return;
    const entries = fs.readdirSync(dirAbs, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const rel = path.posix.join(dirRel, entry.name);
      if (entry.isDirectory()) {
        walk(rel);
      } else if (entry.isFile()) {
        results.push(rel);
      }
    }
  };

  walk('src');
  return results.sort();
}

function studioAgentApiPlugin(): Plugin {
  return {
    name: 'studio-agent-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];

        if (cleanUrl === '/api/download-source') {
          if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.statusCode = 405;
            res.end('Method not allowed');
            return;
          }
          try {
            const rootDir = projectRoot;
            const files = collectProjectFiles(rootDir);
            const { default: JSZip } = await import('jszip');
            const zip = new JSZip();

            for (const relPath of files) {
              const absPath = path.join(rootDir, relPath);
              const content = fs.readFileSync(absPath);
              zip.file(relPath, content);
            }

            const zipBuffer = await zip.generateAsync({
              type: 'nodebuffer',
              compression: 'DEFLATE',
              compressionOptions: { level: 6 },
            });

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader(
              'Content-Disposition',
              'attachment; filename="TREMBITA-source-code.zip"'
            );
            res.setHeader('Content-Length', String(zipBuffer.length));
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('Access-Control-Allow-Origin', '*');
            if (req.method === 'HEAD') {
              res.end();
            } else {
              res.end(zipBuffer);
            }
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: error?.message || 'Failed to build source archive',
              })
            );
          }
          return;
        }

        if (!req.url || !req.url.startsWith('/api/studio-agent')) {
          return next();
        }

        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        const chunks: any[] = [];
        req.on('data', (chunk) => {
          chunks.push(chunk);
        });

        req.on('end', async () => {
          try {
            const rawBody = Buffer.concat(chunks).toString('utf8');
            const data = JSON.parse(rawBody || '{}');
            const prompt = (data.prompt || '').trim();
            const preferredLang = typeof data.language === 'string' ? data.language : undefined;
            const history = Array.isArray(data.history) ? data.history.slice(-6) : [];
            const studioState = data.studioState || {};

            let aiResult: any = null;

            if (process.env.GEMINI_API_KEY && prompt.length > 0) {
              try {
                const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');
                const ai = new GoogleGenAI({
                  apiKey: process.env.GEMINI_API_KEY,
                  httpOptions: {
                    headers: {
                      'User-Agent': 'aistudio-build',
                    },
                  },
                });

                const historyText = history
                  .map((m: any) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${String(m.text || '')}`)
                  .join('\n');

                const systemInstruction = `You are "TREMBITA AI", a friendly, intelligent conversational AI sound engineer and music producer assistant inside the TREMBITA DAW.

Session context:
- BPM: ${studioState.bpm || 120}
- Key: ${studioState.key || 'C'}
- Stems: ${(studioState.stems || []).map((s: any) => `${s.type} (${s.name}, vol:${s.volume})`).join(', ') || '8 stems loaded'}
- Chords: ${(studioState.chords || []).map((c: any) => c.chord).join(' -> ') || 'C -> G -> Am -> F'}

CRITICAL RULES:
1. Respond in the EXACT language of the user's latest message (Russian, Ukrainian, Polish, or English).
2. Read what the user ACTUALLY wrote.
   - If the user greets you ("Привет", "Привіт", "Hi", "Cześć"), asks casual questions ("Как дела?", "Что ты умеешь?"), thanks you, asks for mixing/music advice, or discusses something unrelated to changing audio parameters: reply naturally, helpfully, and conversationally in "message", and return an EMPTY array "actions": []. NEVER claim you modified sound/EQ/mastering when the user didn't ask for it!
   - ONLY populate "actions" when the user explicitly requests changes to stems, volume, pan, EQ, reverb, delay, compression, drive, BPM, chords, guitar amps, mastering presets, or spatial presets.
3. Return ONLY valid JSON matching this schema:
{
  "message": "Your natural conversational reply or concise confirmation of requested changes",
  "actions": [
    { "type": "stem_volume", "stemType": "lead_vocals" | "backing_vocals" | "drums" | "bass" | "guitar_electric" | "guitar_acoustic" | "piano" | "synth_fx", "value": 0.0 to 1.5 },
    { "type": "stem_eq", "stemType": "lead_vocals" | "drums" | "bass" | "guitar_electric" | "piano", "band": "low" | "mid" | "high", "gain": -12 to 12 },
    { "type": "stem_comp", "stemType": "lead_vocals" | "drums" | "bass", "value": 0.0 to 1.0 },
    { "type": "stem_drive", "stemType": "lead_vocals" | "drums" | "bass" | "guitar_electric", "value": 0.0 to 1.0 },
    { "type": "stem_pan", "stemType": "backing_vocals" | "guitar_electric" | "guitar_acoustic" | "piano" | "synth_fx", "value": -1.0 to 1.0 },
    { "type": "stem_reverb", "stemType": "lead_vocals" | "backing_vocals" | "guitar_electric" | "guitar_acoustic" | "piano" | "synth_fx", "value": 0.0 to 1.0 },
    { "type": "stem_delay", "stemType": "lead_vocals" | "backing_vocals" | "guitar_electric" | "piano", "value": 0.0 to 1.0 },
    { "type": "bpm", "value": 60 to 200 },
    { "type": "add_chord", "chord": "C" | "G" | "Am" | "F" | "Dm" | "Em" | "Bb" | "E7", "bar": 1 to 32 },
    { "type": "amp_model", "model": "dumble_steel_string" | "fender_blues_deville" | "fender_super_reverb" | "marshall_jcm2000" | "mesa_boogie_rectifier" | "vox_ac30_top_boost" | "ampeg_svt_bass" },
    { "type": "mastering_preset", "preset": "streaming" | "warm_tape" | "club_edm" | "hiphop_808" | "modern_pop" | "hard_rock" | "acoustic_clarity" | "lofi_chill" | "dolby_atmos_spread" },
    { "type": "audio_fx_preset", "preset": "concert_hall" | "cathedral" | "studio_room" | "plate_reverb" | "arena" | "tape_echo" | "ping_pong" | "slapback" | "dub_delay" | "analog_chorus" }
  ]
}`;

                const userContent = historyText
                  ? `Recent conversation:\n${historyText}\n\nLatest user message: "${prompt}"`
                  : `Latest user message: "${prompt}"`;

                const timeoutPromise = new Promise<never>((_, reject) =>
                  setTimeout(() => reject(new Error('AI timeout')), 12000)
                );

                const response = (await Promise.race([
                  ai.models.generateContent({
                    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
                    contents: userContent,
                    config: {
                      systemInstruction,
                      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                      responseMimeType: 'application/json',
                    },
                  }),
                  timeoutPromise,
                ])) as any;

                if (response?.text) {
                  const parsed = JSON.parse(response.text);
                  if (parsed && typeof parsed.message === 'string') {
                    aiResult = {
                      message: parsed.message,
                      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
                    };
                  }
                }
              } catch (err) {
                console.warn('Gemini studio-agent fallback triggered:', (err as Error)?.message || err);
              }
            }

            if (!aiResult || !aiResult.message) {
              aiResult = buildFallbackStudioResponse(prompt, studioState, preferredLang);
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(aiResult));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: error?.message || 'Server error' }));
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, projectRoot, ''));
  return {
    base: './',
    plugins: [react(), tailwindcss(), studioAgentApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(projectRoot, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      allowedHosts: true as const,
    },
  };
});
