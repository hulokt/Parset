// Only what the player needs, so public pages do not download the app's whole icon set.
import { ArrowClockwiseIcon, ClosedCaptioningIcon, CornersInIcon, CornersOutIcon, SidebarSimpleIcon, SpeakerHighIcon, SpeakerXIcon } from '@phosphor-icons/react';
import { icon } from '../../components/ui/publicIcons';
export const ReplayIcon = icon(ArrowClockwiseIcon, 'bold'), CaptionsIcon = icon(ClosedCaptioningIcon), FullIcon = icon(CornersOutIcon, 'bold'), LeaveFullIcon = icon(CornersInIcon, 'bold'), SoundIcon = icon(SpeakerHighIcon, 'fill'), MutedIcon = icon(SpeakerXIcon, 'fill'), LibraryIcon = icon(SidebarSimpleIcon);
