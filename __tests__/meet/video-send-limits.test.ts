import { describe, expect, it } from 'vitest';
import { videoSendLimits } from '@/hooks/useWebRTC';

describe('videoSendLimits', () => {
  it('never shrinks a shared screen and always gives it more than the camera', () => {
    for (let size = 2; size <= 12; size += 1) {
      const screen = videoSendLimits(size, true);
      expect(screen.scaleResolutionDownBy).toBe(1);
      expect(screen.maxBitrate).toBeGreaterThan(videoSendLimits(size, false).maxBitrate);
    }
  });

  it('keeps total camera upload under 2.2 Mbps for up to 12 people', () => {
    for (let size = 2; size <= 12; size += 1) {
      expect(videoSendLimits(size, false).maxBitrate * (size - 1)).toBeLessThanOrEqual(2_200_000);
    }
  });
});
