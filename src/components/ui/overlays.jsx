import { useRef } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as RadixSelect from '@radix-ui/react-select';
import * as RadixPopover from '@radix-ui/react-popover';
import * as RadixDialog from '@radix-ui/react-dialog';
import * as RadixTooltip from '@radix-ui/react-tooltip';
import { Check, ChevronDown, X } from './icons';
import { cn } from '../../lib/utils';
import { IconButton } from './controls';

// Radix reserves the empty string for "no selection", so an "All" option needs a stand-in.
const EMPTY = '__all__';
const encode = value => value === '' || value == null ? EMPTY : String(value);

export function Select({ label, options, value, onChange, active, block, className, disabled, prefix }) {
  const current = options.find(option => encode(option.value) === encode(value));
  return <RadixSelect.Root value={encode(value)} disabled={disabled} onValueChange={next => onChange(options.find(option => encode(option.value) === next)?.value ?? '')}>
    <RadixSelect.Trigger aria-label={label} className={cn('ps-select', active && 'ps-select--active', block && 'ps-select--block', className)}>
      <span>{prefix && `${prefix}: `}<RadixSelect.Value>{current?.label ?? label}</RadixSelect.Value></span><ChevronDown aria-hidden="true" />
    </RadixSelect.Trigger>
    <RadixSelect.Portal><RadixSelect.Content position="popper" sideOffset={6} collisionPadding={12} className="ps-pop ps-pop--select"><RadixSelect.Viewport>
      {options.map(option => <RadixSelect.Item key={encode(option.value)} value={encode(option.value)} disabled={option.disabled} className="ps-item">
        <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
        <span className="ps-item__end">{option.count != null && encode(option.value) !== encode(value) ? option.count : null}<RadixSelect.ItemIndicator><Check className="ps-item__check" aria-hidden="true" /></RadixSelect.ItemIndicator></span>
      </RadixSelect.Item>)}
    </RadixSelect.Viewport></RadixSelect.Content></RadixSelect.Portal>
  </RadixSelect.Root>;
}

/** Filter button whose menu stays open while several values are picked. */
export function MultiSelect({ label, options, value, onChange, className, disabled }) {
  const names = options.filter(option => value.includes(option.value)).map(option => option.label);
  return <DropdownMenu.Root modal={false}>
    <DropdownMenu.Trigger disabled={disabled} className={cn('ps-select', value.length > 0 && 'ps-select--active', className)}><span>{names.length === 1 ? names[0] : names.length ? `${label}: ${names.length}` : label}</span><ChevronDown aria-hidden="true" /></DropdownMenu.Trigger>
    <DropdownMenu.Portal><DropdownMenu.Content align="start" sideOffset={6} collisionPadding={12} className="ps-pop">
      {options.map(option => <DropdownMenu.CheckboxItem key={option.value} className="ps-item" checked={value.includes(option.value)} onSelect={event => event.preventDefault()}
        onCheckedChange={checked => onChange(checked ? [...value, option.value] : value.filter(item => item !== option.value))}>
        {option.label}<span className="ps-item__end">{value.includes(option.value) ? <Check className="ps-item__check" aria-hidden="true" /> : option.count}</span>
      </DropdownMenu.CheckboxItem>)}
      {value.length > 0 && <><DropdownMenu.Separator className="ps-pop__sep" /><DropdownMenu.Item className="ps-item" onSelect={() => onChange([])}>Clear</DropdownMenu.Item></>}
    </DropdownMenu.Content></DropdownMenu.Portal>
  </DropdownMenu.Root>;
}

/** `trigger` must be a single element that accepts a ref. */
export function Menu({ trigger, children, align = 'end', side, className, header }) {
  return <DropdownMenu.Root modal={false}>
    <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
    <DropdownMenu.Portal><DropdownMenu.Content align={align} side={side} sideOffset={6} collisionPadding={12} className={cn('ps-pop', className)} onClick={event => event.stopPropagation()}>{header}{children}</DropdownMenu.Content></DropdownMenu.Portal>
  </DropdownMenu.Root>;
}
export function MenuItem({ icon: Icon, danger, children, onSelect, disabled, asChild }) {
  return <DropdownMenu.Item asChild={asChild} disabled={disabled} onSelect={onSelect} className={cn('ps-item', danger && 'ps-item--danger')}>{asChild ? children : <>{Icon && <Icon aria-hidden="true" />}{children}</>}</DropdownMenu.Item>;
}
export const MenuSeparator = () => <DropdownMenu.Separator className="ps-pop__sep" />;
export const MenuLabel = ({ children }) => <DropdownMenu.Label className="ps-pop__label">{children}</DropdownMenu.Label>;

export function Popover({ trigger, children, align = 'end', className, open, onOpenChange, label }) {
  return <RadixPopover.Root open={open} onOpenChange={onOpenChange}>
    <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
    <RadixPopover.Portal><RadixPopover.Content aria-label={label} align={align} sideOffset={6} collisionPadding={12} className={cn('ps-pop ps-pop--pad', className)}>{children}</RadixPopover.Content></RadixPopover.Portal>
  </RadixPopover.Root>;
}
export const PopoverClose = RadixPopover.Close;

export function Tooltip({ label, children, side = 'top', disabled }) {
  if (disabled) return children;
  return <RadixTooltip.Provider delayDuration={350}><RadixTooltip.Root>
    <RadixTooltip.Trigger asChild onFocus={event => { if (!event.currentTarget.matches(':focus-visible')) event.preventDefault(); /* focus given back after a dialog closes is not a request for the label */ }}>{children}</RadixTooltip.Trigger>
    <RadixTooltip.Portal><RadixTooltip.Content side={side} sideOffset={6} collisionPadding={8} className="ps-tip">{label}</RadixTooltip.Content></RadixTooltip.Portal>
  </RadixTooltip.Root></RadixTooltip.Provider>;
}

export function Dialog({ open, onOpenChange, title, description, children, footer, width, className, hideTitle }) {
  // Dialogs here are opened by state, not a Radix trigger, so remember what to return focus to.
  const opener = useRef(null), wasOpen = useRef(false);
  if (open && !wasOpen.current) opener.current = document.activeElement;
  wasOpen.current = open;
  return <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
    <RadixDialog.Portal><RadixDialog.Overlay className="ps-dialog__scrim" />
      <RadixDialog.Content onInteractOutside={event => { if (event.target instanceof Element && event.target.closest('.video-window')) event.preventDefault(); }} onCloseAutoFocus={event => { if (opener.current?.isConnected && opener.current !== document.body) { event.preventDefault(); opener.current.focus(); } }} className={cn('ps-dialog', className)} style={width ? { '--ps-dialog-w': `${width}px` } : undefined} {...(description ? {} : { 'aria-describedby': undefined })}>
        <header className="ps-dialog__head"><RadixDialog.Title className={hideTitle ? 'ps-sr' : 'ps-h2'}>{title}</RadixDialog.Title><RadixDialog.Close asChild><IconButton label="Close" icon={X} /></RadixDialog.Close></header>
        {description && <RadixDialog.Description className="ps-dialog__desc">{description}</RadixDialog.Description>}
        <div className="ps-dialog__body">{children}</div>
        {footer && <footer className="ps-dialog__foot">{footer}</footer>}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  </RadixDialog.Root>;
}
