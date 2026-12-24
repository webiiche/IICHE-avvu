import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHECK_IN_QR_SRC, checkInQrAttachments } from '@/lib/event-participant-email-builder';
import { sendEmail } from '@/lib/notifications';
import { toGraphAttachments } from '@/lib/outlook-graph';

const png = Buffer.from('png');
const files = checkInQrAttachments('check-in-qr-Asha.png', png);
const contentId = CHECK_IN_QR_SRC.replace('cid:', '');

describe('check-in QR inside the mail', () => {
  beforeEach(() => {
    vi.stubEnv('SMTP_HOST', '');
    vi.stubEnv('RESEND_API_KEY', 're_test');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('sends one embedded copy and one normal attachment through Resend', async () => {
    const fetchMock = vi.fn(async (..._args: any[]) => new Response(JSON.stringify({ id: '1' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await sendEmail('a@example.com', 'QR', `<img src="${CHECK_IN_QR_SRC}">`, { attachments: files });
    expect(result.success).toBe(true);
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body).attachments;
    expect(sent).toHaveLength(2);
    expect(sent[0]).toMatchObject({ content_id: contentId, content_type: 'image/png' });
    expect(sent[1].filename).toBe('check-in-qr-Asha.png');
    expect(sent[1].content_id).toBeUndefined();
  });

  it('marks only the embedded copy as inline for Outlook', () => {
    const [inline, attached] = toGraphAttachments(files);
    expect(inline).toMatchObject({ contentId, isInline: true, contentBytes: png.toString('base64') });
    expect(attached).not.toHaveProperty('isInline');
  });
});
