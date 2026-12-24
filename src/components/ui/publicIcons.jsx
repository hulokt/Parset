// The icons used on public pages, kept apart so those pages do not download the app's whole set.
// Everything inside the app imports from icons.jsx, which includes these.
import { forwardRef } from 'react';
import {
  ArrowLeftIcon as PhArrowLeft,
  ArrowRightIcon as PhArrowRight,
  ArrowUUpLeftIcon as PhArrowUUpLeft,
  ArrowUpRightIcon as PhArrowUpRight,
  BellIcon as PhBell,
  BookmarkSimpleIcon as PhBookmarkSimple,
  CaretDownIcon as PhCaretDown,
  CheckIcon as PhCheck,
  CircleNotchIcon as PhCircleNotch,
  EyeIcon as PhEye,
  EyeSlashIcon as PhEyeSlash,
  ListIcon as PhList,
  MagnifyingGlassIcon as PhMagnifyingGlass,
  MinusIcon as PhMinus,
  PauseIcon as PhPause,
  PencilSimpleIcon as PhPencilSimple,
  PlayIcon as PhPlay,
  PlusIcon as PhPlus,
  StarIcon as PhStar,
  WarningIcon as PhWarning,
  XIcon as PhX,
} from '@phosphor-icons/react';

export const icon = (Source, base = 'regular') => forwardRef(function Icon({ size = 24, fill, weight, strokeWidth, absoluteStrokeWidth, ...props }, ref) {
  return <Source ref={ref} size={size} weight={weight ?? (fill && fill !== 'none' ? 'fill' : base)} {...props} />;
});

export const AlertTriangle = icon(PhWarning);
export const ArrowLeft = icon(PhArrowLeft, 'bold');
export const ArrowRight = icon(PhArrowRight, 'bold');
export const ArrowUpRight = icon(PhArrowUpRight, 'bold');
export const Bell = icon(PhBell);
export const Bookmark = icon(PhBookmarkSimple);
export const Check = icon(PhCheck, 'bold');
export const ChevronDown = icon(PhCaretDown, 'bold');
export const Eye = icon(PhEye);
export const EyeOff = icon(PhEyeSlash);
export const LoaderCircle = icon(PhCircleNotch, 'bold');
export const Menu = icon(PhList);
export const Minus = icon(PhMinus, 'bold');
export const Pause = icon(PhPause);
export const Pencil = icon(PhPencilSimple);
export const Play = icon(PhPlay);
export const Plus = icon(PhPlus, 'bold');
export const Search = icon(PhMagnifyingGlass);
export const Star = icon(PhStar);
export const Undo2 = icon(PhArrowUUpLeft);
export const X = icon(PhX, 'bold');
