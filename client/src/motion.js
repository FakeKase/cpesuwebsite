import { useEffect, useRef, useState } from 'react';

// The animations themselves are in styles.css (#43). This only waits for them,
// so that something closing can be seen to close. With "reduce motion" on there
// are none, and everything closes at once.

const finished = (element) =>
  Promise.allSettled((element?.getAnimations?.() ?? []).map((animation) => animation.finished));

export async function closeDialog(dialog) {
  if (!dialog?.open || dialog.classList.contains('closing')) return;
  dialog.classList.add('closing');
  await finished(dialog);
  dialog.classList.remove('closing');
  dialog.close();
}

// Keeps a toast on the page while it fades out.
export function useFadeOut(value) {
  const ref = useRef(null);
  const [kept, setKept] = useState(value);
  if (value && value !== kept) setKept(value);
  const leaving = !value && Boolean(kept);

  useEffect(() => {
    if (!leaving) return undefined;
    let current = true;
    finished(ref.current).then(() => {
      if (current) setKept(null);
    });
    return () => {
      current = false;
    };
  }, [leaving]);

  return [value || kept, leaving, ref];
}
