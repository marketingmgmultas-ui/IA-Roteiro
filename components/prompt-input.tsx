"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  FileText,
  Image,
  Link2,
  Loader2,
  Mic,
  Paperclip,
  SendHorizonal,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { sendChatMessage } from "@/app/actions/chat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type ChatModeValue = "SCRIPT" | "CAPTION" | "VIDEO_SCRIPT";

type PromptInputProps = {
  sessionId?: string;
  templateId?: string;
  mode: ChatModeValue;
  selectedTemplateName?: string;
  onSessionSaved?: (sessionId: string) => void;
};

type SpeechRecognitionAlternativeLike = {
  transcript: string;
};

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0?: SpeechRecognitionAlternativeLike;
};

type SpeechRecognitionResultListLike = {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type VideoProcessResponse =
  | { ok: true; transcript: string }
  | { ok: false; message: string };

type AudioTranscribeResponse =
  | { ok: true; text: string }
  | { ok: false; message: string };

function getBrowserSpeechRecognition() {
  if (typeof window === "undefined") return null;

  const windowWithSpeech = window as typeof window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };

  return (
    windowWithSpeech.SpeechRecognition ??
    windowWithSpeech.webkitSpeechRecognition ??
    null
  );
}

function getPlaceholder(mode: ChatModeValue, selectedTemplateName?: string) {
  if (mode === "CAPTION") {
    return "Cole o roteiro/transcrição ou descreva o vídeo já feito. Neste modo a IA gera somente a legenda...";
  }

  if (mode === "VIDEO_SCRIPT")
    return "Diga o que quer fazer com o vídeo. O estilo continua sendo o modelo selecionado...";
  return `Peça um roteiro${selectedTemplateName ? ` no modelo ${selectedTemplateName}` : ""}, envie uma ideia, grave áudio, anexe imagem/PDF ou use um vídeo de referência...`;
}

function getModeLabel(mode: ChatModeValue) {
  if (mode === "CAPTION") return "Legenda";
  if (mode === "VIDEO_SCRIPT") return "Roteiro por vídeo";
  return "Roteiro";
}

function buildVideoTranscriptContent(
  sourceVideoUrl: string,
  transcript: string,
) {
  return `Vídeo de referência:
${sourceVideoUrl}

Transcrição do vídeo:
${transcript.trim()}

Use esse vídeo apenas como referência de cena, assunto e contexto. Siga exatamente o modelo selecionado. Se o modelo selecionado for Legenda, gere somente a legenda.`.trim();
}

export function PromptInput({
  sessionId,
  templateId,
  mode,
  selectedTemplateName,
  onSessionSaved,
}: PromptInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const [pending, startTransition] = useTransition();
  const [content, setContent] = useState("");
  const [sourceVideoUrl, setSourceVideoUrl] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribingAudio, setIsTranscribingAudio] = useState(false);
  const [isProcessingVideo, setIsProcessingVideo] = useState(false);
  const [recordingError, setRecordingError] = useState("");
  const [transcriptStatus, setTranscriptStatus] = useState("");
  const [transcriptPreview, setTranscriptPreview] = useState("");
  const [videoStatus, setVideoStatus] = useState("");
  const [showVideoInput, setShowVideoInput] = useState(false);

  const hasSomethingToSend =
    content.trim().length > 0 ||
    files.length > 0 ||
    sourceVideoUrl.trim().length > 0;

  useEffect(() => {
    if (sourceVideoUrl.trim()) {
      setShowVideoInput(true);
    }
  }, [sourceVideoUrl]);

  function appendTranscriptToPrompt(
    transcript: string,
    label = "Transcrição do áudio",
  ) {
    const cleanTranscript = transcript.trim();
    if (!cleanTranscript) return;

    setContent((current) => {
      const cleanCurrent = current.trim();
      if (!cleanCurrent) return cleanTranscript;
      return `${cleanCurrent}\n\n${label}:\n${cleanTranscript}`;
    });
  }

  function startSpeechPreview() {
    const Recognition = getBrowserSpeechRecognition();

    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    setTranscriptPreview("");

    if (!Recognition) return;

    const recognition = new Recognition();
    recognition.lang = "pt-BR";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interimText = "";
      let finalText = finalTranscriptRef.current;

      for (
        let index = event.resultIndex;
        index < event.results.length;
        index += 1
      ) {
        const result = event.results[index];
        const transcript = result?.[0]?.transcript ?? "";

        if (result?.isFinal) {
          finalText += `${transcript} `;
        } else {
          interimText += transcript;
        }
      }

      finalTranscriptRef.current = finalText;
      interimTranscriptRef.current = interimText;
      setTranscriptPreview(`${finalText}${interimText}`.trim());
    };

    recognition.onerror = () => {
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      recognitionRef.current = null;
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
    } catch {
      recognitionRef.current = null;
    }
  }

  async function transcribeAudioFile(audioFile: File) {
    setIsTranscribingAudio(true);
    setTranscriptStatus("Áudio gravado. Transcrevendo pela OpenAI...");

    const formData = new FormData();
    formData.append("audio", audioFile);

    try {
      const response = await fetch("/api/audio/transcribe", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as AudioTranscribeResponse;

      if (result.ok && result.text.trim()) {
        appendTranscriptToPrompt(result.text);
        setTranscriptStatus(
          "Áudio transcrito e adicionado ao texto. O arquivo de áudio não será salvo no chat.",
        );
        return;
      }

      throw new Error(result.ok ? "Transcrição vazia." : result.message);
    } catch {
      const fallbackTranscript =
        `${finalTranscriptRef.current}${interimTranscriptRef.current ? ` ${interimTranscriptRef.current}` : ""}`.trim();

      if (fallbackTranscript) {
        appendTranscriptToPrompt(fallbackTranscript);
        setTranscriptStatus(
          "Usei a pré-transcrição do navegador. O arquivo de áudio não será salvo no chat.",
        );
      } else {
        setTranscriptStatus(
          "Não consegui transcrever o áudio. Confira a OPENAI_API_KEY no .env.",
        );
      }
    } finally {
      setIsTranscribingAudio(false);
    }
  }

  async function startRecording() {
    setRecordingError("");
    setTranscriptStatus("");
    setTranscriptPreview("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const audioFile = new File([blob], `audio-${Date.now()}.webm`, {
          type: blob.type,
        });
        stream.getTracks().forEach((track) => track.stop());
        void transcribeAudioFile(audioFile);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setTranscriptStatus("Gravando áudio...");
      startSpeechPreview();
    } catch {
      setRecordingError(
        "Não foi possível acessar o microfone. Verifique a permissão do navegador.",
      );
    }
  }

  function stopRecording() {
    try {
      recognitionRef.current?.stop();
    } catch {
      recognitionRef.current = null;
    }

    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    setIsRecording(false);
  }

  async function processVideoLink() {
    const cleanUrl = sourceVideoUrl.trim();

    if (!cleanUrl) {
      setVideoStatus("Cole o link do vídeo primeiro.");
      return;
    }

    setIsProcessingVideo(true);
    setVideoStatus("");

    try {
      const response = await fetch("/api/video/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: cleanUrl,
          templateId,
        }),
      });
      const result = (await response.json()) as VideoProcessResponse;

      if (!result.ok) {
        setVideoStatus(result.message);
        return;
      }

      setContent((current) => {
        const cleanCurrent = current.trim();
        const videoTranscript = buildVideoTranscriptContent(
          cleanUrl,
          result.transcript,
        );

        if (!cleanCurrent) return videoTranscript;
        return `${cleanCurrent}\n\n${videoTranscript}`;
      });
      setVideoStatus("");
    } catch {
      setVideoStatus(
        "Não consegui processar esse link. Confira se OPENAI_API_KEY, FFmpeg e yt-dlp estão configurados.",
      );
    } finally {
      setIsProcessingVideo(false);
    }
  }

  function removeFile(index: number) {
    setFiles((current) =>
      current.filter((_, fileIndex) => fileIndex !== index),
    );
  }

  function resetForm() {
    setContent("");
    setSourceVideoUrl("");
    setFiles([]);
    setRecordingError("");
    setTranscriptStatus("");
    setTranscriptPreview("");
    setVideoStatus("");
    setShowVideoInput(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();

        startTransition(async () => {
          const formData = new FormData();
          formData.append("sessionId", sessionId ?? "");
          formData.append("templateId", templateId ?? "");
          formData.append("mode", mode);
          formData.append("sourceVideoUrl", sourceVideoUrl.trim());
          formData.append("content", content.trim());
          files.forEach((file) => formData.append("attachments", file));

          const result = await sendChatMessage(formData);
          if (result.ok) {
            resetForm();
            if (result.sessionId) onSessionSaved?.(result.sessionId);
          }
        });
      }}
      className="mx-auto flex w-full max-w-4xl flex-col gap-3 rounded-2xl border border-neutral-800 bg-black/90 p-3 shadow-2xl backdrop-blur"
    >
      {showVideoInput && (
        <div className="space-y-2 rounded-xl border border-neutral-800 bg-neutral-950/70 p-3">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 shrink-0 text-primary" />
            <Input
              value={sourceVideoUrl}
              onChange={(event) => setSourceVideoUrl(event.target.value)}
              placeholder={
                mode === "CAPTION"
                  ? "Cole o link do vídeo já feito"
                  : "Cole aqui o link do vídeo de referência"
              }
              className="h-9 border-0 bg-transparent p-0 focus-visible:ring-0"
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={processVideoLink}
              disabled={isProcessingVideo || !sourceVideoUrl.trim()}
            >
              {isProcessingVideo ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              {isProcessingVideo ? "Transcrevendo" : "Transcrever vídeo"}
            </Button>
          </div>

          {videoStatus && (
            <p className="text-xs text-muted-foreground">{videoStatus}</p>
          )}
        </div>
      )}

      <Textarea
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder={getPlaceholder(mode, selectedTemplateName)}
        className="min-h-16 resize-none border-0 bg-transparent focus-visible:ring-0"
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
      />

      {(transcriptStatus || transcriptPreview) && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-950/70 px-3 py-2 text-xs text-muted-foreground">
          {transcriptStatus && <p>{transcriptStatus}</p>}
          {isRecording && transcriptPreview && (
            <p className="mt-1 line-clamp-2 text-foreground">
              Pré-transcrição: {transcriptPreview}
            </p>
          )}
        </div>
      )}

      {files.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {files.map((file, index) => {
            const isAudio = file.type.startsWith("audio/");
            const isImage = file.type.startsWith("image/");
            const Icon = isAudio ? Mic : isImage ? Image : FileText;

            return (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-950/80 px-3 py-2 text-xs"
              >
                <Icon className="h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">
                    {file.name}
                  </p>
                  <p className="text-muted-foreground">
                    Imagem/PDF de referência
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-neutral-900 hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {recordingError && (
        <p className="text-xs text-red-300">{recordingError}</p>
      )}

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,audio/*,.pdf,application/pdf"
            className="hidden"
            onChange={(event) => {
              const selectedFiles = Array.from(event.target.files ?? []);
              const audioFiles = selectedFiles.filter((file) =>
                file.type.startsWith("audio/"),
              );
              const otherFiles = selectedFiles.filter(
                (file) => !file.type.startsWith("audio/"),
              );

              if (otherFiles.length > 0) {
                setFiles((current) => [...current, ...otherFiles]);
              }

              audioFiles.forEach((file) => void transcribeAudioFile(file));
            }}
          />

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip className="mr-2 h-4 w-4" /> Imagem/PDF
          </Button>

          <Button
            type="button"
            variant={showVideoInput ? "default" : "secondary"}
            size="sm"
            onClick={() => setShowVideoInput((current) => !current)}
          >
            <Link2 className="mr-2 h-4 w-4" /> Anexar vídeo
          </Button>

          <Button
            type="button"
            variant={isRecording ? "destructive" : "secondary"}
            size="sm"
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isTranscribingAudio}
          >
            {isRecording ? (
              <Square className="mr-2 h-4 w-4" />
            ) : isTranscribingAudio ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Mic className="mr-2 h-4 w-4" />
            )}
            {isRecording
              ? "Parar"
              : isTranscribingAudio
                ? "Transcrevendo"
                : "Áudio"}
          </Button>

          <span className="hidden text-xs text-muted-foreground sm:inline">
            Modo atual: {getModeLabel(mode)}
          </span>
        </div>

        <Button
          type="submit"
          size="icon"
          disabled={
            pending || isRecording || isProcessingVideo || !hasSomethingToSend
          }
          className="shrink-0 rounded-xl"
        >
          <SendHorizonal className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}
