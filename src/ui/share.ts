const RESET_MS = 2000;

/** Opens the system share sheet where there is one, and copies the link everywhere else. */
export function setUpShareButton(button: HTMLButtonElement, prepareUrl: () => void): void {
  const canShare = typeof navigator.share === 'function';
  const label = canShare ? 'Share' : 'Copy link';
  let timer = 0;
  button.textContent = label;

  const flash = (text: string) => {
    button.textContent = text;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      button.textContent = label;
    }, RESET_MS);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      flash('Copied');
    } catch {
      flash('Copy it from the address bar');
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: 'Balcony Drop', url: location.href });
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      await copy();
    }
  };

  button.addEventListener('click', () => {
    prepareUrl();
    void (canShare ? share() : copy());
  });
}
