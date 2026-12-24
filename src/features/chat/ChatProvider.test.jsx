import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '../../app/routes';
import * as api from '../../lib/chat/chatApi';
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

    fireEvent.click(screen.getByRole('button', { name: 'Open in a small window' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent(routes.analytics));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
  it('stays off the test screen', () => {
    start('/quiz/1');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Messages' })).toBeNull();
  });
  it('keeps a message that failed to send and sends it again on request', async () => {
    const members = [{ user_id: 'student-1', status: 'active' }, { user_id: 'peer', status: 'active' }];
    const conversation = { id: 'c1', type: 'direct', members, unread_count: 0, updated_at: new Date().toISOString() };
    const profiles = { peer: { user_id: 'peer', label: 'Maya Chen' } };
    api.chatFetchBootstrap.mockResolvedValueOnce({ conversations: [conversation], profiles });
    api.chatFetchConversation.mockResolvedValueOnce({ conversation, members, messages: [], profiles, peer_id: 'peer', block_status: 'none' });
    api.chatSendMessage.mockRejectedValueOnce(new Error('Offline')).mockImplementationOnce(async (id, body, clientId) => ({ message: { id: 'm1', conversation_id: id, sender_id: 'student-1', body, client_id: clientId, created_at: new Date().toISOString() } }));
    start(routes.messages);
    fireEvent.click((await screen.findAllByText('Maya Chen'))[0]);
    const box = await screen.findByRole('textbox', { name: 'Message' });
    await screen.findByText(/start of your chat/);
    fireEvent.change(box, { target: { value: 'Hello' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(box).toHaveValue('');
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Sent')).toBeInTheDocument();
    expect(screen.getAllByText('Hello')).toHaveLength(1);
    expect(api.chatSendMessage.mock.calls[0][2]).toBe(api.chatSendMessage.mock.calls[1][2]);
  });
});
