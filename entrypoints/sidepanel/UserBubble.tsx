import * as Dialog from '@radix-ui/react-alert-dialog';
import { FileText, Globe, X } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../../src/shared/useSettings';
import type { ChatMessage } from '../../src/shared/types';

export function UserBubble({ content, attachments }: Pick<ChatMessage, 'content' | 'attachments'>) {
  const { tr } = useLanguage();
  const [preview, setPreview] = useState<number>();
  return <div className="question">
    {content && <p>{content}</p>}
    {!!attachments?.length && <div className="message-files">
      {attachments.map((file, index) => file.kind === 'image' ? (
        <Dialog.Root key={index} open={preview === index} onOpenChange={open => setPreview(open ? index : undefined)}>
          <Dialog.Trigger className="image-trigger" aria-label={tr('previewImage', file.name)} title={file.name}>
            <img src={file.dataUrl} alt={file.name} />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="dialog-overlay" onClick={() => setPreview(undefined)} />
            <Dialog.Content role="dialog" aria-describedby={undefined} className="confirm-dialog image-preview">
              <header className="mb-2 flex items-center justify-between gap-2">
                <Dialog.Title className="truncate" title={file.name}>{file.name}</Dialog.Title>
                <Dialog.Cancel className="icon shrink-0" aria-label={tr('closePreview')}><X size={18} /></Dialog.Cancel>
              </header>
              <img src={file.dataUrl} alt={file.name} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      ) : (
        <div className="attachment-chip" key={index}>
          {file.kind === 'page' ? <Globe size={16} /> : <FileText size={16} />}
          <div className="min-w-0">
            <div className="truncate" title={file.name}>{file.name}</div>
            <small>{tr('chars', file.charCount)}{file.truncated && ` · ${tr('attachmentTruncated')}`}</small>
          </div>
        </div>
      ))}
    </div>}
  </div>;
}
