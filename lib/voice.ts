import { parseIicheAiReply, type AiInline } from '@/lib/iiche-ai-format';

/** Longer answers are on the screen; nobody wants to listen to a whole report. */
const MAX_SPOKEN = 700;

const inline = (parts: AiInline[]) =>
  parts.map((part) => (part.t === 'a' && /^(https?:|\/)/.test(part.v) ? 'the link on the screen' : part.v)).join('');

/** An assistant reply as short sentences to read aloud: no symbols, addresses or tables. */
export function spokenParts(reply: string): string[] {
  const lines = parseIicheAiReply(reply).map((block) => {
    if (block.t === 'table') return 'The table is on the screen.';
    if (block.t === 'img') return '';
    const text = inline(block.children).replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/[#*_`|]/g, ' ').replace(/\s+/g, ' ').trim();
    return text && !/[.!?:;,]$/.test(text) ? `${text}.` : text;
  });
  // Browsers cut off long speech, so it goes sentence by sentence.
  const sentences = lines.flatMap((line) => line.match(/.+?(?:[.!?](?=\s|$)|$)/g) ?? []).map((s) => s.trim()).filter(Boolean);
  const parts: string[] = [];
  let length = 0;
  for (const sentence of sentences) {
    if (parts.length && length + sentence.length > MAX_SPOKEN) {
      parts.push('The rest is on the screen.');
      break;
    }
    length += sentence.length;
    parts.push(...(sentence.match(/.{1,180}(?:\s|$)|\S{180}/g) ?? [sentence]).map((s) => s.trim()));
  }
  return parts;
}

/** What to tell the member when listening fails. Empty: nothing to say. */
export function listenProblem(code: string): string {
  switch (code) {
    case 'aborted':
      return '';
    case 'no-speech':
      return 'I did not hear anything. Tap the microphone and try again.';
    case 'not-allowed':
      return 'The microphone is blocked. Allow it for this site in your browser settings.';
    case 'audio-capture':
      return 'No microphone was found.';
    case 'network':
      return 'Voice needs an internet connection. Try again or type your question.';
    default:
      return 'Voice does not work in this browser. Type your question, or use the microphone on your keyboard.';
  }
}
