import * as Select from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';

type SelectProps = Omit<Select.SelectProps, 'children'> & {
  id?: string;
  'aria-label'?: string;
  placeholder?: string;
  options: readonly { value: string; label: string; disabled?: boolean }[];
};

export function SelectField({ id, 'aria-label': label, placeholder, options, variant = 'field', ...root }:
  SelectProps & { variant?: 'field' | 'pill' }) {
  return <Select.Root {...root}>
    <Select.Trigger id={id} aria-label={label} className={`select-trigger select-${variant}`}>
      <Select.Value placeholder={placeholder} />
      <Select.Icon asChild><ChevronDown size={14} /></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Content className="select-content" position="popper" sideOffset={5} collisionPadding={8} align="start">
        <Select.Viewport>
          {options.map(option => <Select.Item key={option.value} value={option.value} disabled={option.disabled}
            className="select-item">
            <Select.ItemText>{option.label}</Select.ItemText>
            <Select.ItemIndicator><Check size={15} /></Select.ItemIndicator>
          </Select.Item>)}
        </Select.Viewport>
      </Select.Content>
    </Select.Portal>
  </Select.Root>;
}

export function PillSelect(props: SelectProps) {
  return <SelectField {...props} variant="pill" />;
}
