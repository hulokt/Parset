// Tutorials where they are useful: a small icon beside a page title, and an invitation on Home for someone who is new.
import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { routes } from '../../app/routes';
import { PlayCircle, X } from '../../components/ui/icons';
import { Dialog, Tooltip } from '../../components/ui/overlays';
import { clock, file, tutorial } from './catalog';
import { DONE, keep, mark, useWatched } from './progress';
import './watch.css';
const Player = lazy(() => import('./Player'));

export function WatchDialog({ id, onClose }) {
  const item = tutorial(id);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }} title={item.title} width={960}><div className="watch-dialog"><div className="watch-dialog__video"><Suspense fallback={null}><Player item={item} autoStart /></Suspense></div>
    <p><span>{item.description}</span><Link className="ps-link" to={`${routes.learn}/${id}`} onClick={onClose}>Open in Tutorials</Link></p></div></Dialog>;
}

/** The one way from a page to its tutorial. The video opens over the page, which stays exactly as it was. */
export function WatchLink({ id }) {
  const [open, setOpen] = useState(false), item = tutorial(id);
  if (!item) return null;
  return <><Tooltip label={`Watch the tutorial: ${item.title}`} side="bottom"><button type="button" className="watch-link" aria-label={`Watch the tutorial: ${item.title}`} aria-haspopup="dialog" onClick={() => setOpen(true)}><PlayCircle aria-hidden="true" /></button></Tooltip>{open && <WatchDialog id={id} onClose={() => setOpen(false)} />}</>;
}

const ID = 'getting-started', HIDDEN = 'home-hidden';
export function WatchInvitation() {
  const [open, setOpen] = useState(false), watched = useWatched(), item = tutorial(ID);
  if (!item || (!open && (watched[ID] === DONE || watched[HIDDEN]))) return null;
  return <><aside className="watch-invite" aria-label="Introduction video"><button type="button" className="watch-invite__play" onClick={() => setOpen(true)}><span className="watch-invite__picture"><img src={file(item, 'jpg')} alt="" width="1280" height="720" loading="lazy" decoding="async" /><PlayCircle weight="fill" aria-hidden="true" /></span>
    <span><strong>New here? See Parset in a minute</strong><span>From your study plan to your first session with a friend, {clock(item.seconds)}</span></span></button>
    <button type="button" className="ps-icon-btn" aria-label="Hide this video" title="Hide" onClick={() => { mark(HIDDEN, 1); keep(); }}><X aria-hidden="true" /></button></aside>{open && <WatchDialog id={ID} onClose={() => setOpen(false)} />}</>;
}
