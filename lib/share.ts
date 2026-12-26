import toast from 'react-hot-toast';

/** Opens the phone's share menu, or copies the text and link where there is none. */
export async function shareOrCopy({ title, text, url }: { title: string; text: string; url: string }): Promise<void> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (error) {
      // Closing the share menu is not a failure.
      if ((error as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast.success('Copied. Paste it anywhere.');
  } catch {
    toast.error('Sharing does not work in this browser');
  }
}
