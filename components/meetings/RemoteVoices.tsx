'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { applyAudioOutputToElement, disconnectRemoteStreamFromSpeaker, routeRemoteStreamToSpeaker } from '@/lib/meeting-audio-output';

type Voice = { id: string; stream: MediaStream };

const CHECK_MS = 2000;

/**
 * Plays the voices of everyone in the call. They stay in one place on the page, so pinning someone or changing the
 * layout never interrupts them.
 *
 * Safari and some phones only let sound start just after a tap, so people who join later would be silent. Their voices
 * then go through the sound channel that "Join now" opened. If that is closed too, a button asks for one tap.
 */
export default function RemoteVoices({ voices, outputDeviceId }: { voices: Voice[]; outputDeviceId: string | null }) {
    const [blocked, setBlocked] = useState<Record<string, true>>({});

    const report = useCallback((id: string, isBlocked: boolean) => {
        setBlocked((prev) => {
            if (isBlocked === Boolean(prev[id])) return prev;
            const next = { ...prev };
            if (isBlocked) next[id] = true;
            else delete next[id];
            return next;
        });
    }, []);

    const turnOn = () => {
        // Has to start inside the tap itself, or Safari refuses again.
        document.querySelectorAll<HTMLAudioElement>('audio[data-meeting-remote="1"]').forEach((el) => {
            el.muted = false;
            void el.play().catch(() => undefined);
        });
    };

    return (
        <>
            {voices.map((voice) => (
                <VoicePlayer key={voice.id} id={voice.id} stream={voice.stream} outputDeviceId={outputDeviceId} report={report} />
            ))}
            {Object.keys(blocked).length > 0 ? (
                <button
                    type="button"
                    onClick={turnOn}
                    className="absolute left-1/2 top-16 z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-amber-300 px-5 py-3 text-sm font-semibold text-slate-900 shadow-2xl"
                >
                    <Volume2 className="h-5 w-5" />
                    Tap to hear everyone
                </button>
            ) : null}
        </>
    );
}

const VoicePlayer = memo(function VoicePlayer({
    id,
    stream,
    outputDeviceId,
    report,
}: Voice & { outputDeviceId: string | null; report: (id: string, isBlocked: boolean) => void }) {
    const ref = useRef<HTMLAudioElement>(null);
    const outputRef = useRef(outputDeviceId);
    outputRef.current = outputDeviceId;

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        let stopped = false;
        let rerouted = false;

        // Checked again and again: a voice that could not start, or stopped after a change of headphones or a phone
        // call, must not stay silent until the page is loaded again.
        const keepPlaying = async () => {
            const tracks = stream.getAudioTracks().filter((t) => t.readyState === 'live');
            const attached = el.srcObject instanceof MediaStream ? el.srcObject.getAudioTracks() : [];
            if (tracks.length !== attached.length || tracks.some((t) => !attached.includes(t))) {
                // A stream of its own: Safari goes silent when <video> and <audio> share one.
                el.srcObject = tracks.length ? new MediaStream(tracks) : null;
                rerouted = false;
            }
            if (!tracks.length) return report(id, false);
            if (rerouted) {
                if (el.muted) return;
                // A tap let the player itself start, so the other way is not needed any more.
                rerouted = false;
                disconnectRemoteStreamFromSpeaker(id);
            }
            el.muted = false;
            el.volume = 1;
            if (!el.paused) return report(id, false);
            try {
                await el.play();
                if (!stopped) report(id, false);
            } catch (err) {
                // AbortError only means that a new voice was attached meanwhile.
                if (stopped || (err as Error)?.name !== 'NotAllowedError') return;
                rerouted = await routeRemoteStreamToSpeaker(id, new MediaStream(tracks), outputRef.current);
                if (stopped) return disconnectRemoteStreamFromSpeaker(id);
                report(id, !rerouted);
                if (!rerouted) return;
                // Chrome only delivers the sound of a call while a player, even a muted one, is running.
                el.muted = true;
                void el.play().catch(() => undefined);
            }
        };
        const now = () => void keepPlaying();

        now();
        const timer = setInterval(now, CHECK_MS);
        el.addEventListener('pause', now);
        el.addEventListener('playing', now);
        el.addEventListener('volumechange', now);
        stream.addEventListener('addtrack', now);
        return () => {
            stopped = true;
            clearInterval(timer);
            el.removeEventListener('pause', now);
            el.removeEventListener('playing', now);
            el.removeEventListener('volumechange', now);
            disconnectRemoteStreamFromSpeaker(id);
            stream.removeEventListener('addtrack', now);
            el.srcObject = null;
            report(id, false);
        };
    }, [id, stream, report]);

    useEffect(() => {
        if (ref.current) void applyAudioOutputToElement(ref.current, outputDeviceId);
    }, [outputDeviceId]);

    // Not `hidden`: Chrome and Safari often refuse to play what is not on the page.
    return (
        <audio
            ref={ref}
            data-meeting-remote="1"
            autoPlay
            playsInline
            style={{ position: 'fixed', left: 8, bottom: 8, width: 32, height: 32, opacity: 0.02, pointerEvents: 'none', zIndex: 0 }}
        />
    );
});
