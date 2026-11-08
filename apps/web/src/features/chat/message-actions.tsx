'use client';

import { Check, Copy, Square, Trash2, Undo2, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '../../common/components/confirm-dialog';
import { IconButton } from '../../common/components/icon-button';
import { silence, speak } from '../call/speech';
import { SpeechLanguage, synthesisLang } from '../call/speech-language';

const COPIED_MS = 2_000;

/** Puts the message on the clipboard and confirms with a check mark. */
export function CopyAction({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);
  const copy = () => {
    void writeClipboard(text).then((ok) => {
      if (!ok) return;
      setCopied(true);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    });
  };
  return (
    <IconButton label={copied ? 'Copied' : 'Copy'} shape="action" onClick={copy}>
      {copied ? <Check aria-hidden="true" className="size-icon-md motion-fade" /> : <Copy className="size-icon-md" aria-hidden="true" />}
    </IconButton>
  );
}

/**
 * The clipboard API exists only on https and localhost, and a browser may refuse it even there, as an embedded one
 * does. Opened by the LAN address over http, or refused, Copy did nothing; the older copy command still works.
 */
async function writeClipboard(text: string): Promise<boolean> {
  const written = navigator.clipboard === undefined ? false : await navigator.clipboard.writeText(text).then(() => true, () => false);
  return written || copyWithCommand(text);
}

/** Copies through a hidden field, then gives the focus back to the Copy button. */
function copyWithCommand(text: string): boolean {
  const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.className = 'sr-only';
  document.body.append(field);
  field.focus({ preventScroll: true });
  field.select();
  const ok = document.execCommand('copy');
  field.remove();
  before?.focus({ preventScroll: true });
  return ok;
}

/** Reads the answer aloud with the browser voice; pressing again stops it. */
export function ReadAloudAction({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false);
  const [available, setAvailable] = useState(false);
  const active = useRef(false);
  useEffect(() => {
    setAvailable('speechSynthesis' in window);
    return () => {
      if (active.current) silence();
    };
  }, []);
  if (!available) return null;
  const toggle = () => {
    if (speaking) {
      silence();
      active.current = false;
      return setSpeaking(false);
    }
    active.current = true;
    setSpeaking(true);
    speak(text, synthesisLang(SpeechLanguage.Auto, text), () => {
      active.current = false;
      setSpeaking(false);
    });
  };
  return (
    <IconButton label={speaking ? 'Stop reading' : 'Read aloud'} shape="action" tone={speaking ? 'active' : 'muted'} onClick={toggle}>
      {speaking ? <Square className="size-icon-md" aria-hidden="true" /> : <Volume2 className="size-icon-md" aria-hidden="true" />}
    </IconButton>
  );
}

interface EditActionProps {
  disabled: boolean;
  onConfirm: () => void;
}

/** Takes the chat back to this message after a confirmation. */
export function RevertAction({ reply, disabled, onConfirm }: EditActionProps & { reply: boolean }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <IconButton label="Revert to here" shape="action" disabled={disabled} onClick={() => setConfirming(true)}>
        <Undo2 className="size-icon-md" aria-hidden="true" />
      </IconButton>
      <ConfirmDialog
        open={confirming}
        title="Revert the chat?"
        body={reply ? 'Messages after this reply will be deleted.' : 'This message and everything after it will be deleted. Its text goes back to the message field.'}
        confirmLabel="Revert"
        onConfirm={onConfirm}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}

/** Deletes this one message after a confirmation. */
export function DeleteMessageAction({ disabled, onConfirm }: EditActionProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <IconButton label="Delete" shape="action" disabled={disabled} onClick={() => setConfirming(true)}>
        <Trash2 className="size-icon-md" aria-hidden="true" />
      </IconButton>
      <ConfirmDialog
        open={confirming}
        title="Delete message?"
        body="This message will be deleted from the chat."
        confirmLabel="Delete"
        onConfirm={onConfirm}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}
