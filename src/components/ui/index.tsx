import * as AlertDialog from '@radix-ui/react-alert-dialog';
import * as Collapsible from '@radix-ui/react-collapsible';
import * as RadixTabs from '@radix-ui/react-tabs';
import * as Tooltip from '@radix-ui/react-tooltip';
import { ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import { useState, type ReactElement, type ReactNode } from 'react';

export { AutoGrowTextarea } from './AutoGrowTextarea';
export { PillSelect, SelectField } from './Select';

export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">
    <Tooltip.Provider delayDuration={300}>{children}</Tooltip.Provider>
  </MotionConfig>;
}

export function ActionTooltip({ label, children }: { label: string; children: ReactElement }) {
  return <Tooltip.Root>
    <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
    <Tooltip.Portal>
      <Tooltip.Content className="action-tooltip" sideOffset={6} collisionPadding={8}>{label}</Tooltip.Content>
    </Tooltip.Portal>
  </Tooltip.Root>;
}

export function ConfirmDialog({ trigger, title, description, cancelLabel, confirmLabel, onConfirm, onCloseAutoFocus, ...root }: {
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onCloseAutoFocus?: () => void;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  return <AlertDialog.Root {...root}>
    {trigger && <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>}
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="dialog-overlay" />
      <AlertDialog.Content className="confirm-dialog" onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialog.Title>{title}</AlertDialog.Title>
        <AlertDialog.Description>{description}</AlertDialog.Description>
        <footer>
          <AlertDialog.Cancel className="ghost">{cancelLabel}</AlertDialog.Cancel>
          <AlertDialog.Action className="destructive" onClick={onConfirm}>{confirmLabel}</AlertDialog.Action>
        </footer>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>;
}

export function Disclosure({ label, children, open, onOpenChange }: {
  label: ReactNode;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = open ?? expanded;
  const reduced = useReducedMotion();
  return <Collapsible.Root open={visible} onOpenChange={next => {
    if (open === undefined) setExpanded(next);
    onOpenChange?.(next);
  }}>
    <Collapsible.Trigger className="disclosure-trigger"><ChevronRight size={14} />{label}</Collapsible.Trigger>
    <AnimatePresence initial={false}>
      {visible && <Collapsible.Content forceMount asChild>
        <motion.div className="disclosure-content" initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.16, ease: 'easeOut' }}>
          {children}
        </motion.div>
      </Collapsible.Content>}
    </AnimatePresence>
  </Collapsible.Root>;
}

export const Tabs = {
  Root: RadixTabs.Root,
  List: ({ className = '', ...props }: RadixTabs.TabsListProps) =>
    <RadixTabs.List {...props} className={`tab-list ${className}`} />,
  Trigger: RadixTabs.Trigger,
  Content: RadixTabs.Content,
};

export function SummarySkeleton() {
  return <div className="summary-skeleton" aria-hidden="true">
    <span /><span /><span /><span />
  </div>;
}
