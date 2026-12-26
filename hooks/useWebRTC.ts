'use client';
import { useEffect, useRef, useCallback, useState } from 'react';
import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { hasUsableRelay, normalizeIceServers, parseStaticTurn, STUN_SERVERS } from '@/lib/ice-servers';
import { createSignalSender, inboxTopic, waitForAddresses } from '@/lib/meeting-signals';
import { pickSendAudioTrack, pickSendVideoTrack } from '@/lib/meeting-send-tracks';

function fallbackIceServers(): RTCIceServer[] {
    const servers: RTCIceServer[] = [...(STUN_SERVERS as RTCIceServer[])];
    const staticTurn = parseStaticTurn({
        urls: process.env.NEXT_PUBLIC_TURN_URLS,
        username: process.env.NEXT_PUBLIC_TURN_USERNAME,
        credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
    });
    if (staticTurn) servers.push(staticTurn as RTCIceServer);
    return servers;
}

let iceServersPromise: Promise<RTCIceServer[]> | null = null;

function loadIceServers(): Promise<RTCIceServer[]> {
    if (!iceServersPromise) {
        iceServersPromise = fetch('/api/webrtc/ice', { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .then((body) => {
                const servers = normalizeIceServers(body) as RTCIceServer[];
                return servers.length ? servers : fallbackIceServers();
            })
            .catch(() => fallbackIceServers());
    }
    return iceServersPromise;
}

function iceConfig(iceServers: RTCIceServer[]): RTCConfiguration {
    return {
        iceServers,
        bundlePolicy: 'max-bundle',
        rtcpMuxPolicy: 'require',
        iceCandidatePoolSize: 0,
    };
}

function sdpJson(desc: RTCSessionDescription | RTCSessionDescriptionInit | null | undefined) {
    if (!desc?.type || !desc.sdp) return null;
    return { type: desc.type, sdp: desc.sdp };
}

function transceiverKind(t: RTCRtpTransceiver) {
    return t.receiver.track?.kind || t.sender.track?.kind;
}

function senderForKind(pc: RTCPeerConnection, kind: 'audio' | 'video') {
    return pc.getTransceivers().find((t) => transceiverKind(t) === kind)?.sender ?? null;
}

/**
 * In a mesh call everyone uploads one copy of their video per participant, so the camera gets
 * smaller as the room fills up. A shared screen keeps its full size, or its text turns unreadable.
 */
export function videoSendLimits(roomSize: number, isScreen: boolean): { maxBitrate: number; scaleResolutionDownBy: number; maxFramerate?: number } {
    if (isScreen) {
        if (isVoiceFirstRoom(roomSize)) return { maxBitrate: 250_000, scaleResolutionDownBy: 1, maxFramerate: 4 };
        return { maxBitrate: roomSize <= 4 ? 2_500_000 : roomSize <= 6 ? 1_200_000 : 700_000, scaleResolutionDownBy: 1, maxFramerate: 15 };
    }
    if (roomSize <= 2) return { maxBitrate: 1_500_000, scaleResolutionDownBy: 1 };
    if (roomSize <= 4) return { maxBitrate: 700_000, scaleResolutionDownBy: 1 };
    return { maxBitrate: roomSize <= 6 ? 250_000 : 150_000, scaleResolutionDownBy: 2 };
}

/**
 * From this size on, cameras are not sent and a muted microphone sends nothing at all: nobody's computer or phone can
 * upload its camera to that many people. Voices and one shared screen still go through.
 */
export const VOICE_FIRST_ABOVE = 12;
export function isVoiceFirstRoom(roomSize: number) {
    return roomSize > VOICE_FIRST_ABOVE;
}

function isScreenTrack(track: MediaStreamTrack) {
    return track.contentHint === 'detail' || 'displaySurface' in track.getSettings();
}

async function tuneAudioSender(pc: RTCPeerConnection, roomSize: number) {
    const sender = senderForKind(pc, 'audio');
    if (!sender?.track) return;
    const maxBitrate = isVoiceFirstRoom(roomSize) ? 24_000 : 48_000;
    try {
        const params = sender.getParameters();
        if (!params.encodings?.length || params.encodings[0].maxBitrate === maxBitrate) return;
        params.encodings[0].maxBitrate = maxBitrate;
        await sender.setParameters(params);
    } catch {
        /* Applied again when the connection is up. */
    }
}

async function tuneVideoSender(pc: RTCPeerConnection, roomSize: number) {
    const sender = senderForKind(pc, 'video');
    if (!sender?.track) return;
    const isScreen = isScreenTrack(sender.track);
    const limits = videoSendLimits(roomSize, isScreen);
    try {
        const params = sender.getParameters();
        if (!params.encodings?.length) params.encodings = [{}];
        if (params.encodings.every((e) => e.maxBitrate === limits.maxBitrate && (e.scaleResolutionDownBy ?? 1) === limits.scaleResolutionDownBy && e.maxFramerate === limits.maxFramerate)) return;
        params.encodings.forEach((e) => {
            delete e.maxFramerate;
            Object.assign(e, limits);
        });
        // For cameras the browser's own choice keeps movement smoother.
        if (isScreen) params.degradationPreference = 'maintain-resolution';
        else delete params.degradationPreference;
        await sender.setParameters(params);
    } catch {
        /* Not negotiated yet or unsupported - applied again when the connection is up. */
    }
}

/**
 * Both directions stay open for the whole call, so turning a mic or camera on later is
 * only a replaceTrack and never needs a new offer.
 */
async function syncLocalTracks(
    pc: RTCPeerConnection,
    local: MediaStream | null,
    outboundVideo?: MediaStreamTrack | null,
    voiceFirst = false,
    muted = false,
) {
    const video = pickSendVideoTrack(local, outboundVideo);
    for (const [kind, track] of [
        ['audio', voiceFirst && muted ? null : pickSendAudioTrack(local)],
        ['video', voiceFirst && video && !isScreenTrack(video) ? null : video],
    ] as const) {
        const sender = senderForKind(pc, kind);
        if (!sender || sender.track === track) continue;
        try {
            await sender.replaceTrack(track);
        } catch (err) {
            console.error(`replaceTrack(${kind}) failed`, err);
        }
    }
}

/** What the signalling layer knows about one peer connection. */
interface PeerLink {
    /** Chosen by the offering side. A different id means the other side started over. */
    connectionId: string;
    /** Counts offers, so an answer to an older offer is not applied to a newer one. */
    offerSeq: number;
    answeredSeq: number;
    retryTimer: ReturnType<typeof setTimeout> | null;
    /** Offers are applied one at a time. */
    queue: Promise<void>;
    /** Set once the offer or answer has gone out; addresses found before that are already inside it. */
    described: boolean;
    lateAddresses: RTCIceCandidateInit[];
    addressTimer: ReturnType<typeof setTimeout> | null;
}

/** What someone is showing. */
export type PeerVideoState = { cameraOn: boolean; sharing: boolean };

// Slow enough that retries never pile up on a busy connection.
const FIRST_RETRY_MS = 5000;
const MAX_RETRY_MS = 20000;
const LATE_ADDRESS_MS = 700;
const DISCONNECT_GRACE_MS = 5000;
const PRESENCE_GRACE_MS = 8000;
const MAX_RECOVERY_ATTEMPTS = 6;

function newConnectionId() {
    return Math.random().toString(36).slice(2, 12);
}

/** Peer ids are `<userId>#<session>` so one account on two devices still pairs. */
export function userIdFromPeerId(peerId: string) {
    const cut = peerId.indexOf('#');
    return cut === -1 ? peerId : peerId.slice(0, cut);
}

function newPeerId(userId: string) {
    return `${userId}#${Math.random().toString(36).slice(2, 10)}`;
}

/** In each pair the lower peer id makes every offer, so two offers never collide. */
export function shouldInitiateOffer(selfPeerId: string, otherPeerId: string) {
    if (!selfPeerId || !otherPeerId) return false;
    return selfPeerId < otherPeerId;
}

export interface PeerState {
    connection: RTCPeerConnection;
    remoteStream: MediaStream | null;
    userName: string;
    connectionState: RTCPeerConnectionState;
}
export interface ChatMessage {
    id: string;
    senderId: string;
    senderName: string;
    message: string;
    timestamp: string;
    attachmentUrl?: string | null;
    attachmentKind?: 'image' | 'file' | null;
    fileName?: string | null;
}

export type SendChatPayload =
    | string
    | {
          message?: string;
          attachmentUrl: string;
          attachmentKind: 'image' | 'file';
          fileName: string;
      };
export interface RoomParticipant { peerId: string; userId: string; userName: string; userRole?: string | null; avatarUrl?: string | null; joinedAt: string; }
export type RoomControlAction = 'mute-all' | 'allow-unmute' | 'allow-unmute-peer' | 'kick-peer';
export type MuteAllPolicy = 'creator' | 'ec_faculty';
export interface RoomControlPayload {
    action: RoomControlAction;
    senderId: string;
    senderName: string;
    timestamp: string;
    targetUserId?: string;
    mutePolicy?: MuteAllPolicy;
}

export interface SendRoomControlOptions {
    mutePolicy?: MuteAllPolicy;
}

interface UseWebRTCOptions {
    supabase: SupabaseClient; roomId: string; userId: string; userName: string;
    userRole?: string | null; userAvatarUrl?: string | null; localStream: MediaStream | null; enabled: boolean;
    isMuted?: boolean;
    onRoomControl?: (payload: RoomControlPayload) => void;
    getVideoState: () => PeerVideoState;
}

export function useWebRTC({
    supabase,
    roomId,
    userId,
    userName,
    userRole,
    userAvatarUrl,
    localStream,
    enabled,
    isMuted = false,
    onRoomControl,
    getVideoState,
}: UseWebRTCOptions) {
    const [peers, setPeers] = useState<Map<string, PeerState>>(new Map());
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [participants, setParticipants] = useState<RoomParticipant[]>([]);
    const [peerVideo, setPeerVideo] = useState<Record<string, PeerVideoState>>({});
    const peersRef = useRef<Map<string, PeerState>>(new Map());
    const channelRef = useRef<RealtimeChannel | null>(null);
    const localStreamRef = useRef<MediaStream | null>(null);
    const outboundVideoRef = useRef<MediaStreamTrack | null>(null);
    const iceServersRef = useRef<RTCIceServer[]>(fallbackIceServers());
    const iceReadyRef = useRef(false);
    const [relayAvailable, setRelayAvailable] = useState<boolean | null>(null);
    const selfPeerIdRef = useRef('');
    if (userId && !selfPeerIdRef.current.startsWith(`${userId}#`)) {
        selfPeerIdRef.current = newPeerId(userId);
    }
    const userIdRef = useRef(userId);
    const userNameRef = useRef(userName);
    const onRoomControlRef = useRef(onRoomControl);
    const getVideoStateRef = useRef(getVideoState);
    const isMutedRef = useRef(isMuted);
    isMutedRef.current = isMuted;
    const avatarRef = useRef(userAvatarUrl);
    avatarRef.current = userAvatarUrl;
    const signalsRef = useRef<ReturnType<typeof createSignalSender> | null>(null);
    const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const disconnectTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
    const pendingIceRef = useRef<Map<string, { connectionId?: string; candidate: RTCIceCandidateInit }[]>>(new Map());
    const linksRef = useRef<Map<string, PeerLink>>(new Map());
    const recoveryAttemptsRef = useRef<Map<string, number>>(new Map());
    /** Peers that said goodbye; a late presence sync must not bring their tile back. */
    const departedPeersRef = useRef<Set<string>>(new Set());
    const pendingPeersRef = useRef<Map<string, string>>(new Map());

    useEffect(() => { localStreamRef.current = localStream; }, [localStream]);
    useEffect(() => { userIdRef.current = userId; }, [userId]);
    useEffect(() => { userNameRef.current = userName; }, [userName]);
    useEffect(() => { onRoomControlRef.current = onRoomControl; }, [onRoomControl]);
    useEffect(() => {
        getVideoStateRef.current = getVideoState;
    }, [getVideoState]);

    /** A joining person causes many small changes at once; the page is drawn again only once for them. */
    const syncPeers = useCallback(() => {
        syncTimerRef.current ??= setTimeout(() => {
            syncTimerRef.current = null;
            setPeers(new Map(peersRef.current));
        }, 100);
    }, []);

    function rememberVideo(peerId: string, video?: PeerVideoState) {
        if (!video) return;
        setPeerVideo((prev) => {
            const old = prev[peerId];
            if (old && old.cameraOn === video.cameraOn && old.sharing === video.sharing) return prev;
            return { ...prev, [peerId]: { cameraOn: Boolean(video.cameraOn), sharing: Boolean(video.sharing) } };
        });
    }

    function syncTracks(pc: RTCPeerConnection) {
        const voiceFirst = isVoiceFirstRoom(peersRef.current.size + 1);
        return syncLocalTracks(pc, localStreamRef.current, outboundVideoRef.current, voiceFirst, isMutedRef.current);
    }

    function metasFromPresenceValue(raw: unknown): Record<string, unknown>[] {
        if (raw == null) return [];
        if (Array.isArray(raw)) return raw.filter((x): x is Record<string, unknown> => x != null && typeof x === 'object');
        if (typeof raw === 'object') return [raw as Record<string, unknown>];
        return [];
    }

    function queueIce(peerId: string, candidate: RTCIceCandidateInit, connectionId?: string) {
        const list = pendingIceRef.current.get(peerId) ?? [];
        list.push({ connectionId, candidate });
        pendingIceRef.current.set(peerId, list);
    }

    async function flushIce(peerId: string, pc: RTCPeerConnection) {
        const list = pendingIceRef.current.get(peerId) ?? [];
        pendingIceRef.current.delete(peerId);
        const current = linksRef.current.get(peerId)?.connectionId;
        for (const { connectionId, candidate } of list) {
            if (connectionId && current && connectionId !== current) continue;
            try {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (err) {
                console.error('ICE flush error:', err);
            }
        }
    }

    /** To one person only. */
    function sendSignal(event: string, payload: { targetId: string } & Record<string, unknown>) {
        signalsRef.current?.send(inboxTopic(roomId, payload.targetId), event, payload);
    }

    /** Addresses found after the offer or answer has gone out, a few at a time. */
    function sendLateAddress(peerId: string, link: PeerLink, candidate: RTCIceCandidateInit) {
        link.lateAddresses.push(candidate);
        link.addressTimer ??= setTimeout(() => {
            link.addressTimer = null;
            if (linksRef.current.get(peerId) !== link) return;
            sendSignal('ice-candidates', {
                senderId: selfPeerIdRef.current,
                targetId: peerId,
                connectionId: link.connectionId,
                candidates: link.lateAddresses.splice(0),
            });
        }, LATE_ADDRESS_MS);
    }

    function clearDisconnectTimer(peerId: string) {
        const timer = disconnectTimersRef.current.get(peerId);
        if (timer) clearTimeout(timer);
        disconnectTimersRef.current.delete(peerId);
    }

    function closeConnection(peerId: string) {
        clearDisconnectTimer(peerId);
        const link = linksRef.current.get(peerId);
        if (link?.retryTimer) clearTimeout(link.retryTimer);
        if (link?.addressTimer) clearTimeout(link.addressTimer);
        linksRef.current.delete(peerId);
        const pc = peersRef.current.get(peerId)?.connection;
        if (!pc) return;
        pc.ontrack = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        pc.close();
        peersRef.current.delete(peerId);
    }

    function removePC(peerId: string) {
        closeConnection(peerId);
        pendingIceRef.current.delete(peerId);
        recoveryAttemptsRef.current.delete(peerId);
        syncPeers();
        setPeerVideo((prev) => {
            if (!(peerId in prev)) return prev;
            const next = { ...prev };
            delete next[peerId];
            return next;
        });
    }

    /** Runs `action` until the peer answers, waiting a little longer each time. */
    function scheduleRetry(peerId: string, pc: RTCPeerConnection, isWaiting: () => boolean, action: () => void) {
        const link = linksRef.current.get(peerId);
        if (!link) return;
        if (link.retryTimer) clearTimeout(link.retryTimer);
        // Not the same moment for everyone.
        let delay = FIRST_RETRY_MS * (1 + Math.random() * 0.5);
        const tick = () => {
            if (peersRef.current.get(peerId)?.connection !== pc || !isWaiting()) {
                link.retryTimer = null;
                return;
            }
            action();
            delay = Math.min(delay * 1.5, MAX_RETRY_MS);
            link.retryTimer = setTimeout(tick, delay);
        };
        link.retryTimer = setTimeout(tick, delay);
    }

    function sendCurrentOffer(peerId: string, pc: RTCPeerConnection) {
        const link = linksRef.current.get(peerId);
        const sdp = sdpJson(pc.localDescription);
        if (!link || !sdp || sdp.type !== 'offer') return;
        sendSignal('sdp-offer', {
            senderId: selfPeerIdRef.current,
            senderName: userNameRef.current,
            targetId: peerId,
            connectionId: link.connectionId,
            offerSeq: link.offerSeq,
            video: getVideoStateRef.current(),
            sdp,
        });
        link.described = true;
    }

    async function makeOffer(peerId: string, pc: RTCPeerConnection, iceRestart = false) {
        const link = linksRef.current.get(peerId);
        if (!link) return;
        try {
            await syncTracks(pc);
            const offer = await pc.createOffer({ iceRestart });
            if (pc.signalingState === 'closed') return;
            link.offerSeq += 1;
            link.described = false;
            await pc.setLocalDescription(offer);
            await waitForAddresses(pc);
            if (linksRef.current.get(peerId) !== link || pc.signalingState !== 'have-local-offer') return;
            sendCurrentOffer(peerId, pc);
            scheduleRetry(
                peerId,
                pc,
                () => pc.signalingState === 'have-local-offer',
                () => sendCurrentOffer(peerId, pc),
            );
        } catch (err) {
            console.error('Offer error:', err);
        }
    }

    /** The answering side cannot offer, so it asks the other side to. */
    function requestOffer(peerId: string, pc: RTCPeerConnection) {
        sendSignal('sdp-request', {
            senderId: selfPeerIdRef.current,
            senderName: userNameRef.current,
            targetId: peerId,
            fresh: !pc.remoteDescription,
        });
    }

    function rebuildPeer(peerId: string, name?: string) {
        const userName = peersRef.current.get(peerId)?.userName ?? name ?? 'Participant';
        closeConnection(peerId);
        createPC(peerId, userName);
    }

    /** Restart the network path first; every second attempt starts the connection over. */
    function recoverConnection(peerId: string, pc: RTCPeerConnection) {
        const attempt = (recoveryAttemptsRef.current.get(peerId) ?? 0) + 1;
        if (attempt > MAX_RECOVERY_ATTEMPTS) return;
        recoveryAttemptsRef.current.set(peerId, attempt);
        if (!shouldInitiateOffer(selfPeerIdRef.current, peerId)) {
            requestOffer(peerId, pc);
        } else if (attempt % 2 === 1) {
            void makeOffer(peerId, pc, true);
        } else {
            rebuildPeer(peerId);
        }
    }

    function createPC(peerId: string, peerName: string, connectionId = ''): RTCPeerConnection | null {
        try {
            if (typeof RTCPeerConnection === 'undefined') {
                console.warn('RTCPeerConnection is not available (requires a secure context and a supported browser).');
                return null;
            }
            const existing = peersRef.current.get(peerId);
            if (existing) return existing.connection;

            const offering = shouldInitiateOffer(selfPeerIdRef.current, peerId);
            const pc = new RTCPeerConnection(iceConfig(iceServersRef.current));
            const remoteStream = new MediaStream();
            const link: PeerLink = {
                connectionId: offering ? newConnectionId() : connectionId,
                offerSeq: 0,
                answeredSeq: 0,
                retryTimer: null,
                queue: Promise.resolve(),
                described: false,
                lateAddresses: [],
                addressTimer: null,
            };

            pc.ontrack = (event) => {
                const { track } = event;
                if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
                    remoteStream.addTrack(track);
                    track.onunmute = () => syncPeers();
                    track.onmute = () => syncPeers();
                    track.onended = () => {
                        try { remoteStream.removeTrack(track); } catch { /* ignore */ }
                        syncPeers();
                    };
                }
                if (track.kind === 'audio') {
                    try {
                        const jittered = event.receiver as RTCRtpReceiver & { jitterBufferTarget?: number };
                        if ('jitterBufferTarget' in jittered) jittered.jitterBufferTarget = 40;
                    } catch {
                        /* older browsers */
                    }
                }
                const ex = peersRef.current.get(peerId);
                if (ex) {
                    peersRef.current.set(peerId, { ...ex, remoteStream });
                    syncPeers();
                }
            };
            pc.onicecandidate = (event) => {
                if (!event.candidate) return;
                if (link.described) sendLateAddress(peerId, link, event.candidate.toJSON());
            };
            pc.onconnectionstatechange = () => {
                const ex = peersRef.current.get(peerId);
                if (ex) {
                    peersRef.current.set(peerId, { ...ex, connectionState: pc.connectionState });
                    syncPeers();
                }
                clearDisconnectTimer(peerId);
                if (pc.connectionState === 'connected') {
                    recoveryAttemptsRef.current.delete(peerId);
                } else if (pc.connectionState === 'failed') {
                    recoverConnection(peerId, pc);
                } else if (pc.connectionState === 'disconnected') {
                    disconnectTimersRef.current.set(peerId, setTimeout(() => {
                        disconnectTimersRef.current.delete(peerId);
                        if (pc.connectionState === 'disconnected') recoverConnection(peerId, pc);
                    }, DISCONNECT_GRACE_MS));
                }
            };

            peersRef.current.set(peerId, {
                connection: pc,
                remoteStream,
                userName: String(peerName ?? '').trim() || 'Participant',
                connectionState: pc.connectionState,
            });
            linksRef.current.set(peerId, link);
            syncPeers();

            if (offering) {
                pc.addTransceiver('audio', { direction: 'sendrecv' });
                pc.addTransceiver('video', { direction: 'sendrecv' });
                void makeOffer(peerId, pc);
            } else {
                // The offer creates the transceivers on this side.
                scheduleRetry(peerId, pc, () => !pc.remoteDescription, () => requestOffer(peerId, pc));
            }
            return pc;
        } catch (e) {
            console.error('createPC failed:', e);
            return null;
        }
    }

    function ensurePeer(peerId: string, peerName: string) {
        if (!peerId || peerId === selfPeerIdRef.current || departedPeersRef.current.has(peerId)) return;
        if (!iceReadyRef.current) {
            pendingPeersRef.current.set(peerId, peerName);
            return;
        }
        if (peersRef.current.has(peerId)) return;
        createPC(peerId, peerName);
    }

    async function acceptOffer(
        pc: RTCPeerConnection,
        peerId: string,
        link: PeerLink,
        sdp: RTCSessionDescriptionInit,
        offerSeq: number,
    ) {
        const sendAnswer = () => {
            const answer = sdpJson(pc.localDescription);
            if (!answer || answer.type !== 'answer') return;
            sendSignal('sdp-answer', {
                senderId: selfPeerIdRef.current,
                targetId: peerId,
                connectionId: link.connectionId,
                offerSeq,
                video: getVideoStateRef.current(),
                sdp: answer,
            });
            link.described = true;
        };
        try {
            if (pc.signalingState === 'closed') return;
            // A repeated offer means our answer was lost.
            if (offerSeq === link.answeredSeq) {
                sendAnswer();
                return;
            }
            if (offerSeq < link.answeredSeq) return;
            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
            for (const t of pc.getTransceivers()) t.direction = 'sendrecv';
            await syncTracks(pc);
            link.described = false;
            await pc.setLocalDescription(await pc.createAnswer());
            link.answeredSeq = offerSeq;
            await flushIce(peerId, pc);
            await waitForAddresses(pc);
            if (linksRef.current.get(peerId) === link) sendAnswer();
        } catch (err) {
            console.error('Answer error:', err);
        }
    }

    useEffect(() => {
        if (!enabled || !roomId || !userId) return;
        let stopped = false;
        let channel: RealtimeChannel | null = null;
        let inbox: RealtimeChannel | null = null;
        iceReadyRef.current = false;
        pendingPeersRef.current.clear();

        const start = async () => {
            const servers = await loadIceServers();
            if (stopped) return;
            iceServersRef.current = servers;
            iceReadyRef.current = true;
            setRelayAvailable(hasUsableRelay(servers));

            channel = supabase.channel(`room:${roomId}`, {
                config: {
                    broadcast: { self: false },
                    presence: { key: selfPeerIdRef.current },
                },
            });
            channelRef.current = channel;

            // Messages for this person only. If the direct way fails, they come through the room channel instead.
            inbox = supabase.channel(inboxTopic(roomId, selfPeerIdRef.current), { config: { broadcast: { self: false } } });
            const signals = createSignalSender(supabase, (failed) => {
                if (stopped) return;
                failed.forEach(({ event, payload }) => void channel?.send({ type: 'broadcast', event, payload }));
            });
            signalsRef.current = signals;
            const onSignal = (event: string, handle: (msg: { payload: unknown }) => void) => {
                inbox!.on('broadcast', { event }, handle);
                channel!.on('broadcast', { event }, handle);
            };

            channel.on('broadcast', { event: 'participant-video' }, (msg) => {
                const { senderId, video } = msg.payload as { senderId: string; video: PeerVideoState };
                if (senderId && senderId !== selfPeerIdRef.current) rememberVideo(senderId, video);
            });

            onSignal('sdp-offer', (msg) => {
                const { senderId, senderName, targetId, sdp, connectionId = '', offerSeq = 1, video } = msg.payload as {
                    video?: PeerVideoState;
                    senderId: string;
                    senderName?: string;
                    targetId: string;
                    sdp: RTCSessionDescriptionInit;
                    connectionId?: string;
                    offerSeq?: number;
                };
                if (targetId !== selfPeerIdRef.current || !sdp?.sdp || !iceReadyRef.current) return;
                if (shouldInitiateOffer(selfPeerIdRef.current, senderId)) return;
                departedPeersRef.current.delete(senderId);
                rememberVideo(senderId, video);
                const known = linksRef.current.get(senderId);
                // The other side started over, so this side has to as well.
                if (known?.connectionId && known.connectionId !== connectionId) closeConnection(senderId);
                const pc = createPC(senderId, String(senderName ?? '').trim() || 'Participant', connectionId);
                const link = linksRef.current.get(senderId);
                if (!pc || !link) return;
                link.connectionId = connectionId;
                link.queue = link.queue.then(() => acceptOffer(pc, senderId, link, sdp, offerSeq));
            });

            onSignal('sdp-request', (msg) => {
                const { senderId, senderName, targetId, fresh } = msg.payload as {
                    senderId: string;
                    senderName?: string;
                    targetId: string;
                    fresh?: boolean;
                };
                if (targetId !== selfPeerIdRef.current || !iceReadyRef.current) return;
                if (!shouldInitiateOffer(selfPeerIdRef.current, senderId)) return;
                departedPeersRef.current.delete(senderId);
                const pc = peersRef.current.get(senderId)?.connection;
                if (!pc) createPC(senderId, String(senderName ?? '').trim() || 'Participant');
                else if (pc.signalingState === 'have-local-offer') sendCurrentOffer(senderId, pc);
                else if (fresh && pc.remoteDescription) rebuildPeer(senderId, senderName);
                else if (!fresh && pc.connectionState !== 'connecting') void makeOffer(senderId, pc, true);
            });

            onSignal('sdp-answer', (msg) => {
                const { senderId, targetId, sdp, connectionId, offerSeq, video } = msg.payload as {
                    video?: PeerVideoState;
                    senderId: string;
                    targetId: string;
                    sdp: RTCSessionDescriptionInit;
                    connectionId?: string;
                    offerSeq?: number;
                };
                if (targetId !== selfPeerIdRef.current || !sdp?.sdp) return;
                const pc = peersRef.current.get(senderId)?.connection;
                const link = linksRef.current.get(senderId);
                if (!pc || !link || pc.signalingState !== 'have-local-offer') return;
                if (connectionId && connectionId !== link.connectionId) return;
                if (offerSeq && offerSeq !== link.offerSeq) return;
                rememberVideo(senderId, video);
                void (async () => {
                    try {
                        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
                        await flushIce(senderId, pc);
                    } catch (err) {
                        console.error('SDP answer error:', err);
                    }
                })();
            });

            onSignal('ice-candidates', (msg) => {
                const { senderId, targetId, candidates, connectionId } = msg.payload as {
                    senderId: string;
                    targetId: string;
                    candidates: RTCIceCandidateInit[];
                    connectionId?: string;
                };
                if (targetId !== selfPeerIdRef.current || !Array.isArray(candidates)) return;
                const pc = peersRef.current.get(senderId)?.connection;
                const current = linksRef.current.get(senderId)?.connectionId;
                for (const candidate of candidates) {
                    if (!pc?.remoteDescription || (connectionId && connectionId !== current)) queueIce(senderId, candidate, connectionId);
                    else pc.addIceCandidate(new RTCIceCandidate(candidate)).catch((err) => console.error('ICE error:', err));
                }
            });

            channel.on('broadcast', { event: 'peer-left' }, (msg) => {
                const { senderId } = msg.payload as { senderId: string };
                departedPeersRef.current.add(senderId);
                removePC(senderId);
            });
            channel.on('broadcast', { event: 'chat-message' }, (msg) => {
                setChatMessages((prev) => [...prev, msg.payload as ChatMessage]);
            });
            channel.on('broadcast', { event: 'room-control' }, (msg) => {
                onRoomControlRef.current?.(msg.payload as RoomControlPayload);
            });
            // Presence also drops for a moment when someone's network blips. Their audio and
            // video may still be flowing, so only remove people who stay away.
            const removeWhenGone = (peerId: string) => {
                setTimeout(() => {
                    if (stopped || !peersRef.current.has(peerId)) return;
                    const present = Object.values(channel!.presenceState()).some((metas) =>
                        metasFromPresenceValue(metas).some((m) => (m.peerId || m.userId) === peerId),
                    );
                    if (present) return;
                    if (peersRef.current.get(peerId)?.connectionState === 'connected') removeWhenGone(peerId);
                    else removePC(peerId);
                }, PRESENCE_GRACE_MS);
            };
            channel.on('presence', { event: 'leave' }, ({ leftPresences }) => {
                const left = Array.isArray(leftPresences) ? leftPresences : [];
                left.forEach((p) => {
                    const meta = p as { peerId?: string; userId?: string } | null | undefined;
                    const pid = meta?.peerId || meta?.userId;
                    if (pid && pid !== selfPeerIdRef.current) removeWhenGone(pid);
                });
            });
            channel.on('presence', { event: 'join' }, ({ newPresences }) => {
                (newPresences as { peerId?: string }[]).forEach((p) => { if (p?.peerId) departedPeersRef.current.delete(p.peerId); });
            });
            channel.on('presence', { event: 'sync' }, () => {
                const state = channel!.presenceState();
                const list: RoomParticipant[] = [];
                for (const key of Object.keys(state)) {
                    for (const p of metasFromPresenceValue(state[key])) {
                        const uid = typeof p.userId === 'string' ? p.userId : '';
                        if (!uid) continue;
                        const peerId = typeof p.peerId === 'string' && p.peerId ? p.peerId : uid;
                        list.push({
                            peerId,
                            userId: uid,
                            userName: String(p.userName ?? '').trim() || 'Participant',
                            userRole: (p.userRole as string | null | undefined) || null,
                            avatarUrl: typeof p.avatarUrl === 'string' ? p.avatarUrl : null,
                            joinedAt: typeof p.online_at === 'string' ? p.online_at : String(p.online_at ?? ''),
                        });
                        ensurePeer(peerId, String(p.userName ?? '').trim() || 'Participant');
                    }
                }
                setParticipants(list);
            });

            // Listen before anyone knows about us, or the first offers are lost.
            await new Promise<void>((resolve) => {
                const giveUp = setTimeout(resolve, 5000);
                inbox!.subscribe((status) => {
                    if (status !== 'SUBSCRIBED') return;
                    clearTimeout(giveUp);
                    resolve();
                });
            });
            if (stopped) return;

            channel.subscribe(async (status) => {
                if (stopped || status !== 'SUBSCRIBED') return;
                let waited = 0;
                while (!localStreamRef.current && waited < 2500) {
                    await new Promise((r) => setTimeout(r, 100));
                    waited += 100;
                    if (stopped) return;
                }
                pendingPeersRef.current.forEach((name, id) => ensurePeer(id, name));
                pendingPeersRef.current.clear();
                const trackName = String(userNameRef.current ?? '').trim() || 'Participant';
                await channel!.track({
                    peerId: selfPeerIdRef.current,
                    userId: userIdRef.current,
                    userName: trackName,
                    userRole: userRole || null,
                    avatarUrl: avatarRef.current || null,
                    online_at: new Date().toISOString(),
                });
            });
        };

        void start();

        return () => {
            stopped = true;
            try {
                channel?.send({ type: 'broadcast', event: 'peer-left', payload: { senderId: selfPeerIdRef.current } });
            } catch (e) {
                console.warn('peer-left broadcast on teardown failed', e);
            }
            signalsRef.current?.stop();
            signalsRef.current = null;
            Array.from(peersRef.current.keys()).forEach(closeConnection);
            disconnectTimersRef.current.forEach((t) => clearTimeout(t));
            disconnectTimersRef.current.clear();
            pendingIceRef.current.clear();
            recoveryAttemptsRef.current.clear();
            departedPeersRef.current.clear();
            pendingPeersRef.current.clear();
            iceReadyRef.current = false;
            syncPeers();
            setPeerVideo({});
            if (inbox) supabase.removeChannel(inbox);
            if (channel) {
                channel.untrack();
                supabase.removeChannel(channel);
            }
            if (channelRef.current === channel) channelRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, roomId, userId]);

    const tuneAll = useCallback(() => {
        const roomSize = peersRef.current.size + 1;
        peersRef.current.forEach((peer) => {
            void tuneVideoSender(peer.connection, roomSize);
            void tuneAudioSender(peer.connection, roomSize);
        });
    }, []);

    /** Gives every connection the tracks it should have now. */
    const syncAllTracks = useCallback(async () => {
        await Promise.all(Array.from(peersRef.current.values()).map((peer) => syncTracks(peer.connection).catch(console.error)));
        tuneAll();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tuneAll]);

    const voiceFirst = isVoiceFirstRoom(peers.size + 1);
    // `peers` changes when someone joins, leaves or finishes connecting.
    useEffect(() => { void syncAllTracks(); }, [localStream, isMuted, voiceFirst, syncAllTracks]);
    useEffect(() => { tuneAll(); }, [peers, tuneAll]);

    const replaceVideoTrack = useCallback(async (newTrack: MediaStreamTrack | null) => {
        outboundVideoRef.current = newTrack;
        await syncAllTracks();
    }, [syncAllTracks]);

    const replaceAudioTrack = useCallback(async (newTrack: MediaStreamTrack | null) => {
        await Promise.all(
            Array.from(peersRef.current.values()).map((peer) =>
                senderForKind(peer.connection, 'audio')?.replaceTrack(newTrack),
            ),
        );
    }, []);

    const sendChatMessage = useCallback((payload: SendChatPayload) => {
        if (!channelRef.current) return;
        const text = typeof payload === 'string' ? payload.trim() : (payload.message ?? '').trim();
        const attachmentUrl = typeof payload === 'string' ? undefined : payload.attachmentUrl;
        const attachmentKind = typeof payload === 'string' ? undefined : payload.attachmentKind;
        const fileName = typeof payload === 'string' ? undefined : payload.fileName;
        if (!text && !attachmentUrl) return;
        const chatMsg: ChatMessage = {
            id: `${userIdRef.current}-${Date.now()}`,
            senderId: userIdRef.current,
            senderName: userNameRef.current,
            message: text,
            timestamp: new Date().toISOString(),
            attachmentUrl: attachmentUrl ?? null,
            attachmentKind: attachmentKind ?? null,
            fileName: fileName ?? null,
        };
        channelRef.current.send({ type: 'broadcast', event: 'chat-message', payload: chatMsg });
        setChatMessages((prev) => [...prev, chatMsg]);
    }, []);

    const sendRoomControl = useCallback((action: RoomControlAction, targetUserId?: string, opts?: SendRoomControlOptions) => {
        if (!channelRef.current) return;
        const payload: RoomControlPayload = {
            action,
            senderId: userIdRef.current,
            senderName: userNameRef.current,
            timestamp: new Date().toISOString(),
        };
        if (targetUserId) payload.targetUserId = targetUserId;
        if (opts?.mutePolicy) payload.mutePolicy = opts.mutePolicy;
        channelRef.current.send({
            type: 'broadcast',
            event: 'room-control',
            payload,
        });
    }, []);

    /** Tells the room what this person shows now. New people get it with the connection itself. */
    const sendVideoState = useCallback((video: PeerVideoState) => {
        if (!channelRef.current || !peersRef.current.size) return;
        void channelRef.current.send({
            type: 'broadcast',
            event: 'participant-video',
            payload: { senderId: selfPeerIdRef.current, video },
        });
    }, []);

    return {
        selfPeerId: selfPeerIdRef.current,
        relayAvailable,
        peers,
        participants,
        channelRef,
        chatMessages,
        sendChatMessage,
        replaceVideoTrack,
        replaceAudioTrack,
        sendRoomControl,
        sendVideoState,
        peerVideo,
        voiceFirst,
    };
}
