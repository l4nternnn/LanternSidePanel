import { useImperativeHandle, useLayoutEffect, useRef, type ComponentProps } from 'react';

function resize(field: HTMLTextAreaElement) {
  // Measure wrapped text without interrupting the CSS height transition.
  const { lineHeight, paddingTop, paddingBottom } = getComputedStyle(field);
  const padding = (parseFloat(paddingTop) || 0) + (parseFloat(paddingBottom) || 0);
  const row = parseFloat(lineHeight) || 22;
  const border = field.offsetHeight - field.clientHeight;
  field.style.maxHeight = '0px';
  const height = Math.max(row + padding, Math.min(field.scrollHeight, 4 * row + padding));
  field.style.removeProperty('max-height');
  field.style.height = `${height + border}px`;
}

export function AutoGrowTextarea({ ref, className = '', onInput, ...props }: ComponentProps<'textarea'>) {
  const field = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => field.current!, []);
  useLayoutEffect(() => resize(field.current!), [props.value, props.defaultValue]);
  useLayoutEffect(() => {
    const node = field.current!;
    let width = node.clientWidth;
    const observer = new ResizeObserver(() => {
      if (node.clientWidth === width) return;
      width = node.clientWidth;
      resize(node);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <textarea {...props} ref={field} rows={1} className={`auto-grow ${className}`} onInput={event => {
    if (props.value === undefined) resize(event.currentTarget);
    onInput?.(event);
  }} />;
}
