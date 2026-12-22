import { useState } from 'react';
import { getThemePreference, setThemePreference } from '../../app/theme';
import { SegmentedControl } from './controls';
import { Monitor, Moon, Sun } from './icons';

const OPTIONS = [['system', 'Device', Monitor], ['light', 'Light', Sun], ['dark', 'Dark', Moon]];

/** Follow the device, or stay light or dark. */
export default function ThemeSwitch({ size, compact }) {
  const [value, setValue] = useState(getThemePreference);
  return <SegmentedControl label="Appearance" size={size} value={value} onChange={next => { setThemePreference(next); setValue(next); }}
    options={OPTIONS.map(([option, name, Icon]) => ({ value: option, title: name, label: <><Icon size={16} aria-hidden="true" /><span className={compact ? 'ps-sr' : undefined}>{name}</span></> }))} />;
}
