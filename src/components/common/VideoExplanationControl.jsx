import { useCallback, useRef, useState } from 'react';
import { Play } from '../ui/icons';
import { toYoutubeWatchUrl } from '../../lib/youtubeUrl';
import { Button } from '../ui/controls';
import VideoWindow from './VideoWindow';

/** Opens the video explanation for a question. Renders nothing without a playable link. */
export default function VideoExplanationControl({ explanationVideoUrl }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  const watchUrl = toYoutubeWatchUrl(explanationVideoUrl ?? '');
  if (!watchUrl) return null;
  return <div>
    <Button ref={trigger} icon={Play} aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? 'Close video' : 'Video explanation'}</Button>
    {open && <VideoWindow watchUrl={watchUrl} onClose={close} trigger={trigger} />}
  </div>;
}
