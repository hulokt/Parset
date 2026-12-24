// The compose button: new message, new group, and the blocked list.
import { Ban, NotePencil, Users } from '../../components/ui/icons';
import { IconButton } from '../../components/ui/controls';
import { Menu, MenuItem, MenuSeparator } from '../../components/ui/overlays';

export default function ChatInboxAddMenu({ onDialog }) {
  return <Menu trigger={<IconButton label="New message or group" icon={NotePencil} className="chat-compose-new" />}>
    <MenuItem icon={NotePencil} onSelect={() => onDialog('new')}>New message or connection</MenuItem>
    <MenuItem icon={Users} onSelect={() => onDialog('group')}>New group</MenuItem>
    <MenuSeparator />
    <MenuItem icon={Ban} onSelect={() => onDialog('blocked')}>Blocked people</MenuItem>
  </Menu>;
}
