// The one icon set for the app: Phosphor, under the names the code uses.
import { forwardRef } from 'react';
import {
  ArrowCounterClockwiseIcon as PhArrowCounterClockwise,
  ArrowDownIcon as PhArrowDown,
  ArrowLeftIcon as PhArrowLeft,
  ArrowRightIcon as PhArrowRight,
  ArrowUUpLeftIcon as PhArrowUUpLeft,
  ArrowUUpRightIcon as PhArrowUUpRight,
  EraserIcon as PhEraser,
  ArrowUpIcon as PhArrowUp,
  ArrowUpRightIcon as PhArrowUpRight,
  ArrowsClockwiseIcon as PhArrowsClockwise,
  ArrowsOutCardinalIcon as PhArrowsOutCardinal,
  ArrowsOutSimpleIcon as PhArrowsOutSimple,
  BellIcon as PhBell,
  BookOpenIcon as PhBookOpen,
  BookmarkSimpleIcon as PhBookmarkSimple,
  BooksIcon as PhBooks,
  CalculatorIcon as PhCalculator,
  CalendarDotsIcon as PhCalendarDots,
  CalendarPlusIcon as PhCalendarPlus,
  CaretDownIcon as PhCaretDown,
  CaretLeftIcon as PhCaretLeft,
  CaretRightIcon as PhCaretRight,
  CaretUpDownIcon as PhCaretUpDown,
  ChartBarIcon as PhChartBar,
  ChartLineUpIcon as PhChartLineUp,
  ChatCircleDotsIcon as PhChatCircleDots,
  CheckIcon as PhCheck,
  CheckCircleIcon as PhCheckCircle,
  ChecksIcon as PhChecks,
  CircleDashedIcon as PhCircleDashed,
  CircleNotchIcon as PhCircleNotch,
  ClipboardTextIcon as PhClipboardText,
  ClockIcon as PhClock,
  ClockCounterClockwiseIcon as PhClockCounterClockwise,
  CodeIcon as PhCode,
  CopyIcon as PhCopy,
  CornersInIcon as PhCornersIn,
  CornersOutIcon as PhCornersOut,
  DatabaseIcon as PhDatabase,
  DesktopIcon as PhDesktop,
  DotsSixIcon as PhDotsSix,
  DotsThreeIcon as PhDotsThree,
  DotsThreeVerticalIcon as PhDotsThreeVertical,
  DownloadSimpleIcon as PhDownloadSimple,
  ExamIcon as PhExam,
  EyeIcon as PhEye,
  EyeSlashIcon as PhEyeSlash,
  FileTextIcon as PhFileText,
  FlagIcon as PhFlag,
  FlameIcon as PhFlame,
  FlaskIcon as PhFlask,
  FloppyDiskIcon as PhFloppyDisk,
  FunnelIcon as PhFunnel,
  GaugeIcon as PhGauge,
  GearSixIcon as PhGearSix,
  GraduationCapIcon as PhGraduationCap,
  HardDrivesIcon as PhHardDrives,
  HighlighterIcon as PhHighlighter,
  HourglassIcon as PhHourglass,
  InfinityIcon as PhInfinity,
  LightningIcon as PhLightning,
  LinkSimpleIcon as PhLinkSimple,
  ListIcon as PhList,
  ListBulletsIcon as PhListBullets,
  ListNumbersIcon as PhListNumbers,
  LockIcon as PhLock,
  MagnifyingGlassIcon as PhMagnifyingGlass,
  MedalIcon as PhMedal,
  MinusIcon as PhMinus,
  MoonIcon as PhMoon,
  NotePencilIcon as PhNotePencil,
  PaletteIcon as PhPalette,
  PaperclipIcon as PhPaperclip,
  PauseIcon as PhPause,
  PencilSimpleIcon as PhPencilSimple,
  PencilSimpleLineIcon as PhPencilSimpleLine,
  PictureInPictureIcon as PhPictureInPicture,
  PlayIcon as PhPlay,
  PlusIcon as PhPlus,
  QuestionIcon as PhQuestion,
  QuotesIcon as PhQuotes,
  ShieldIcon as PhShield,
  ShieldCheckIcon as PhShieldCheck,
  SidebarSimpleIcon as PhSidebarSimple,
  SignOutIcon as PhSignOut,
  SlidersHorizontalIcon as PhSlidersHorizontal,
  SparkleIcon as PhSparkle,
  SquareIcon as PhSquare,
  StarIcon as PhStar,
  SunIcon as PhSun,
  TableIcon as PhTable,
  TargetIcon as PhTarget,
  TextAaIcon as PhTextAa,
  TextAlignCenterIcon as PhTextAlignCenter,
  TextAlignLeftIcon as PhTextAlignLeft,
  TextAlignRightIcon as PhTextAlignRight,
  TextBIcon as PhTextB,
  TextItalicIcon as PhTextItalic,
  TextStrikethroughIcon as PhTextStrikethrough,
  TextUnderlineIcon as PhTextUnderline,
  TimerIcon as PhTimer,
  TrashIcon as PhTrash,
  TrendDownIcon as PhTrendDown,
  TrendUpIcon as PhTrendUp,
  TrophyIcon as PhTrophy,
  UploadSimpleIcon as PhUploadSimple,
  WarningIcon as PhWarning,
  XIcon as PhX,
  XCircleIcon as PhXCircle,
} from '@phosphor-icons/react';

const icon = (Source, base = 'regular') => forwardRef(function Icon({ size = 24, fill, weight, strokeWidth, absoluteStrokeWidth, ...props }, ref) {
  return <Source ref={ref} size={size} weight={weight ?? (fill && fill !== 'none' ? 'fill' : base)} {...props} />;
});

export const AlertTriangle = icon(PhWarning);
export const AlignCenter = icon(PhTextAlignCenter);
export const AlignLeft = icon(PhTextAlignLeft);
export const AlignRight = icon(PhTextAlignRight);
export const ArrowDown = icon(PhArrowDown, 'bold');
export const ArrowLeft = icon(PhArrowLeft, 'bold');
export const ArrowRight = icon(PhArrowRight, 'bold');
export const ArrowUp = icon(PhArrowUp, 'bold');
export const ArrowUpRight = icon(PhArrowUpRight, 'bold');
export const Beaker = icon(PhFlask);
export const Bell = icon(PhBell);
export const Bold = icon(PhTextB, 'bold');
export const BookOpen = icon(PhBookOpen);
export const Bookmark = icon(PhBookmarkSimple);
export const Calculator = icon(PhCalculator);
export const Calendar = icon(PhCalendarDots);
export const CalendarDays = icon(PhCalendarPlus);
export const ChartColumn = icon(PhChartBar);
export const ChartLine = icon(PhChartLineUp);
export const Check = icon(PhCheck, 'bold');
export const CheckCheck = icon(PhChecks, 'bold');
export const CheckCircle = icon(PhCheckCircle);
export const ChevronDown = icon(PhCaretDown, 'bold');
export const ChevronLeft = icon(PhCaretLeft, 'bold');
export const ChevronRight = icon(PhCaretRight, 'bold');
export const ChevronsUpDown = icon(PhCaretUpDown, 'bold');
export const CircleDashed = icon(PhCircleDashed);
export const CircleHelp = icon(PhQuestion);
export const ClipboardCopy = icon(PhClipboardText);
export const Clock = icon(PhClock);
export const Code = icon(PhCode);
export const Copy = icon(PhCopy);
export const Database = icon(PhDatabase);
export const Download = icon(PhDownloadSimple);
export const Edit = icon(PhPencilSimple);
export const EllipsisVertical = icon(PhDotsThreeVertical, 'bold');
export const Eye = icon(PhEye);
export const EyeOff = icon(PhEyeSlash);
export const FileText = icon(PhFileText);
export const Filter = icon(PhFunnel);
export const Flag = icon(PhFlag);
export const FlaskConical = icon(PhFlask);
export const GripHorizontal = icon(PhDotsSix, 'bold');
export const Highlighter = icon(PhHighlighter);
export const History = icon(PhClockCounterClockwise);
export const Hourglass = icon(PhHourglass);
export const Italic = icon(PhTextItalic, 'bold');
export const Library = icon(PhBooks);
export const Link2 = icon(PhLinkSimple);
export const Link = icon(PhLinkSimple);
export const List = icon(PhListBullets);
export const ListOrdered = icon(PhListNumbers);
export const Loader2 = icon(PhCircleNotch, 'bold');
export const LoaderCircle = icon(PhCircleNotch, 'bold');
export const Lock = icon(PhLock);
export const LogOut = icon(PhSignOut);
export const Maximize2 = icon(PhArrowsOutSimple);
export const Maximize = icon(PhCornersOut);
export const Menu = icon(PhList);
export const MessageCircle = icon(PhChatCircleDots);
export const Minimize = icon(PhCornersIn);
export const Minus = icon(PhMinus, 'bold');
export const MoreHorizontal = icon(PhDotsThree, 'bold');
export const MoreVertical = icon(PhDotsThreeVertical, 'bold');
export const Move = icon(PhArrowsOutCardinal);
export const Palette = icon(PhPalette);
export const PanelLeftClose = icon(PhSidebarSimple);
export const PanelLeftOpen = icon(PhSidebarSimple);
export const Paperclip = icon(PhPaperclip);
export const Pause = icon(PhPause);
export const Pencil = icon(PhPencilSimple);
export const PencilLine = icon(PhPencilSimpleLine);
export const PictureInPicture2 = icon(PhPictureInPicture);
export const Play = icon(PhPlay);
export const Plus = icon(PhPlus, 'bold');
export const Quote = icon(PhQuotes);
export const RotateCcw = icon(PhArrowCounterClockwise);
export const Save = icon(PhFloppyDisk);
export const Search = icon(PhMagnifyingGlass);
export const Server = icon(PhHardDrives);
export const Settings = icon(PhGearSix);
export const Shield = icon(PhShield);
export const ShieldCheck = icon(PhShieldCheck);
export const SlidersHorizontal = icon(PhSlidersHorizontal);
export const Square = icon(PhSquare);
export const Star = icon(PhStar);
export const Strikethrough = icon(PhTextStrikethrough, 'bold');
export const Target = icon(PhTarget);
export const Trash2 = icon(PhTrash);
export const Trophy = icon(PhTrophy);
export const Type = icon(PhTextAa);
export const Underline = icon(PhTextUnderline, 'bold');
export const Undo2 = icon(PhArrowUUpLeft);
export const Upload = icon(PhUploadSimple);
export const X = icon(PhX, 'bold');
export const XCircle = icon(PhXCircle);
export const Zap = icon(PhLightning);
export const Sun = icon(PhSun);
export const Moon = icon(PhMoon);
export const Monitor = icon(PhDesktop);
export const Timer = icon(PhTimer);
export const Exam = icon(PhExam);
export const GraduationCap = icon(PhGraduationCap);
export const Flame = icon(PhFlame);
export const Medal = icon(PhMedal);
export const Gauge = icon(PhGauge);
export const Repeat = icon(PhArrowsClockwise);
export const NotePencil = icon(PhNotePencil);
export const Sparkle = icon(PhSparkle);
export const Table = icon(PhTable);
export const TrendUp = icon(PhTrendUp);
export const TrendDown = icon(PhTrendDown);
export const Infinity = icon(PhInfinity);
export const Redo2 = icon(PhArrowUUpRight);
export const Eraser = icon(PhEraser);
