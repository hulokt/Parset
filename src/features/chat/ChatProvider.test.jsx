import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '../../app/routes';
import ChatProvider, { useChat } from './ChatProvider';

const auth = vi.hoisted(() => ({ user: { id: 'student-1' }, session: { access_token: 'token' } }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../lib/chat/chatAbly', () => ({
  getAblyClient: vi.fn(async () => null),
  publishTyping: vi.fn(),
  refreshAblyAuth: vi.fn(async () => {}),
  resetAblyClient: vi.fn(),
  subscribeConversation: vi.fn(async () => () => {}),
  subscribeNotifications: vi.fn(() => () => {}),
  clearTypingState: vi.fn(),
}));
vi.mock('../../lib/chat/chatApi', async original => {
  const actual = await original();
  const empty = async () => ({ conversations: [], contacts: [], direct_requests: [], group_invites: [], blocked: [], profiles: {} });
  return Object.fromEntries(Object.entries(actual).map(([name, value]) => [name, typeof value === 'function' ? vi.fn(empty) : value]));
});

function Probe() {
  const { openChat, surface } = useChat();
  const { pathname } = useLocation();
  return <><p data-testid="path">{pathname}</p><button type="button" onClick={openChat}>Open messages</button>{surface}</>;
}
const start = path => render(<MemoryRouter initialEntries={[path]}><ChatProvider><Probe /></ChatProvider></MemoryRouter>);

describe('Messages', () => {
  it('opens as a full page, then floats only after Minimise', async () => {
    start(routes.analytics);
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByText('Open messages'));
    expect(screen.getByTestId('path')).toHaveTextContent(routes.messages);
    expect(await screen.findByRole('heading', { level: 1, name: 'Messages' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Minimise' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent(routes.analytics));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
  it('stays off the test screen', () => {
    start('/quiz/1');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Messages' })).toBeNull();
  });
});
