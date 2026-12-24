// The student's own username, ready to send to a friend.
import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from '../ui/icons';
import './copyUsername.css';

export default function CopyUsername({ handle }) {
  const [copied, setCopied] = useState(false), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(`@${handle}`); } catch { return; }
    setCopied(true); clearTimeout(timer.current); timer.current = setTimeout(() => setCopied(false), 1800);
  };
  return <button type="button" className="copy-name" onClick={copy} aria-label={`Copy your username, @${handle}`}><b>@{handle}</b><span role="status">{copied ? <><Check aria-hidden="true" />Copied</> : <><Copy aria-hidden="true" />Copy</>}</span></button>;
}
