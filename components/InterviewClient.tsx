"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StripeQuestion } from "@/lib/interview-config";

type InterviewStatus = "idle" | "countdown" | "connecting" | "live" | "ending" | "ended" | "error";

type TranscriptItem = {
  id: string;
  role: "candidate" | "interviewer" | "system";
  text: string;
  final: boolean;
  timestamp: string;
};

type TokenResponse = {
  token: string;
  expires_at?: number;
  question: StripeQuestion;
  company: { slug: string; name: string };
  round: string;
  roundInstructions?: string;
  model: string;
};

type RealtimeEvent = {
  type?: string;
  event_id?: string;
  item_id?: string;
  response_id?: string;
  output_index?: number;
  content_index?: number;
  transcript?: string;
  delta?: string;
  text?: string;
  error?: {
    message?: string;
    type?: string;
  };
  response?: unknown;
};

type InterruptDecision = {
  interrupt: boolean;
  follow_up_question: string | null;
  reason: string;
};

const REALTIME_SDP_URL = "https://api.openai.com/v1/realtime/calls";
const INTERRUPT_CHECK_INTERVAL_MS = 15_000;
const ROLLING_TRANSCRIPT_WINDOW_MS = 60_000;
const MAX_INTERRUPTS_PER_QUESTION = 3;
const INTERVIEW_LIMIT_SECONDS = 45 * 60;

export function InterviewShell({ company, round }: { company: string; round: string }) {
  return (
    <Suspense fallback={<InterviewLoading />}>
      <InterviewClient company={company} round={round} />
    </Suspense>
  );
}

function formatTimer(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");

  return `${minutes}:${seconds}`;
}

function formatStartError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
      return "Microphone permission was denied. Allow microphone access in your browser settings, then start the interview again.";
    }

    if (error.name === "NotFoundError") {
      return "No microphone was found. Connect a microphone and start the interview again.";
    }
  }

  if (error instanceof TypeError && error.message.toLowerCase().includes("fetch")) {
    return "Network request failed while starting the interview. Check your connection and API keys, then try again.";
  }

  return error instanceof Error ? error.message : "Failed to start interview.";
}

function InterviewLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-8 text-white">
      <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-sm text-slate-300">
        Loading interview...
      </div>
    </main>
  );
}

function InterviewClient({ company, round }: { company: string; round: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const shouldAutostart = searchParams.get("autostart") === "1";

  const [status, setStatus] = useState<InterviewStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<StripeQuestion | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [gradingMessage, setGradingMessage] = useState<string | null>(null);
  const [interruptCount, setInterruptCount] = useState(0);
  const [lastInterruptReason, setLastInterruptReason] = useState<string | null>(null);
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hintCount, setHintCount] = useState(0);

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const hasAutostartedRef = useRef(false);
  const transcriptRef = useRef<TranscriptItem[]>([]);
  const activeQuestionRef = useRef<StripeQuestion | null>(null);
  const interruptCountRef = useRef(0);
  const candidateSpeakingRef = useRef(false);
  const candidateSpeechStartedAtRef = useRef<number | null>(null);
  const lastCandidateTranscriptAtRef = useRef(0);
  const lastInterruptCheckAtRef = useRef(0);
  const interruptCheckInFlightRef = useRef(false);
  const lastCheckedTranscriptRef = useRef("");
  const hintCountRef = useRef(0);
  const sessionDraftIdRef = useRef(crypto.randomUUID());
  const interviewStartedAtRef = useRef<number | null>(null);
  const wrapPromptSentRef = useRef(false);

  const connectionLabel = useMemo(() => {
    switch (status) {
      case "idle":
        return "Ready";
      case "countdown":
        return "Countdown";
      case "connecting":
        return "Connecting";
      case "live":
        return "Live";
      case "ending":
        return "Ending";
      case "ended":
        return "Ended";
      case "error":
        return "Error";
    }
  }, [status]);

  const setTranscriptItems = useCallback((updater: (items: TranscriptItem[]) => TranscriptItem[]) => {
    setTranscript((current) => {
      const next = updater(current);
      transcriptRef.current = next;
      return next;
    });
  }, []);

  const appendTranscript = useCallback(
    (item: Omit<TranscriptItem, "timestamp"> & { timestamp?: string }) => {
      setTranscriptItems((items) => [
        ...items,
        {
          ...item,
          timestamp: item.timestamp ?? new Date().toISOString()
        }
      ]);
    },
    [setTranscriptItems]
  );

  const upsertTranscript = useCallback(
    (item: Omit<TranscriptItem, "timestamp"> & { timestamp?: string }) => {
      setTranscriptItems((items) => {
        const index = items.findIndex((existing) => existing.id === item.id);
        const nextItem: TranscriptItem = {
          ...item,
          timestamp: item.timestamp ?? new Date().toISOString()
        };

        if (index === -1) {
          return [...items, nextItem];
        }

        const next = [...items];
        next[index] = {
          ...next[index],
          ...nextItem,
          timestamp: next[index].timestamp
        };
        return next;
      });
    },
    [setTranscriptItems]
  );

  const getRollingCandidateTranscript = useCallback(() => {
    const cutoff = Date.now() - ROLLING_TRANSCRIPT_WINDOW_MS;
    return transcriptRef.current
      .filter((item) => item.role === "candidate" && Date.parse(item.timestamp) >= cutoff)
      .map((item) => item.text.trim())
      .filter(Boolean)
      .join("\n\n");
  }, []);

  const injectInterruptFollowUp = useCallback(
    (followUpQuestion: string, reason: string) => {
      const channel = dataChannelRef.current;

      if (!channel || channel.readyState !== "open") {
        return false;
      }

      const interruptId = crypto.randomUUID();

      appendTranscript({
        id: interruptId,
        role: "system",
        text: `Interrupt triggered: ${reason}`,
        final: true
      });

      channel.send(
        JSON.stringify({
          type: "response.create",
          response: {
            output_modalities: ["audio"],
            instructions: `Politely interrupt the candidate now. Ask exactly this follow-up question, then stop and let them answer: "${followUpQuestion}"`
          }
        })
      );

      return true;
    },
    [appendTranscript]
  );

  const maybeCheckInterrupt = useCallback(
    async (force = false) => {
      const question = activeQuestionRef.current;
      const now = Date.now();
      const recentlyHeardCandidate = now - lastCandidateTranscriptAtRef.current < 5_000;
      const currentSpeechSeconds = candidateSpeechStartedAtRef.current
        ? (now - candidateSpeechStartedAtRef.current) / 1000
        : 0;

      if (!question || status !== "live") return;
      if (interruptCountRef.current >= MAX_INTERRUPTS_PER_QUESTION) return;
      if (interruptCheckInFlightRef.current) return;
      if (!force && now - lastInterruptCheckAtRef.current < INTERRUPT_CHECK_INTERVAL_MS) return;
      if (!candidateSpeakingRef.current && !recentlyHeardCandidate && currentSpeechSeconds < 60) return;

      const rollingTranscript = getRollingCandidateTranscript();
      if (!rollingTranscript) return;
      if (!force && rollingTranscript === lastCheckedTranscriptRef.current && currentSpeechSeconds < 60) return;

      interruptCheckInFlightRef.current = true;
      lastInterruptCheckAtRef.current = now;
      lastCheckedTranscriptRef.current = rollingTranscript;

      try {
        const response = await fetch("/api/interrupt", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            rollingTranscript,
            company,
            round,
            question: {
              id: question.id,
              title: question.title,
              prompt: question.prompt,
              rubric: question.rubric
            },
            secondsSpeaking: Math.max(currentSpeechSeconds, recentlyHeardCandidate ? 1 : 0),
            interruptsUsed: interruptCountRef.current
          })
        });

        if (!response.ok) {
          return;
        }

        const decision = (await response.json()) as InterruptDecision;

        if (!decision.interrupt || !decision.follow_up_question) {
          if (decision.reason) setLastInterruptReason(decision.reason);
          return;
        }

        if (injectInterruptFollowUp(decision.follow_up_question, decision.reason)) {
          interruptCountRef.current += 1;
          setInterruptCount(interruptCountRef.current);
          setLastInterruptReason(decision.reason);
        }
      } catch (interruptError) {
        console.warn("Interrupt check failed", interruptError);
      } finally {
        interruptCheckInFlightRef.current = false;
      }
    },
    [company, getRollingCandidateTranscript, injectInterruptFollowUp, round, status]
  );

  const cleanupConnection = useCallback(() => {
    dataChannelRef.current?.close();
    dataChannelRef.current = null;

    peerConnectionRef.current?.getSenders().forEach((sender) => sender.track?.stop());
    peerConnectionRef.current?.close();
    peerConnectionRef.current = null;

    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;

    if (remoteAudioRef.current) {
      remoteAudioRef.current.pause();
      remoteAudioRef.current.srcObject = null;
      remoteAudioRef.current = null;
    }
  }, []);

  const saveTranscriptDraft = useCallback(() => {
    if (transcriptRef.current.length === 0) return;

    const payload = JSON.stringify({
      id: sessionDraftIdRef.current,
      question: activeQuestionRef.current,
      company,
      round,
      transcript: transcriptRef.current,
      hintCount: hintCountRef.current
    });

    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon("/api/transcript-draft", blob);
      return;
    }

    void fetch("/api/transcript-draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true
    });
  }, [company, round]);

  const sendRealtimeInstruction = useCallback((instructions: string) => {
    const channel = dataChannelRef.current;

    if (!channel || channel.readyState !== "open") {
      return false;
    }

    channel.send(
      JSON.stringify({
        type: "response.create",
        response: {
          output_modalities: ["audio"],
          instructions
        }
      })
    );

    return true;
  }, []);

  const handleRealtimeEvent = useCallback(
    (event: RealtimeEvent) => {
      if (!event.type) return;

      if (event.type === "error") {
        setError(event.error?.message ?? "Realtime session error.");
        setStatus("error");
        return;
      }

      if (event.type === "input_audio_buffer.speech_started") {
        candidateSpeakingRef.current = true;
        candidateSpeechStartedAtRef.current = Date.now();
        return;
      }

      if (event.type === "input_audio_buffer.speech_stopped") {
        candidateSpeakingRef.current = false;
        return;
      }

      if (event.type === "conversation.item.input_audio_transcription.completed") {
        const text = event.transcript?.trim();
        if (!text) return;

        candidateSpeakingRef.current = false;
        lastCandidateTranscriptAtRef.current = Date.now();

        upsertTranscript({
          id: event.item_id ?? event.event_id ?? crypto.randomUUID(),
          role: "candidate",
          text,
          final: true
        });

        window.setTimeout(() => {
          void maybeCheckInterrupt(true);
        }, 750);
        return;
      }

      if (
        event.type === "response.audio_transcript.delta" ||
        event.type === "response.output_audio_transcript.delta" ||
        event.type === "response.text.delta" ||
        event.type === "response.output_text.delta"
      ) {
        const delta = event.delta ?? event.text ?? "";
        if (!delta) return;

        const id = event.item_id ?? event.response_id ?? "active-assistant-response";
        const existing = transcriptRef.current.find((item) => item.id === id)?.text ?? "";

        upsertTranscript({
          id,
          role: "interviewer",
          text: existing + delta,
          final: false
        });
        return;
      }

      if (
        event.type === "response.audio_transcript.done" ||
        event.type === "response.output_audio_transcript.done" ||
        event.type === "response.text.done" ||
        event.type === "response.output_text.done"
      ) {
        const id = event.item_id ?? event.response_id ?? "active-assistant-response";
        const existing = transcriptRef.current.find((item) => item.id === id)?.text;
        const text = event.transcript ?? event.text ?? existing;
        if (!text) return;

        upsertTranscript({
          id,
          role: "interviewer",
          text: text.trim(),
          final: true
        });
      }
    },
    [maybeCheckInterrupt, upsertTranscript]
  );

  const createInitialGreeting = useCallback(() => {
    sendRealtimeInstruction(
      "Begin the interview now. Greet the candidate warmly, ask them to briefly introduce themselves, then wait for their answer before presenting the question."
    );
  }, [sendRealtimeInstruction]);

  const requestHint = useCallback(() => {
    if (status !== "live") return;

    const nextHintCount = hintCountRef.current + 1;
    hintCountRef.current = nextHintCount;
    setHintCount(nextHintCount);

    appendTranscript({
      id: crypto.randomUUID(),
      role: "system",
      text: `Hint requested: candidate used hint #${nextHintCount}. Apply a ${nextHintCount}-point total hint penalty to the final score.`,
      final: true
    });

    if (!sendRealtimeInstruction("The candidate requested a hint. Give one concise hint that nudges them toward the next important edge case or design step without solving the problem. Mention that using the hint costs one point on the final score.")) {
      setError("Could not send hint request because the realtime connection is not open.");
    }
  }, [appendTranscript, sendRealtimeInstruction, status]);

  const startInterview = useCallback(async () => {
    if (status === "countdown" || status === "connecting" || status === "live") return;

    setStatus("countdown");
    setError(null);
    setGradingMessage(null);
    setInterruptCount(0);
    setLastInterruptReason(null);
    setCountdownSeconds(5);
    setElapsedSeconds(0);
    setHintCount(0);
    setTranscript([]);
    transcriptRef.current = [];
    activeQuestionRef.current = null;
    interruptCountRef.current = 0;
    hintCountRef.current = 0;
    sessionDraftIdRef.current = crypto.randomUUID();
    interviewStartedAtRef.current = null;
    wrapPromptSentRef.current = false;
    candidateSpeakingRef.current = false;
    candidateSpeechStartedAtRef.current = null;
    lastCandidateTranscriptAtRef.current = 0;
    lastInterruptCheckAtRef.current = 0;
    interruptCheckInFlightRef.current = false;
    lastCheckedTranscriptRef.current = "";

    try {
      for (let seconds = 5; seconds > 0; seconds -= 1) {
        setCountdownSeconds(seconds);
        await new Promise((resolve) => window.setTimeout(resolve, 1000));
      }
      setCountdownSeconds(null);
      setStatus("connecting");

      const tokenResponse = await fetch("/api/realtime-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company, round })
      });
      const tokenData = (await tokenResponse.json()) as TokenResponse | { error?: string; details?: unknown };

      if (!tokenResponse.ok || !("token" in tokenData)) {
        throw new Error(
          "error" in tokenData && tokenData.error
            ? tokenData.error
            : "Failed to create a realtime interview session."
        );
      }

      setActiveQuestion(tokenData.question);
      activeQuestionRef.current = tokenData.question;
      setModel(tokenData.model);

      appendTranscript({
        id: crypto.randomUUID(),
        role: "system",
        text: `Selected ${tokenData.company.name} ${tokenData.round} question: ${tokenData.question.title}`,
        final: true
      });

      const peerConnection = new RTCPeerConnection();
      peerConnectionRef.current = peerConnection;

      const remoteAudio = document.createElement("audio");
      remoteAudio.autoplay = true;
      remoteAudio.setAttribute("playsinline", "true");
      remoteAudioRef.current = remoteAudio;

      peerConnection.ontrack = (event) => {
        remoteAudio.srcObject = event.streams[0];
      };

      peerConnection.onconnectionstatechange = () => {
        if (peerConnection.connectionState === "connected") {
          interviewStartedAtRef.current = Date.now();
          setElapsedSeconds(0);
          setStatus("live");
        }

        if (["failed", "disconnected", "closed"].includes(peerConnection.connectionState)) {
          if (status !== "ending" && status !== "ended") {
            setStatus(peerConnection.connectionState === "closed" ? "ended" : "error");
            if (peerConnection.connectionState !== "closed") {
              setError("The realtime voice connection dropped. End the interview to grade what was captured, or restart the session.");
            }
          }
        }
      };

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      mediaStreamRef.current = mediaStream;
      mediaStream.getTracks().forEach((track) => peerConnection.addTrack(track, mediaStream));

      const dataChannel = peerConnection.createDataChannel("oai-events");
      dataChannelRef.current = dataChannel;

      dataChannel.onopen = () => {
        createInitialGreeting();
      };

      dataChannel.onmessage = (message) => {
        try {
          handleRealtimeEvent(JSON.parse(message.data as string) as RealtimeEvent);
        } catch (parseError) {
          console.warn("Failed to parse realtime event", parseError);
        }
      };

      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);

      if (!offer.sdp) {
        throw new Error("Failed to create a WebRTC offer.");
      }

      const sdpResponse = await fetch(REALTIME_SDP_URL, {
        method: "POST",
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${tokenData.token}`,
          "Content-Type": "application/sdp"
        }
      });

      if (!sdpResponse.ok) {
        const details = await sdpResponse.text();
        throw new Error(`OpenAI WebRTC connection failed: ${details}`);
      }

      await peerConnection.setRemoteDescription({
        type: "answer",
        sdp: await sdpResponse.text()
      });
    } catch (startError) {
      cleanupConnection();
      setStatus("error");
      setCountdownSeconds(null);
      setError(formatStartError(startError));
    }
  }, [appendTranscript, cleanupConnection, company, createInitialGreeting, handleRealtimeEvent, round, status]);

  const endInterview = useCallback(async () => {
    if (status !== "live" && status !== "connecting") return;

    setStatus("ending");
    cleanupConnection();
    saveTranscriptDraft();

    try {
      const response = await fetch("/api/grade", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          question: activeQuestion,
          company,
          round,
          transcript: transcriptRef.current,
          hintCount: hintCountRef.current
        })
      });

      if (response.ok) {
        const data = (await response.json()) as { id?: string };
        if (data.id) {
          router.push(`/report/${data.id}`);
          return;
        }

        setGradingMessage("Transcript submitted, but the grading response did not include a report id.");
      } else {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setGradingMessage(data?.error ?? "Transcript captured, but grading failed.");
      }
    } catch {
      setGradingMessage("Transcript captured locally, but grading failed.");
    } finally {
      setStatus("ended");
    }
  }, [activeQuestion, cleanupConnection, company, round, router, saveTranscriptDraft, status]);

  useEffect(() => {
    if (!shouldAutostart || hasAutostartedRef.current) return;
    hasAutostartedRef.current = true;
    void startInterview();
  }, [shouldAutostart, startInterview]);

  useEffect(() => {
    activeQuestionRef.current = activeQuestion;
  }, [activeQuestion]);

  useEffect(() => {
    if (status !== "live") return;

    const intervalId = window.setInterval(() => {
      void maybeCheckInterrupt(false);
    }, 5_000);

    return () => window.clearInterval(intervalId);
  }, [maybeCheckInterrupt, status]);

  useEffect(() => {
    if (status !== "live") return;

    const intervalId = window.setInterval(() => {
      if (!interviewStartedAtRef.current) return;

      const nextElapsedSeconds = Math.floor((Date.now() - interviewStartedAtRef.current) / 1000);
      setElapsedSeconds(nextElapsedSeconds);

      if (nextElapsedSeconds >= INTERVIEW_LIMIT_SECONDS && !wrapPromptSentRef.current) {
        wrapPromptSentRef.current = true;
        appendTranscript({
          id: crypto.randomUUID(),
          role: "system",
          text: "45-minute timer reached. The interviewer prompted the candidate to wrap up.",
          final: true
        });
        sendRealtimeInstruction("The 45-minute interview timer has been reached. Briefly ask the candidate to wrap up their current thought and move toward final questions.");
      }
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [appendTranscript, sendRealtimeInstruction, status]);

  useEffect(() => {
    window.addEventListener("beforeunload", saveTranscriptDraft);
    return () => window.removeEventListener("beforeunload", saveTranscriptDraft);
  }, [saveTranscriptDraft]);

  useEffect(() => {
    return () => cleanupConnection();
  }, [cleanupConnection]);

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-8 text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-slate-950/30 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-200">
              {company} / {round}
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">Live voice interview</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
              Connect your microphone and speak naturally. The AI interviewer will adapt to the selected company and round, then probe your reasoning out loud.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:items-end">
            <span className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-slate-200">
              Status: {connectionLabel}
            </span>
            <span className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-slate-200">
              Timer: {formatTimer(elapsedSeconds)} / 45:00
            </span>
            {model ? <span className="text-xs text-slate-400">Model: {model}</span> : null}
          </div>
        </header>

        {status === "countdown" && countdownSeconds ? (
          <section className="rounded-3xl border border-cyan-300/30 bg-cyan-300/10 p-8 text-center shadow-2xl shadow-cyan-950/20">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-200">Take a breath</p>
            <p className="mt-3 text-7xl font-black tabular-nums text-white">{countdownSeconds}</p>
            <p className="mt-3 text-sm text-slate-300">The interview will connect after the countdown.</p>
          </section>
        ) : null}

        {error ? (
          <section className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-100">
            {error}
          </section>
        ) : null}

        <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <aside className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
            <h2 className="text-lg font-semibold">Interview controls</h2>
            <div className="mt-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={startInterview}
                disabled={status === "countdown" || status === "connecting" || status === "live" || status === "ending"}
                className="rounded-full bg-cyan-300 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:bg-slate-600 disabled:text-slate-300"
              >
                {status === "countdown" ? "Starting..." : status === "connecting" ? "Connecting..." : "Start voice interview"}
              </button>
              <button
                type="button"
                onClick={requestHint}
                disabled={status !== "live"}
                className="rounded-full border border-amber-300/40 bg-amber-300/10 px-5 py-3 text-sm font-bold text-amber-100 transition hover:bg-amber-300/20 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-transparent disabled:text-slate-500"
              >
                Request hint (-1 point)
              </button>
              <button
                type="button"
                onClick={endInterview}
                disabled={status !== "live" && status !== "connecting" && status !== "countdown"}
                className="rounded-full border border-white/15 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:text-slate-500"
              >
                End Interview
              </button>
              <Link href="/" className="text-center text-sm text-slate-400 underline-offset-4 hover:text-white hover:underline">
                Back to landing
              </Link>
            </div>

            {activeQuestion ? (
              <details className="mt-8 rounded-2xl border border-cyan-300/20 bg-cyan-300/10 p-4" open>
                <summary className="cursor-pointer list-none">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">Active question</p>
                  <h3 className="mt-2 font-semibold text-white">{activeQuestion.title}</h3>
                  <p className="mt-2 text-xs text-slate-400">Click to collapse or expand the full prompt.</p>
                </summary>
                <p className="mt-4 text-sm leading-6 text-slate-300">{activeQuestion.prompt}</p>
              </details>
            ) : (
              <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm leading-6 text-slate-300">
                No question selected yet. Start the interview to fetch a random Stripe-style prompt.
              </div>
            )}

            <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm leading-6 text-slate-300">
              <div className="flex items-center justify-between gap-3">
                <span>Interrupts used</span>
                <span className="font-semibold text-white">
                  {interruptCount}/{MAX_INTERRUPTS_PER_QUESTION}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span>Hints used</span>
                <span className="font-semibold text-white">{hintCount}</span>
              </div>
              {lastInterruptReason ? (
                <p className="mt-3 text-xs leading-5 text-slate-400">Last decision: {lastInterruptReason}</p>
              ) : (
                <p className="mt-3 text-xs leading-5 text-slate-400">
                  Claude checks candidate answers conservatively while they speak.
                </p>
              )}
            </div>

            {gradingMessage ? (
              <div className="mt-5 rounded-2xl border border-emerald-300/20 bg-emerald-300/10 p-4 text-sm text-emerald-100">
                {gradingMessage}
              </div>
            ) : null}
          </aside>

          <section className="flex min-h-[620px] flex-col rounded-3xl border border-white/10 bg-slate-900/80 p-6">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-semibold">Live transcript</h2>
                <p className="mt-1 text-sm text-slate-400">Transcripts appear after each spoken turn completes.</p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-slate-300">
                {transcript.length} items
              </span>
            </div>

            <div className="mt-5 flex-1 space-y-4 overflow-y-auto pr-2">
              {transcript.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-500">
                  Start the interview and grant microphone permission to begin.
                </div>
              ) : (
                transcript.map((item) => (
                  <article
                    key={item.id}
                    className={`rounded-2xl p-4 ${
                      item.role === "interviewer"
                        ? "bg-cyan-300/10 text-cyan-50"
                        : item.role === "candidate"
                          ? "bg-white/10 text-white"
                          : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-3 text-xs uppercase tracking-[0.14em] text-slate-400">
                      <span>{item.role}</span>
                      <span>{item.final ? "final" : "live"}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-6">{item.text}</p>
                  </article>
                ))
              )}
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}
