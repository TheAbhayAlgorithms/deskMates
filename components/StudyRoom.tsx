"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LocalAudioTrack,
  LocalTrack,
  LocalVideoTrack,
  Participant,
  Room,
  RoomEvent,
  Track,
  createLocalAudioTrack,
  createLocalVideoTrack,
} from "livekit-client";

type StudyRoomProps = {
  slug: string;
  roomId: string;
  name: string;
  topic: string;
  micDisabled: boolean;
  displayName: string;
  userId: string;
};

function stopTracks(tracks: LocalTrack[]) {
  tracks.forEach((track) => track.stop());
}

export function StudyRoom(props: StudyRoomProps) {
  const router = useRouter();
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const previewTracksRef = useRef<LocalTrack[]>([]);
  const roomRef = useRef<Room | null>(null);
  const localTracksRef = useRef<LocalTrack[]>([]);
  const [stage, setStage] = useState<"prejoin" | "room">("prejoin");
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [cameraDevice, setCameraDevice] = useState("");
  const [micDevice, setMicDevice] = useState("");
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [previewError, setPreviewError] = useState("");
  const [joining, setJoining] = useState(false);
  const [goal, setGoal] = useState("");
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [reconnecting, setReconnecting] = useState(false);
  const [hiddenParticipantIds, setHiddenParticipantIds] = useState<string[]>([]);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [pomodoroMode, setPomodoroMode] = useState<"off" | "25/5" | "50/10">("off");
  const [pomodoroState, setPomodoroState] = useState<{
    phase: "Focus" | "Break";
    seconds: number;
  }>({ phase: "Focus", seconds: 25 * 60 });
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micContextRef = useRef<AudioContext | null>(null);
  const micLevelAnimationRef = useRef<number | null>(null);
  const [micLevel, setMicLevel] = useState(0);

  useEffect(() => {
    navigator.mediaDevices?.enumerateDevices().then((list) => setDevices(list));
    const refreshDevices = () => {
      navigator.mediaDevices?.enumerateDevices().then((list) => setDevices(list));
    };
    navigator.mediaDevices?.addEventListener("devicechange", refreshDevices);
    return () => navigator.mediaDevices?.removeEventListener("devicechange", refreshDevices);
  }, []);

  useEffect(() => {
    function onPageHide() {
      stopTracks(localTracksRef.current);
      roomRef.current?.disconnect();
    }
    function onBeforeUnload() {
      stopTracks(localTracksRef.current);
      roomRef.current?.disconnect();
    }
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      stopTracks(previewTracksRef.current);
      stopTracks(localTracksRef.current);
      micContextRef.current?.close().catch(() => undefined);
      roomRef.current?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (stage !== "room") return;
    const interval = window.setInterval(() => setSessionSeconds((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(interval);
  }, [stage]);

  useEffect(() => {
    if (stage !== "room" || pomodoroMode === "off") return;
    const interval = window.setInterval(() => {
      setPomodoroState((prev) => {
        if (prev.seconds > 1) {
          return { ...prev, seconds: prev.seconds - 1 };
        }
        const nextPhase = prev.phase === "Focus" ? "Break" : "Focus";
        const nextDuration =
          nextPhase === "Focus"
            ? (pomodoroMode === "25/5" ? 25 : 50) * 60
            : (pomodoroMode === "25/5" ? 5 : 10) * 60;
        return { phase: nextPhase, seconds: nextDuration };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [stage, pomodoroMode]);

  useEffect(() => {
    async function acquireWakeLock() {
      if (stage !== "room" || document.visibilityState !== "visible") return;
      try {
        if ("wakeLock" in navigator) {
          wakeLockRef.current = await navigator.wakeLock.request("screen");
        }
      } catch {
        wakeLockRef.current = null;
      }
    }
    acquireWakeLock();
    function onVisibilityChange() {
      if (document.visibilityState === "visible") void acquireWakeLock();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [stage]);

  async function startCamera() {
    setPreviewError("");
    try {
      const track = await createLocalVideoTrack({
        deviceId: cameraDevice || undefined,
        resolution: { width: 640, height: 360, frameRate: 20 },
      });
      previewTracksRef.current
        .filter((item) => item instanceof LocalVideoTrack)
        .forEach((item) => item.stop());
      previewTracksRef.current = previewTracksRef.current.filter(
        (item) => !(item instanceof LocalVideoTrack),
      );
      previewTracksRef.current.push(track);
      if (previewVideoRef.current) {
        track.attach(previewVideoRef.current);
      }
      setCameraEnabled(true);
    } catch (error) {
      setPreviewError(deviceErrorMessage(error));
      setCameraEnabled(false);
    }
  }

  function stopPreviewCamera() {
    previewTracksRef.current
      .filter((track) => track instanceof LocalVideoTrack)
      .forEach((track) => track.stop());
    previewTracksRef.current = previewTracksRef.current.filter(
      (track) => !(track instanceof LocalVideoTrack),
    );
    setCameraEnabled(false);
  }

  async function togglePreviewMic() {
    setPreviewError("");
    if (micEnabled) {
      previewTracksRef.current
        .filter((track) => track instanceof LocalAudioTrack)
        .forEach((track) => track.stop());
      previewTracksRef.current = previewTracksRef.current.filter(
        (track) => !(track instanceof LocalAudioTrack),
      );
      stopMicMeter();
      setMicEnabled(false);
      return;
    }
    if (props.micDisabled) return;
    try {
      const track = await createLocalAudioTrack({
        deviceId: micDevice || undefined,
      });
      previewTracksRef.current.push(track);
      startMicMeter(track);
      setMicEnabled(true);
    } catch (error) {
      setPreviewError(deviceErrorMessage(error));
      setMicEnabled(false);
    }
  }

  function syncParticipants(room: Room) {
    setParticipants([room.localParticipant, ...room.remoteParticipants.values()]);
  }

  function syncLocalMedia(room: Room) {
    const camera = room.localParticipant.getTrackPublication(Track.Source.Camera);
    const microphone = room.localParticipant.getTrackPublication(Track.Source.Microphone);
    setCameraEnabled(Boolean(camera?.track && !camera.isMuted));
    setMicEnabled(Boolean(microphone?.track && !microphone.isMuted));
  }

  function startMicMeter(track: LocalAudioTrack) {
    stopMicMeter();
    try {
      const context = new AudioContext();
      micContextRef.current = context;
      const source = context.createMediaStreamSource(
        new MediaStream([track.mediaStreamTrack]),
      );
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      micAnalyserRef.current = analyser;

      const samples = new Uint8Array(analyser.frequencyBinCount);
      const update = () => {
        analyser.getByteFrequencyData(samples);
        const average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
        setMicLevel(Math.min(100, Math.round((average / 128) * 100)));
        micLevelAnimationRef.current = window.requestAnimationFrame(update);
      };
      update();
    } catch {
      setMicLevel(0);
    }
  }

  function stopMicMeter() {
    if (micLevelAnimationRef.current !== null) {
      window.cancelAnimationFrame(micLevelAnimationRef.current);
      micLevelAnimationRef.current = null;
    }
    micAnalyserRef.current = null;
    micContextRef.current?.close().catch(() => undefined);
    micContextRef.current = null;
    setMicLevel(0);
  }

  async function joinRoom() {
    if (joining) return;
    setJoining(true);
    setPreviewError("");
    stopMicMeter();

    let room: Room | null = null;
    try {
      const response = await fetch("/api/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: props.slug, studyGoal: goal }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to join.");
      if (!data.livekitUrl) throw new Error("LiveKit URL is not configured.");

      room = new Room({
        adaptiveStream: true,
        dynacast: true,
        disconnectOnPageLeave: true,
        publishDefaults: {
          stopMicTrackOnMute: true,
          simulcast: true,
        },
      });
      const activeRoom = room;
      roomRef.current = activeRoom;
      activeRoom.on(RoomEvent.Reconnecting, () => setReconnecting(true));
      activeRoom.on(RoomEvent.Reconnected, () => {
        setReconnecting(false);
        syncLocalMedia(activeRoom);
        syncParticipants(activeRoom);
      });
      activeRoom.on(RoomEvent.TrackMuted, () => {
        syncLocalMedia(activeRoom);
        syncParticipants(activeRoom);
      });
      activeRoom.on(RoomEvent.TrackUnmuted, () => {
        syncLocalMedia(activeRoom);
        syncParticipants(activeRoom);
      });
      activeRoom.on(RoomEvent.TrackSubscribed, () => syncParticipants(activeRoom));
      activeRoom.on(RoomEvent.TrackUnsubscribed, () => syncParticipants(activeRoom));
      activeRoom.on(RoomEvent.LocalTrackPublished, () => {
        syncLocalMedia(activeRoom);
        syncParticipants(activeRoom);
      });
      activeRoom.on(RoomEvent.LocalTrackUnpublished, () => {
        syncLocalMedia(activeRoom);
        syncParticipants(activeRoom);
      });
      activeRoom.on(RoomEvent.ParticipantMetadataChanged, () => syncParticipants(activeRoom));
      activeRoom.on(RoomEvent.ParticipantConnected, () => syncParticipants(activeRoom));
      activeRoom.on(RoomEvent.ParticipantDisconnected, () => syncParticipants(activeRoom));
      activeRoom.on(RoomEvent.Disconnected, () => {
        stopTracks(localTracksRef.current);
        localTracksRef.current = [];
        roomRef.current = null;
        setStage("prejoin");
      });

      await activeRoom.connect(data.livekitUrl, data.token);
      activeRoom.localParticipant.setMetadata(JSON.stringify({ studyGoal: goal }));

      const localTracks: LocalTrack[] = [];
      if (cameraEnabled) {
        const previewCamera = previewTracksRef.current.find(
          (track): track is LocalVideoTrack => track instanceof LocalVideoTrack,
        );
        const camera =
          previewCamera ??
          (await createLocalVideoTrack({
            deviceId: cameraDevice || undefined,
            resolution: { width: 640, height: 360, frameRate: 20 },
          }));
        await activeRoom.localParticipant.publishTrack(camera);
        camera.mediaStreamTrack.addEventListener("ended", () => {
          setPreviewError("Camera was disconnected.");
          setCameraEnabled(false);
        });
        localTracks.push(camera);
      }
      if (micEnabled && !props.micDisabled) {
        const previewMic = previewTracksRef.current.find(
          (track): track is LocalAudioTrack => track instanceof LocalAudioTrack,
        );
        const mic =
          previewMic ??
          (await createLocalAudioTrack({
            deviceId: micDevice || undefined,
          }));
        await activeRoom.localParticipant.publishTrack(mic);
        mic.mediaStreamTrack.addEventListener("ended", () => {
          setPreviewError("Microphone was disconnected.");
          setMicEnabled(false);
        });
        localTracks.push(mic);
      }
      previewTracksRef.current = previewTracksRef.current.filter(
        (track) => !localTracks.includes(track),
      );
      stopTracks(previewTracksRef.current);
      previewTracksRef.current = [];
      localTracksRef.current = localTracks;
      syncParticipants(activeRoom);
      setStage("room");
    } catch (error) {
      room?.disconnect();
      roomRef.current = null;
      const message =
        error instanceof DOMException
          ? deviceErrorMessage(error)
          : error instanceof Error
            ? error.message
            : "Unable to join the room.";
      setPreviewError(message);
      setStage("prejoin");
    } finally {
      setJoining(false);
    }
  }

  async function toggleCamera() {
    const room = roomRef.current;
    const publication = room?.localParticipant.getTrackPublication(Track.Source.Camera);
    try {
      if (publication?.track && !publication.isMuted) {
        await room?.localParticipant.setCameraEnabled(false);
        publication.track.stop();
        setCameraEnabled(false);
      } else {
        const enabled = await room?.localParticipant.setCameraEnabled(true);
        if (enabled) setCameraEnabled(true);
        setPreviewError("");
      }
    } catch (error) {
      setPreviewError(deviceErrorMessage(error));
    }
  }

  async function toggleMic() {
    if (props.micDisabled) return;
    const room = roomRef.current;
    const publication = room?.localParticipant.getTrackPublication(Track.Source.Microphone);
    try {
      if (publication?.track && !publication.isMuted) {
        await room?.localParticipant.setMicrophoneEnabled(false);
        setMicEnabled(false);
      } else {
        const enabled = await room?.localParticipant.setMicrophoneEnabled(true);
        if (enabled) setMicEnabled(true);
        setPreviewError("");
      }
    } catch (error) {
      setPreviewError(deviceErrorMessage(error));
    }
  }

  function leaveRoom() {
    stopTracks(localTracksRef.current);
    localTracksRef.current = [];
    stopMicMeter();
    wakeLockRef.current?.release().catch(() => undefined);
    wakeLockRef.current = null;
    roomRef.current?.disconnect();
    roomRef.current = null;
    router.push("/");
  }

  if (stage === "prejoin") {
    return (
      <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-4 py-8 sm:px-6">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            ← Back to rooms
          </Link>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-[1.35fr_1fr]">
          <section className="min-w-0">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 dark:border-zinc-800">
              <video
                ref={previewVideoRef}
                autoPlay
                muted
                playsInline
                className={cameraEnabled ? "h-full w-full object-cover" : "hidden"}
              />
              {!cameraEnabled ? (
                <div className="flex h-full items-center justify-center text-sm text-zinc-400">
                  Camera off
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={cameraEnabled ? stopPreviewCamera : startCamera}
                className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Camera {cameraEnabled ? "off" : "on"}
              </button>
              <button
                type="button"
                onClick={togglePreviewMic}
                disabled={props.micDisabled}
                className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Mic {micEnabled ? "off" : "on"}
              </button>
              {micEnabled ? (
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div className="h-full bg-emerald-500 transition-[width]" style={{ width: `${micLevel}%` }} />
                  </div>
                  Mic level
                </div>
              ) : null}
            </div>
          </section>

          <section className="min-w-0 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
            <p className="text-sm font-medium text-indigo-600">{props.topic}</p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">{props.name}</h1>
            {props.micDisabled ? (
              <p className="mt-2 text-sm text-zinc-500">Microphones are disabled in this room.</p>
            ) : null}
            {previewError ? (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
                {previewError}
              </p>
            ) : null}

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="camera-device" className="block text-sm font-medium">Camera</label>
                <select
                  id="camera-device"
                  value={cameraDevice}
                  onChange={(event) => setCameraDevice(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="">Default camera</option>
                  {devices
                    .filter((device) => device.kind === "videoinput")
                    .map((device) => (
                      <option key={device.deviceId} value={device.deviceId}>
                        {device.label || "Camera"}
                      </option>
                    ))}
                </select>
              </div>

              {!props.micDisabled ? (
                <div>
                  <label htmlFor="mic-device" className="block text-sm font-medium">Microphone</label>
                  <select
                    id="mic-device"
                    value={micDevice}
                    onChange={(event) => setMicDevice(event.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    <option value="">Default microphone</option>
                    {devices
                      .filter((device) => device.kind === "audioinput")
                      .map((device) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || "Microphone"}
                        </option>
                      ))}
                  </select>
                </div>
              ) : null}

              <div>
                <label htmlFor="goal" className="block text-sm font-medium">What are you studying today?</label>
                <input
                  id="goal"
                  value={goal}
                  onChange={(event) => setGoal(event.target.value.slice(0, 60))}
                  maxLength={60}
                  placeholder="Optional study goal"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 text-sm dark:border-zinc-700"
                />
                <p className="mt-1 text-right text-xs text-zinc-500">{goal.length}/60</p>
              </div>

              <button
                type="button"
                onClick={joinRoom}
                disabled={joining}
                className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {joining ? "Joining..." : "Join room"}
              </button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-6 pb-24 sm:px-6">
      {reconnecting ? <p role="status" className="mb-4 rounded-lg bg-amber-100 px-4 py-2 text-sm text-amber-900">Reconnecting...</p> : null}
      {previewError ? (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
          {previewError}
        </p>
      ) : null}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">{props.name}</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums">{formatDuration(sessionSeconds)}</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="pomodoro" className="text-sm text-zinc-600 dark:text-zinc-400">Pomodoro</label>
          <select
            id="pomodoro"
            value={pomodoroMode}
            onChange={(event) => {
              const mode = event.target.value as "off" | "25/5" | "50/10";
              setPomodoroMode(mode);
              setPomodoroState({
                phase: "Focus",
                seconds: mode === "50/10" ? 50 * 60 : mode === "25/5" ? 25 * 60 : 0,
              });
            }}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          >
            <option value="off">Off</option>
            <option value="25/5">25 / 5</option>
            <option value="50/10">50 / 10</option>
          </select>
          {pomodoroMode !== "off" ? (
            <p className="min-w-32 text-right text-sm font-medium">
              {pomodoroState.phase} · {formatDuration(pomodoroState.seconds)}
            </p>
          ) : null}
        </div>
      </div>
      {participants.length === 1 ? (
        <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
          You&apos;re the first one here. Share the link or keep studying, others can join anytime.
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {participants.map((participant) => (
          <ParticipantTile
            key={participant.identity}
            participant={participant}
            goal={goal}
            roomId={props.roomId}
            hidden={hiddenParticipantIds.includes(participant.identity)}
            onHide={() =>
              setHiddenParticipantIds((ids) =>
                ids.includes(participant.identity)
                  ? ids.filter((id) => id !== participant.identity)
                  : [...ids, participant.identity],
              )
            }
          />
        ))}
      </div>
      <div className="fixed bottom-5 left-1/2 flex -translate-x-1/2 gap-2 rounded-full border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-800 dark:bg-zinc-950">
        {!props.micDisabled ? (
          <button type="button" onClick={toggleMic} className="rounded-full px-3 py-2 text-sm" aria-label={micEnabled ? "Turn microphone off" : "Turn microphone on"}>
            Mic {micEnabled ? "on" : "off"}
          </button>
        ) : null}
        <button type="button" onClick={toggleCamera} className="rounded-full px-3 py-2 text-sm" aria-label={cameraEnabled ? "Turn camera off" : "Turn camera on"}>
          Camera {cameraEnabled ? "on" : "off"}
        </button>
        <button type="button" onClick={() => void navigator.clipboard.writeText(window.location.href)} className="rounded-full px-3 py-2 text-sm">Copy link</button>
        <button type="button" onClick={leaveRoom} className="rounded-full bg-red-600 px-3 py-2 text-sm text-white">Leave</button>
      </div>
    </main>
  );
}

function ParticipantTile({
  participant,
  goal,
  roomId,
  hidden,
  onHide,
}: {
  participant: Participant;
  goal: string;
  roomId: string;
  hidden: boolean;
  onHide: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const publication = participant.getTrackPublication(Track.Source.Camera);
  const audioPublication = participant.getTrackPublication(Track.Source.Microphone);
  const videoTrack = publication?.track;
  const audioTrack = audioPublication?.track;
  const [reportOpen, setReportOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportMessage, setReportMessage] = useState("");

  useEffect(() => {
    const element = videoRef.current;
    if (!element || !videoTrack) return;
    videoTrack.attach(element);
    return () => {
      videoTrack.detach(element);
    };
  }, [videoTrack]);

  useEffect(() => {
    const element = audioRef.current;
    if (!element || !audioTrack || participant.isLocal) return;
    audioTrack.attach(element);
    return () => {
      audioTrack.detach(element);
    };
  }, [audioTrack, participant.isLocal]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = hidden;
    }
    if (audioTrack && "setVolume" in audioTrack) {
      (audioTrack as { setVolume: (volume: number) => void }).setVolume(hidden ? 0 : 1);
    }
  }, [audioTrack, hidden]);

  const micEnabled = audioPublication?.isMuted === false;
  const videoEnabled = Boolean(
    videoTrack && !publication?.isMuted && (participant.isLocal || publication?.isSubscribed),
  );
  const participantGoal = parseStudyGoal(participant.metadata) || (participant.isLocal ? goal : "");

  async function submitReport(formData: FormData) {
    setReporting(true);
    setReportMessage("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportedId: participant.identity,
          roomId,
          reason: formData.get("reason"),
          note: formData.get("note") || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to submit report.");
      setReportMessage("Report submitted.");
      setReportOpen(false);
    } catch (error) {
      setReportMessage(error instanceof Error ? error.message : "Unable to submit report.");
    } finally {
      setReporting(false);
    }
  }

  if (hidden) return null;

  return (
    <article className="relative aspect-video overflow-hidden rounded-2xl bg-zinc-900">
      {!participant.isLocal ? <audio ref={audioRef} autoPlay /> : null}
      {videoEnabled ? (
        <video ref={videoRef} autoPlay muted={participant.isLocal} playsInline className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center text-zinc-400">Camera off</div>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 p-3 text-white">
        <p className="font-medium">{participant.name || "Student"}</p>
        {participantGoal ? (
          <p className="truncate text-xs text-white/70">{participantGoal}</p>
        ) : null}
        <p className="text-xs">{micEnabled ? "Mic on" : "Mic off"}</p>
        {!participant.isLocal ? (
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => setReportOpen((open) => !open)} className="rounded-md bg-white/15 px-2 py-1 text-xs">
              Report
            </button>
            <button type="button" onClick={onHide} className="rounded-md bg-white/15 px-2 py-1 text-xs">
              Hide
            </button>
          </div>
        ) : null}
      </div>
      {reportOpen ? (
        <form
          action={submitReport}
          className="absolute inset-x-3 bottom-16 rounded-lg bg-white p-3 text-zinc-900 shadow-xl"
        >
          <label htmlFor={`reason-${participant.identity}`} className="block text-xs font-medium">Reason</label>
          <select id={`reason-${participant.identity}`} name="reason" required className="mt-1 w-full rounded-md border border-zinc-300 px-2 py-1.5 text-sm">
            <option value="Harassment">Harassment</option>
            <option value="Inappropriate behaviour">Inappropriate behaviour</option>
            <option value="Recording without consent">Recording without consent</option>
            <option value="Nudity or sexual content">Nudity or sexual content</option>
            <option value="Other">Other</option>
          </select>
          <label htmlFor={`note-${participant.identity}`} className="mt-2 block text-xs font-medium">Note</label>
          <textarea id={`note-${participant.identity}`} name="note" maxLength={500} rows={2} className="mt-1 w-full rounded-md border border-zinc-300 px-2 py-1.5 text-sm" />
          <button type="submit" disabled={reporting} className="mt-2 w-full rounded-md bg-indigo-600 px-2 py-1.5 text-xs font-medium text-white">
            {reporting ? "Submitting..." : "Submit report"}
          </button>
        </form>
      ) : null}
      {reportMessage ? <p role="status" className="absolute left-3 top-3 rounded-md bg-black/70 px-2 py-1 text-xs text-white">{reportMessage}</p> : null}
    </article>
  );
}

function parseStudyGoal(metadata?: string) {
  if (!metadata) return "";
  try {
    const parsed = JSON.parse(metadata) as { studyGoal?: unknown };
    return typeof parsed.studyGoal === "string" ? parsed.studyGoal : "";
  } catch {
    return metadata;
  }
}

function deviceErrorMessage(error: unknown) {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "Camera and microphone require an HTTPS connection.";
  }
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
      return "Camera or microphone permission was denied. Allow access in your browser or phone settings and try again.";
    }
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      return "No camera or microphone was found.";
    }
    if (error.name === "NotReadableError" || error.name === "TrackStartError") {
      return "The camera or microphone is in use by another application.";
    }
  }
  return "This device could not be started.";
}

function formatDuration(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}
