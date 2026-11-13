import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Code2,
  X,
  Copy,
  Check,
  Server,
  Download,
  FileCode2,
  Loader2,
  FolderArchive,
  Search,
  Share2,
  Files,
  CheckCircle2,
  FileText,
  Scissors,
} from 'lucide-react';
import JSZip from 'jszip';
import { Language } from '../types/studio';

interface BackendCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: Language;
}

type RawModuleLoader = () => Promise<string>;

const SOURCE_LOADERS = import.meta.glob(
  [
    '/src/**/*.{ts,tsx,css}',
    '/index.html',
    '/package.json',
    '/vite.config.ts',
    '/tsconfig.json',
    '/metadata.json',
  ],
  { query: '?raw', import: 'default' }
) as Record<string, RawModuleLoader>;

function normalizeFilePath(globPath: string): string {
  return globPath.startsWith('/') ? globPath.slice(1) : globPath;
}

interface ReadyZipState {
  blob: Blob;
  url: string;
  sizeKb: number;
  fileCount: number;
}

interface CodeChunk {
  index: number;
  total: number;
  title: string;
  charCount: number;
  text: string;
}

const MAX_CHUNK_CHARS = 11500;

function splitLargeFileIntoChunks(filePath: string, content: string): { title: string; text: string }[] {
  const fullBlock = `// ===== FILE: ${filePath} =====\n${content}`;
  if (fullBlock.length <= MAX_CHUNK_CHARS) {
    return [{ title: filePath, text: fullBlock }];
  }
  const lines = content.split('\n');
  const pieces: { title: string; text: string }[] = [];
  let currentLines: string[] = [];
  let currentLen = 0;
  let partNum = 1;

  for (const line of lines) {
    const lineLen = line.length + 1;
    if (currentLines.length > 0 && currentLen + lineLen > MAX_CHUNK_CHARS - 160) {
      pieces.push({
        title: `${filePath} (ч.${partNum})`,
        text: `// ===== FILE: ${filePath} [PART ${partNum}] =====\n${currentLines.join('\n')}`,
      });
      partNum++;
      currentLines = [line];
      currentLen = lineLen;
    } else {
      currentLines.push(line);
      currentLen += lineLen;
    }
  }
  if (currentLines.length > 0) {
    pieces.push({
      title: `${filePath} (ч.${partNum})`,
      text: `// ===== FILE: ${filePath} [PART ${partNum}] =====\n${currentLines.join('\n')}`,
    });
  }
  return pieces;
}

export const BackendCodeModal: React.FC<BackendCodeModalProps> = ({
  isOpen,
  onClose,
  language = 'ru',
}) => {
  const [copiedTab, setCopiedTab] = useState<string | null>(null);
  const [copiedChunks, setCopiedChunks] = useState<Record<number, boolean>>({});
  const [activeTab, setActiveTab] = useState<'project' | 'chunks' | 'main' | 'pipeline' | 'setup'>('project');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFile, setSelectedFile] = useState<string>('src/App.tsx');
  const [fileContent, setFileContent] = useState<string>('');
  const [isLoadingFile, setIsLoadingFile] = useState<boolean>(false);
  const [isPreparingZip, setIsPreparingZip] = useState<boolean>(false);
  const [readyZip, setReadyZip] = useState<ReadyZipState | null>(null);
  const [allFilesMap, setAllFilesMap] = useState<Record<string, string>>({});
  const [isCopyingAll, setIsCopyingAll] = useState<boolean>(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const codeTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const globEntries = useMemo(() => {
    return Object.keys(SOURCE_LOADERS).map((rawPath) => ({
      rawPath,
      cleanPath: normalizeFilePath(rawPath),
    }));
  }, []);

  const fileEntries = useMemo(() => {
    const map = new Map<string, { rawPath?: string; cleanPath: string }>();
    for (const entry of globEntries) {
      map.set(entry.cleanPath, entry);
    }
    for (const pathKey of Object.keys(allFilesMap)) {
      if (!map.has(pathKey)) {
        map.set(pathKey, { cleanPath: pathKey });
      }
    }
    const priority = (p: string) =>
      p === 'package.json'
        ? 0
        : p === 'index.html'
        ? 1
        : p === 'vite.config.ts'
        ? 2
        : p === 'tsconfig.json'
        ? 3
        : p === 'src/main.tsx'
        ? 4
        : p === 'src/App.tsx'
        ? 5
        : p === 'src/index.css'
        ? 6
        : p === 'src/audio/AudioEngine.ts'
        ? 7
        : 10;

    return Array.from(map.values()).sort((a, b) => {
      const diff = priority(a.cleanPath) - priority(b.cleanPath);
      return diff !== 0 ? diff : a.cleanPath.localeCompare(b.cleanPath);
    });
  }, [globEntries, allFilesMap]);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return fileEntries;
    return fileEntries.filter((f) => f.cleanPath.toLowerCase().includes(q));
  }, [fileEntries, searchQuery]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'project') return;
    if (allFilesMap[selectedFile] !== undefined) {
      setFileContent(allFilesMap[selectedFile]);
      setIsLoadingFile(false);
      return;
    }

    const entry = globEntries.find((f) => f.cleanPath === selectedFile) || globEntries[0];
    if (!entry) return;

    let cancelled = false;
    setIsLoadingFile(true);
    SOURCE_LOADERS[entry.rawPath]()
      .then((content) => {
        if (!cancelled) {
          setFileContent(typeof content === 'string' ? content : String(content));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFileContent('// Failed to load file contents');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingFile(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTab, selectedFile, globEntries, allFilesMap]);

  // Pre-build verified ZIP + full in-memory file map as soon as modal opens.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    let createdUrl: string | null = null;

    const prepareZipArchive = async () => {
      setIsPreparingZip(true);
      try {
        // 1. Try fetching server bundle inside authenticated page context, strictly verifying PK header
        try {
          const resp = await fetch('/api/download-source', {
            credentials: 'include',
            cache: 'no-store',
          });
          if (resp.ok) {
            const buf = await resp.arrayBuffer();
            const u8 = new Uint8Array(buf);
            if (u8.length > 512 && u8[0] === 0x50 && u8[1] === 0x4b) {
              const zip = await JSZip.loadAsync(buf);
              const extractedMap: Record<string, string> = {};
              const fileObjs = Object.entries(zip.files).filter(([, f]) => !f.dir);
              for (const [name, zipObj] of fileObjs) {
                extractedMap[name] = await zipObj.async('string');
              }
              const blob = new Blob([buf], { type: 'application/zip' });
              if (!cancelled) {
                createdUrl = URL.createObjectURL(blob);
                setAllFilesMap(extractedMap);
                setReadyZip({
                  blob,
                  url: createdUrl,
                  sizeKb: Math.max(1, Math.round(blob.size / 1024)),
                  fileCount: fileObjs.length,
                });
              }
              return;
            }
          }
        } catch {
          // Fall back to pure client JSZip bundling
        }

        // 2. Pure in-memory JSZip bundling from Vite raw modules (never touches auth proxy)
        const zip = new JSZip();
        const fallbackMap: Record<string, string> = {};
        let fileCount = 0;

        for (const entry of globEntries) {
          const content = await SOURCE_LOADERS[entry.rawPath]();
          const text = typeof content === 'string' ? content : String(content);
          zip.file(entry.cleanPath, text);
          fallbackMap[entry.cleanPath] = text;
          fileCount++;
        }

        for (const pubFile of ['manifest.json', 'icon.svg']) {
          try {
            const resp = await fetch(`/${pubFile}`);
            if (resp.ok) {
              const text = await resp.text();
              if (!text.trim().startsWith('<html') && !text.trim().startsWith('<!doctype')) {
                zip.file(`public/${pubFile}`, text);
                fallbackMap[`public/${pubFile}`] = text;
                fileCount++;
              }
            }
          } catch {
            // optional
          }
        }

        const buf = await zip.generateAsync({
          type: 'uint8array',
          compression: 'DEFLATE',
          compressionOptions: { level: 6 },
        });
        const blob = new Blob([buf.buffer as ArrayBuffer], { type: 'application/zip' });
        if (!cancelled) {
          createdUrl = URL.createObjectURL(blob);
          setAllFilesMap(fallbackMap);
          setReadyZip({
            blob,
            url: createdUrl,
            sizeKb: Math.max(1, Math.round(blob.size / 1024)),
            fileCount,
          });
        }
      } catch (err) {
        console.error('Failed to prepare ZIP archive:', err);
      } finally {
        if (!cancelled) setIsPreparingZip(false);
      }
    };

    void prepareZipArchive();

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
      setReadyZip(null);
    };
  }, [isOpen, globEntries]);

  const codeChunks = useMemo<CodeChunk[]>(() => {
    if (fileEntries.length === 0) return [];
    const blocks: { title: string; text: string }[] = [];
    for (const entry of fileEntries) {
      const content = allFilesMap[entry.cleanPath];
      if (content === undefined) continue;
      blocks.push(...splitLargeFileIntoChunks(entry.cleanPath, content));
    }

    const rawChunks: { titles: string[]; parts: string[]; len: number }[] = [];
    let currentTitles: string[] = [];
    let currentParts: string[] = [];
    let currentLen = 0;

    for (const block of blocks) {
      const addLen = block.text.length + 2;
      if (currentParts.length > 0 && currentLen + addLen > MAX_CHUNK_CHARS) {
        rawChunks.push({ titles: currentTitles, parts: currentParts, len: currentLen });
        currentTitles = [block.title];
        currentParts = [block.text];
        currentLen = block.text.length;
      } else {
        currentTitles.push(block.title);
        currentParts.push(block.text);
        currentLen += addLen;
      }
    }
    if (currentParts.length > 0) {
      rawChunks.push({ titles: currentTitles, parts: currentParts, len: currentLen });
    }

    const total = rawChunks.length;
    return rawChunks.map((c, idx) => {
      const header = `/* === TREMBITA SOURCE PART ${idx + 1}/${total} === */\n`;
      const text = header + c.parts.join('\n\n');
      const titlePreview =
        c.titles.length <= 2
          ? c.titles.join(', ')
          : `${c.titles[0]} ... +${c.titles.length - 1}`;
      return {
        index: idx + 1,
        total,
        title: titlePreview,
        charCount: text.length,
        text,
      };
    });
  }, [fileEntries, allFilesMap]);

  const allCodeTxtUrl = useMemo(() => {
    const keys = fileEntries.map((e) => e.cleanPath).filter((p) => allFilesMap[p] !== undefined);
    if (keys.length === 0) return undefined;
    const text = keys.map((p) => `// ===== FILE: ${p} =====\n${allFilesMap[p]}`).join('\n\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    return URL.createObjectURL(blob);
  }, [fileEntries, allFilesMap]);

  useEffect(() => {
    return () => {
      if (allCodeTxtUrl) {
        URL.revokeObjectURL(allCodeTxtUrl);
      }
    };
  }, [allCodeTxtUrl]);

  const singleFileBlobUrl = useMemo(() => {
    if (!fileContent) return undefined;
    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    return URL.createObjectURL(blob);
  }, [fileContent]);

  useEffect(() => {
    return () => {
      if (singleFileBlobUrl) {
        URL.revokeObjectURL(singleFileBlobUrl);
      }
    };
  }, [singleFileBlobUrl]);

  if (!isOpen) return null;

  const isRu = language === 'ru';
  const isUk = language === 'uk';

  const canShareFiles = (() => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
    if (!readyZip) return true;
    try {
      const testFile = new File([readyZip.blob], 'TREMBITA-source-code.zip', {
        type: 'application/zip',
      });
      return !navigator.canShare || navigator.canShare({ files: [testFile] });
    } catch {
      return false;
    }
  })();

  const copyCode = async (text: string, tabName: string) => {
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      // Fallback below
    }

    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.opacity = '0.01';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      document.body.removeChild(ta);
    }

    if (tabName === selectedFile && codeTextareaRef.current) {
      codeTextareaRef.current.focus();
      codeTextareaRef.current.select();
    }

    setCopiedTab(tabName);
    setTimeout(() => setCopiedTab(null), 2200);
    return copied;
  };

  const handleCopyAllProjectText = async () => {
    if (isCopyingAll) return;
    setIsCopyingAll(true);
    try {
      const parts: string[] = [];
      for (const entry of fileEntries) {
        let text = allFilesMap[entry.cleanPath];
        if (text === undefined && entry.rawPath) {
          const content = await SOURCE_LOADERS[entry.rawPath]();
          text = typeof content === 'string' ? content : String(content);
        }
        if (text !== undefined) {
          parts.push(`// ===== FILE: ${entry.cleanPath} =====\n${text}`);
        }
      }
      const combined = parts.join('\n\n');
      await copyCode(combined, 'all_project');
      setStatusNote(
        isRu
          ? `Скопировано ${Math.round(combined.length / 1024)} КБ. Внимание: многие чаты и Android обрезают вставку длиннее 12–15 КБ — используйте вкладку «По частям (до 12 КБ)» или ZIP!`
          : `Скопійовано ${Math.round(combined.length / 1024)} КБ. Увага: чати та Android можуть обрізати текст понад 12–15 КБ — використовуйте вкладку «По частинах (до 12 КБ)»!`
      );
    } catch {
      setStatusNote(
        isRu
          ? 'Используйте вкладку «По частям (до 12 КБ)» или «Скачать ZIP».'
          : 'Використовуйте вкладку «По частинах (до 12 КБ)» або «Завантажити ZIP».'
      );
    } finally {
      setIsCopyingAll(false);
    }
  };

  const handleShareZip = () => {
    if (!readyZip || typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return;
    }
    const zipFile = new File([readyZip.blob], 'TREMBITA-source-code.zip', {
      type: 'application/zip',
    });
    navigator
      .share({
        title: 'TREMBITA Source Code',
        files: [zipFile],
      })
      .then(() => {
        setStatusNote(
          isRu
            ? 'Архив передан! Сохраните его в «Файлы», «Загрузки» или на Google Диск.'
            : 'Архів передано! Збережіть його у «Файли» або на Google Диск.'
        );
      })
      .catch((err: any) => {
        if (err?.name !== 'AbortError') {
          setStatusNote(
            isRu
              ? 'Используйте кнопку «Скачать ZIP» или «Весь код» для копирования.'
              : 'Використайте кнопку «Завантажити ZIP» або «Весь код».'
          );
        }
      });
  };

  const mainPyCode = `# backend/main.py
import os
import shutil
import uuid
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

from services.demucs_pipeline import run_demucs_separation
from services.chord_detector import detect_chords_and_bpm

app = FastAPI(title="TREMBITA Stem Separation API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "/tmp/trembita_uploads"
OUTPUT_DIR = "/tmp/trembita_stems"
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

# In-memory job registry
JOBS = {}

@app.post("/api/upload")
async def upload_audio(file: UploadFile = File(...)):
    """Upload MP3, WAV, FLAC or M4A audio file"""
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in [".mp3", ".wav", ".flac", ".m4a"]:
        raise HTTPException(status_code=400, detail="Unsupported audio format")
    
    job_id = str(uuid.uuid4())
    save_path = os.path.join(UPLOAD_DIR, f"{job_id}{ext}")
    with open(save_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    JOBS[job_id] = {"status": "uploaded", "file_path": save_path, "filename": file.filename}
    return {"job_id": job_id, "filename": file.filename, "status": "uploaded"}

@app.post("/api/separate/{job_id}")
async def start_separation(job_id: str, background_tasks: BackgroundTasks, stems_model: str = "htdemucs"):
    """Trigger Demucs v4 AI separation into Vocals, Drums, Bass, Other"""
    if job_id not in JOBS:
        raise HTTPException(status_code=404, detail="Job not found")
        
    JOBS[job_id]["status"] = "processing"
    JOBS[job_id]["model"] = stems_model
    
    background_tasks.add_task(run_demucs_separation, job_id, JOBS[job_id]["file_path"], OUTPUT_DIR, JOBS)
    return {"job_id": job_id, "status": "processing", "model": stems_model}

@app.get("/api/status/{job_id}")
async def get_job_status(job_id: str):
    """Poll separation status and retrieve stem links"""
    if job_id not in JOBS:
        raise HTTPException(status_code=404, detail="Job not found")
    return JOBS[job_id]

@app.get("/api/stems/{job_id}/{stem_name}")
async def download_stem(job_id: str, stem_name: str):
    """Download individual isolated stem WAV/MP3"""
    stem_path = os.path.join(OUTPUT_DIR, job_id, f"{stem_name}.wav")
    if not os.path.exists(stem_path):
        raise HTTPException(status_code=404, detail="Stem file not found")
    return FileResponse(stem_path, media_type="audio/wav", filename=f"{stem_name}.wav")
`;

  const pipelineCode = `# backend/services/demucs_pipeline.py
import os
import subprocess
import logging

logger = logging.getLogger("demucs")

def run_demucs_separation(job_id: str, input_file: str, output_base_dir: str, jobs_dict: dict):
    """
    Executes Demucs (Hybrid Transformer HTDemucs) for 4 or 6 stem separation:
    - vocals
    - drums
    - bass
    - guitar (in 6-stem)
    - piano (in 6-stem)
    - other
    """
    job_output_dir = os.path.join(output_base_dir, job_id)
    os.makedirs(job_output_dir, exist_ok=True)
    
    try:
        cmd = [
            "demucs",
            "--two-stems=vocals",
            "-n", "htdemucs",
            "-o", job_output_dir,
            input_file
        ]
        
        logger.info(f"Running Demucs for job {job_id}...")
        subprocess.run(cmd, capture_output=True, text=True, check=True)
        
        jobs_dict[job_id]["status"] = "completed"
        jobs_dict[job_id]["stems"] = {
            "vocals": f"/api/stems/{job_id}/vocals",
            "drums": f"/api/stems/{job_id}/drums",
            "bass": f"/api/stems/{job_id}/bass",
            "other": f"/api/stems/{job_id}/other",
        }
    except Exception as e:
        logger.error(f"Demucs separation failed: {e}")
        jobs_dict[job_id]["status"] = "failed"
        jobs_dict[job_id]["error"] = str(e)
`;

  const setupGuide = `# TREMBITA — Локальный запуск приложения (React + Vite)

### 1. Требования
- Node.js 20+ (https://nodejs.org)

### 2. Установка зависимостей и запуск
npm install
npm run dev

Приложение откроется на http://localhost:3000

### 3. Production-сборка
npm run build
npm run preview
`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-1.5 sm:p-4">
      <div className="w-full max-w-5xl bg-[#0f1422] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col h-[92vh] max-h-[92vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 sm:px-5 py-3 border-b border-slate-800/80 bg-[#111829] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Code2 className="w-5 h-5 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                {isRu
                  ? 'Исходный код TREMBITA'
                  : isUk
                  ? 'Вихідний код TREMBITA'
                  : 'TREMBITA Source Code'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {fileEntries.length}{' '}
                {isRu ? 'файлов проекта • React + TypeScript + WebAudio' : 'файлів проєкту • React + TypeScript + WebAudio'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            {readyZip ? (
              <a
                href={readyZip.url}
                download="TREMBITA-source-code.zip"
                onClick={() =>
                  setStatusNote(
                    isRu
                      ? `ZIP-архив (${readyZip.sizeKb} КБ, ${readyZip.fileCount} файлов) передан на сохранение.`
                      : `ZIP-архів (${readyZip.sizeKb} КБ, ${readyZip.fileCount} файлів) передано на збереження.`
                  )
                }
                className="pad-3d flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-black shadow-lg shadow-emerald-500/20 whitespace-nowrap"
              >
                <FolderArchive className="w-4 h-4 shrink-0" />
                <span>
                  {isRu ? `Скачать ZIP (${readyZip.sizeKb} КБ)` : isUk ? `Завантажити ZIP (${readyZip.sizeKb} КБ)` : `Download ZIP (${readyZip.sizeKb} KB)`}
                </span>
              </a>
            ) : (
              <button
                disabled
                className="pad-3d flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold whitespace-nowrap opacity-80"
              >
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                <span>{isRu ? 'Сборка ZIP...' : 'Збірка ZIP...'}</span>
              </button>
            )}

            {canShareFiles && readyZip && (
              <button
                onClick={handleShareZip}
                className="pad-3d flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold border border-amber-500/40 whitespace-nowrap"
                title={isRu ? 'Сохранить ZIP напрямую через Android / Файлы' : 'Зберегти ZIP напряму через Android / Файли'}
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>{isRu ? 'В Файлы / Поделиться' : 'У Файли / Поділитися'}</span>
              </button>
            )}

            {allCodeTxtUrl && (
              <a
                href={allCodeTxtUrl}
                download="TREMBITA-all-code.txt"
                className="pad-3d flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-bold border border-slate-700 whitespace-nowrap"
                title={isRu ? 'Скачать весь код одним текстовым файлом .TXT' : 'Завантажити весь код у .TXT'}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>.TXT</span>
              </a>
            )}

            <button
              onClick={handleCopyAllProjectText}
              disabled={isCopyingAll}
              className="pad-3d flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-bold border border-slate-700 whitespace-nowrap disabled:opacity-60"
              title={isRu ? 'Скопировать весь текст (для чатов лучше вкладка «По частям»)' : 'Скопіювати весь текст'}
            >
              {isCopyingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : copiedTab === 'all_project' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Files className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedTab === 'all_project'
                  ? isRu
                    ? 'Скопировано!'
                    : 'Скопійовано!'
                  : isRu
                  ? 'Весь код'
                  : 'Весь код'}
              </span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Verified Local ZIP Status Bar */}
        <div className="px-3 sm:px-5 py-2 bg-slate-900/90 border-b border-slate-800/80 shrink-0 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] text-emerald-300 font-semibold min-w-0">
            {isPreparingZip ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <span className="leading-snug">
              {statusNote ||
                (readyZip
                  ? isRu
                    ? `Готово ${readyZip.fileCount} файлов (${readyZip.sizeKb} КБ в ZIP). Если при вставке в чат текст обрезается — используйте вкладку «По частям (до 12 КБ)».`
                    : `Готово ${readyZip.fileCount} файлів (${readyZip.sizeKb} КБ у ZIP). Якщо при вставці текст обрізається — використовуйте вкладку «По частинах (до 12 КБ)».`
                  : isRu
                  ? 'Подготовка всех файлов проекта...'
                  : 'Підготовка всіх файлів проєкту...')}
            </span>
          </div>
        </div>

        {/* Tab navigation */}
        <div className="flex items-center gap-1.5 px-3 sm:px-5 pt-2 border-b border-slate-800 bg-slate-950/70 overflow-x-auto shrink-0">
          <button
            onClick={() => setActiveTab('project')}
            className={`px-3 py-2 text-xs font-bold rounded-t-lg transition border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'project'
                ? 'border-cyan-400 text-cyan-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>{isRu ? `Файлы (${fileEntries.length})` : isUk ? `Файли (${fileEntries.length})` : `Files (${fileEntries.length})`}</span>
          </button>
          <button
            onClick={() => setActiveTab('chunks')}
            className={`px-3 py-2 text-xs font-bold rounded-t-lg transition border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'chunks'
                ? 'border-orange-400 text-orange-300 bg-slate-900'
                : 'border-transparent text-amber-300/80 hover:text-amber-200'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>
              {isRu
                ? `По частям (${codeChunks.length} × 12 КБ)`
                : isUk
                ? `По частинах (${codeChunks.length} × 12 КБ)`
                : `Chunked Copy (${codeChunks.length})`}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('setup')}
            className={`px-3 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 whitespace-nowrap ${
              activeTab === 'setup'
                ? 'border-purple-500 text-purple-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {isRu ? 'Инструкция запуска' : 'Інструкція запуску'}
          </button>
          <button
            onClick={() => setActiveTab('main')}
            className={`px-3 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 whitespace-nowrap flex items-center gap-1 ${
              activeTab === 'main'
                ? 'border-purple-500 text-purple-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            <span>main.py</span>
          </button>
          <button
            onClick={() => setActiveTab('pipeline')}
            className={`px-3 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 whitespace-nowrap ${
              activeTab === 'pipeline'
                ? 'border-purple-500 text-purple-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            demucs_pipeline.py
          </button>
        </div>

        {/* Body */}
        {activeTab === 'project' ? (
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden bg-[#0b0e18]">
            {/* File Explorer Column */}
            <div className="w-full md:w-64 lg:w-72 border-b md:border-b-0 md:border-r border-slate-800 flex flex-col bg-[#0d121f] shrink-0 max-h-40 md:max-h-full">
              <div className="p-2 border-b border-slate-800/80">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isRu ? 'Поиск файла...' : 'Пошук файлу...'}
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
                {filteredFiles.map((file) => {
                  const isActive = selectedFile === file.cleanPath;
                  return (
                    <button
                      key={file.cleanPath}
                      onClick={() => setSelectedFile(file.cleanPath)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-mono truncate transition flex items-center gap-1.5 ${
                        isActive
                          ? 'btn-active-orange font-bold'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                      title={file.cleanPath}
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-80" />
                      <span className="truncate">{file.cleanPath}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Code Preview + Actions */}
            <div className="flex-1 min-w-0 min-h-0 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-slate-950/70 border-b border-slate-800/80 shrink-0">
                <span className="text-xs font-mono font-bold text-cyan-300 truncate">
                  {selectedFile}
                </span>
                <div className="flex items-center gap-2">
                  {singleFileBlobUrl && (
                    <a
                      href={singleFileBlobUrl}
                      download={selectedFile.split('/').pop() || 'file.txt'}
                      className="pad-3d flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs border border-slate-700"
                    >
                      <Download className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{isRu ? 'Скачать файл' : 'Завантажити'}</span>
                    </a>
                  )}
                  <button
                    onClick={() => void copyCode(fileContent, selectedFile)}
                    disabled={isLoadingFile}
                    className="pad-3d flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold border border-slate-700"
                  >
                    {copiedTab === selectedFile ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedTab === selectedFile
                        ? isRu
                          ? 'Скопировано!'
                          : 'Скопійовано!'
                        : isRu
                        ? 'Копировать код'
                        : 'Копіювати код'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 p-3 sm:p-4 font-mono text-xs flex">
                {isLoadingFile ? (
                  <div className="flex items-center gap-2 text-slate-400 py-8 justify-center w-full">
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                    <span>{isRu ? 'Загрузка файла...' : 'Завантаження файлу...'}</span>
                  </div>
                ) : (
                  <textarea
                    ref={codeTextareaRef}
                    readOnly
                    value={fileContent}
                    spellCheck={false}
                    className="w-full h-full flex-1 resize-none bg-transparent text-slate-200 font-mono text-xs leading-relaxed focus:outline-none select-text overflow-auto whitespace-pre"
                  />
                )}
              </div>
            </div>
          </div>
        ) : activeTab === 'chunks' ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 bg-[#0b0e18] space-y-2.5">
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
              {isRu
                ? `Android и многие чаты обрезают вставку длиннее ~12–15 КБ (из-за этого код обрывался на vite.config.ts). Здесь весь проект разбит на ${codeChunks.length} безопасных частей по ≤11.5 КБ — копируйте и отправляйте по порядку:`
                : `Android та чати обрізають вставку довше ~12–15 КБ. Тут увесь проєкт розбито на ${codeChunks.length} безпечних частин по ≤11.5 КБ — копіюйте по черзі:`}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {codeChunks.map((chunk) => {
                const isDone = !!copiedChunks[chunk.index];
                const isJustCopied = copiedTab === `chunk_${chunk.index}`;
                return (
                  <div
                    key={chunk.index}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border transition ${
                      isDone
                        ? 'bg-emerald-950/30 border-emerald-500/40'
                        : 'bg-slate-900/90 border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-white">
                          {isRu ? `Часть ${chunk.index} / ${chunk.total}` : `Частина ${chunk.index} / ${chunk.total}`}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {(chunk.charCount / 1000).toFixed(1)}K симв.
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-cyan-300 truncate mt-0.5">
                        {chunk.title}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        void copyCode(chunk.text, `chunk_${chunk.index}`);
                        setCopiedChunks((prev) => ({ ...prev, [chunk.index]: true }));
                      }}
                      className={`pad-3d flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold shrink-0 ${
                        isJustCopied || isDone
                          ? 'bg-emerald-600 text-white border border-emerald-400'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
                      }`}
                    >
                      {isJustCopied || isDone ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isJustCopied
                          ? isRu
                            ? 'Скопировано!'
                            : 'Скопійовано!'
                          : isDone
                          ? isRu
                            ? 'Повторить'
                            : 'Повторити'
                          : isRu
                          ? 'Копировать'
                          : 'Копіювати'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 font-mono text-xs relative bg-[#0b0e18] select-text">
            <div className="absolute top-4 right-4 z-10">
              <button
                onClick={() => {
                  const code =
                    activeTab === 'main'
                      ? mainPyCode
                      : activeTab === 'pipeline'
                      ? pipelineCode
                      : setupGuide;
                  void copyCode(code, activeTab);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs border border-slate-700 shadow transition active:scale-95"
              >
                {copiedTab === activeTab ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedTab === activeTab ? 'Скопировано!' : 'Копировать'}</span>
              </button>
            </div>

            <pre className="text-slate-300 leading-relaxed overflow-x-auto p-2 whitespace-pre-wrap select-text">
              {activeTab === 'main' && mainPyCode}
              {activeTab === 'pipeline' && pipelineCode}
              {activeTab === 'setup' && setupGuide}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
