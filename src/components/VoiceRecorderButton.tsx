import React, { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Send, Square, Trash2 } from 'lucide-react';

interface VoiceRecorderButtonProps {
  onSendVoice: (audioDataUrl: string, durationSec: number) => Promise<void> | void;
  disabled?: boolean;
  compactLabel?: string;
}

const MAX_RECORDING_SEC = 40;
const MAX_AUDIO_DATA_URL_LEN = 340000;

function pickSupportedAudioMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return undefined;
}

export const VoiceRecorderButton: React.FC<VoiceRecorderButtonProps> = ({
  onSendVoice,
  disabled,
  compactLabel,
}) => {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDuration, setPreviewDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);

  const cleanupMedia = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, []);

  const startRecording = async () => {
    setError(null);
    setPreviewUrl(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported on this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMime();
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 24000,
      });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const finalDur = Math.max(1, elapsedRef.current);
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        cleanupMedia();
        setRecording(false);

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl || dataUrl.length > MAX_AUDIO_DATA_URL_LEN) {
            setError('Voice clip too large. Keep recordings under 35 seconds.');
            return;
          }
          setPreviewUrl(dataUrl);
          setPreviewDuration(finalDur);
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(250);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
        if (elapsedRef.current >= MAX_RECORDING_SEC) {
          recorder.stop();
        }
      }, 1000);
    } catch {
      cleanupMedia();
      setRecording(false);
      setError('Microphone permission denied.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupMedia();
      setRecording(false);
    }
  };

  const handleDiscard = () => {
    setPreviewUrl(null);
    setPreviewDuration(0);
    setError(null);
  };

  const handleConfirmSend = async () => {
    if (!previewUrl || sending) return;
    setSending(true);
    try {
      await onSendVoice(previewUrl, previewDuration);
      setPreviewUrl(null);
      setPreviewDuration(0);
    } catch {
      setError('Failed to send voice note.');
    } finally {
      setSending(false);
    }
  };

  if (previewUrl) {
    return (
      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-sky-500/10 border border-sky-500/30">
        <AudioNotePlayer src={previewUrl} durationSec={previewDuration} compact />
        <button
          type="button"
          onClick={handleDiscard}
          title="Discard voice note"
          className="p-1.5 rounded-md text-red-500 hover:bg-red-500/10"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleConfirmSend}
          disabled={sending}
          title="Send voice note"
          className="px-2.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
        >
          <Send className="w-3 h-3" />
          <span>{sending ? '...' : 'Send'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {recording ? (
        <button
          type="button"
          onClick={stopRecording}
          className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-mono font-semibold flex items-center gap-1.5 animate-pulse"
          title="Stop recording voice note"
        >
          <Square className="w-3.5 h-3.5 fill-current" />
          <span>{elapsedSec}s / {MAX_RECORDING_SEC}s</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={startRecording}
          title="Record voice note (Cod duub)"
          className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#171B23] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors flex items-center gap-1.5 disabled:opacity-50"
        >
          <Mic className="w-4 h-4 text-sky-500" />
          {compactLabel && <span className="text-xs font-medium">{compactLabel}</span>}
        </button>
      )}
      {error && <span className="text-[11px] text-red-500">{error}</span>}
    </div>
  );
};

interface AudioNotePlayerProps {
  src: string;
  durationSec?: number;
  compact?: boolean;
  isOwn?: boolean;
}

export const AudioNotePlayer: React.FC<AudioNotePlayerProps> = ({
  src,
  durationSec,
  compact,
  isOwn,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [totalDur, setTotalDur] = useState(durationSec || 0);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  return (
    <div className={`flex items-center gap-2 ${compact ? 'min-w-[140px]' : 'min-w-[190px] sm:min-w-[230px]'}`}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setTotalDur(Math.round(d));
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration > 0 && Number.isFinite(el.duration)) {
            setProgress((el.currentTime / el.duration) * 100);
          }
        }}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
      />
      <button
        type="button"
        onClick={togglePlay}
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
          isOwn
            ? 'bg-white/20 dark:bg-slate-900/20 text-current hover:opacity-80'
            : 'bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-500/25'
        }`}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
      >
        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
      </button>
      <div className="flex-1 min-w-0">
        <div className="h-1.5 rounded-full bg-current/20 overflow-hidden">
          <div
            className="h-full bg-sky-500 transition-all duration-150"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      </div>
      <span className="text-[10px] font-mono tabular-nums opacity-80 shrink-0">
        {totalDur > 0 ? `${Math.round(totalDur)}s` : 'Voice'}
      </span>
    </div>
  );
};
