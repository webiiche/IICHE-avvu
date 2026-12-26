import { describe, expect, it } from 'vitest';
import { isVoiceFirstRoom, videoSendLimits, VOICE_FIRST_ABOVE } from '@/hooks/useWebRTC';

describe('videoSendLimits', () => {
  it('never shrinks a shared screen and always gives it more than the camera', () => {
    for (let size = 2; size <= 40; size += 1) {
      const screen = videoSendLimits(size, true);
      expect(screen.scaleResolutionDownBy).toBe(1);
      expect(screen.maxBitrate).toBeGreaterThan(videoSendLimits(size, false).maxBitrate);
    }
  });

  it('keeps total camera upload under 2.2 Mbps for as long as cameras are sent', () => {
    for (let size = 2; !isVoiceFirstRoom(size); size += 1) {
      expect(videoSendLimits(size, false).maxBitrate * (size - 1)).toBeLessThanOrEqual(2_200_000);
    }
  });

  it('pauses cameras in a meeting of all members, and keeps a shared screen under 9 Mbps there', () => {
    expect(isVoiceFirstRoom(VOICE_FIRST_ABOVE)).toBe(false);
    expect(isVoiceFirstRoom(36)).toBe(true);
    expect(videoSendLimits(36, true).maxBitrate * 35).toBeLessThanOrEqual(9_000_000);
  });
});
