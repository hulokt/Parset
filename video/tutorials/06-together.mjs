import { randomUUID } from 'node:crypto';
import { openRoom, people } from '../scripts/lib/world.mjs';
import { uid } from '../../docs/redesign/harness.mjs';
const category = 'Studying with friends', sam = uid(14);
const chat = (page, name) => page.locator('.chat-card', { hasText: name }).first();
/** What Leo shares is a real Parset question, drawn onto a canvas because this browser has no desktop to choose from. */
const picture = page => page.evaluate(async src => { const image = new Image(); image.src = src; await image.decode(); const canvas = document.createElement('canvas'); canvas.width = 1920; canvas.height = 1200; const paint = () => canvas.getContext('2d').drawImage(image, 0, 0, 1920, 1200); paint(); setInterval(paint, 100); navigator.mediaDevices.getDisplayMedia = async () => canvas.captureStream(10); }, '/images/homepage/screen-quiz.webp');
const line = async (page, board, points) => { const box = await board.boundingBox(); const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y]; await page.mouse.move(...at(points[0])); await page.mouse.down(); for (const point of points.slice(1)) { await page.mouse.move(...at(point), { steps: 6 }); } await page.mouse.up(); };
export default [
  {
    id: 'friends', title: 'Finding and inviting friends', category, seed: 'new', world: { people: { ...people, sam }, connected: [['maya', 'nour']] }, path: '/messages', ready: '.chat-home', poster: { line: 1, into: .74, frame: [310, 40, 1300] }, page: '/messages', open: 'Add a friend',
    description: 'Add someone by their exact username, and answer the people who add you.',
    beats: [
      { say: 'To connect with someone you know, open Messages.', do: async ({ btn, move, word }) => { await word('messages'); await move(btn('Add a friend')); } },
      { say: "Select Add a friend and enter their exact username. Parset doesn't display a public directory of accounts.", do: async ({ page, click, btn, type, word, look, scroll }) => { await click(btn('Add a friend')); await look(page.getByRole('dialog'), { most: 1.3, room: 1.04 }); const box = page.getByPlaceholder('@username'); await word('enter', 0, .6); await click(box); await type('leo', 120); void scroll; } },
      { say: 'Add a message and send the request.', do: async ({ page, click, type, btn, word }) => { await click(page.getByPlaceholder('Say who you are')); await type('Maya from chemistry', 38); await word('send'); await click(btn('Send request')); } },
      { say: 'Incoming requests appear here, where you can accept or decline them.', do: async ({ page, cut, look, click, world, word }) => { await look(null); await cut(async () => { world.requests.push({ id: randomUUID(), sender_id: sam, sender_name: 'sam', recipient_id: people.maya, status: 'pending', message: 'Hi Maya, it is Sam from the study group', created_at: new Date().toISOString() }); await page.reload(); await page.getByRole('button', { name: /request/i }).first().waitFor({ timeout: 30000 }); await page.waitForTimeout(800); }); await word('here', 0, .4); await click(page.getByRole('button', { name: /request/i }).first()); } },
      { say: 'Once connected, you can message each other or study together.', do: async ({ click, btn }) => { await click(btn('Accept')); } },
      { say: 'You can also copy your own username from the profile menu and share it with a friend.', do: async ({ page, click, btn, word }) => { await word('copy', 0, .6); await click(btn('Account menu')); await word('share', 0, .3); await click(page.getByRole('menu').getByRole('button', { name: /^Copy your username/ })); }, gap: .9 },
    ],
  },
  {
    id: 'messages', title: 'Using Messages', category, path: '/messages', ready: '.chat-card', poster: { line: 3, into: .54, frame: [400, 240, 1400] }, page: '/messages', open: 'Open Messages',
    description: 'Write, reply, send a picture of your work, and keep a chat open while you study.',
    beats: [
      { say: 'Your existing conversations appear on the left. Select one to open the chat.', do: async ({ page, click, word }) => { await word('select', 0, .4); await click(chat(page, 'leo')); } },
      { say: 'Type your message and press Enter to send it.', do: async ({ page, click, type, key }) => { await click(page.getByLabel('Message', { exact: true }).or(page.getByPlaceholder(/^Message/)).first()); await type('I got stuck on number 7. Did you?', 34); await key('Enter'); } },
      { say: 'To respond to a specific message, hover over it and select Reply.', do: async ({ page, move, click, word }) => { const message = page.locator('.chat-msg', { hasText: 'Want to do them together?' }).first(); await word('hover', 0, .4); await move(message, [.4, .6]); await word('select', 0, .3); await click(message.getByRole('button', { name: 'Reply', exact: true })); } },
      { say: "Use the attachment button to share a supported file, such as a picture of a problem you're working on.", do: async ({ page, move, key, word, look }) => { await key('Escape'); await word('attach'); await look([570, 480, 690, 230], { most: 1.5 }); await move(page.getByRole('button', { name: /^Attach/ })); } },
      { say: 'Create a group chat for your study group.', do: async ({ click, btn, look, word, item }) => { await look(null); await click(btn('New message or group')); await word('group'); await click(item('New group')); } },
      { say: 'You can also minimize the chat to keep it accessible while working elsewhere in Parset.', do: async ({ page, cut, click, btn, rail, word }) => { await cut(async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (!await page.locator('.chat-thread__head').count()) await chat(page, 'leo').click(); }); await word('minimize', 0, .5); await click(btn('Open in a small window')); await word('elsewhere', 0, .8); await click(rail('Question Bank')); }, gap: 1 },
    ],
  },
  {
    id: 'calls', title: 'Calling a friend and sharing your screen', category, path: '/messages', ready: '.chat-card', poster: { line: 1, into: .76, frame: [400, 215, 1440] }, page: '/messages', open: 'Open Messages',
    before: async world => { const leo = await world.open('leo', '/messages', { width: 1280, height: 720 }); await leo.locator('.chat-card').first().waitFor({ timeout: 40000 }); await chat(leo, 'maya').click(); await picture(leo); return { leo }; },
    description: 'Talk inside Parset, show what you are working on, and keep studying during the call.',
    beats: [
      { say: 'To start a voice call with a friend, open their conversation and select Call.', do: async ({ page, click, btn, word, leo }) => { await word('open', 0, .4); await click(chat(page, 'leo')); await word('call', 0, .3); await click(btn('Call')); leo.getByRole('button', { name: 'Answer', exact: true }).click({ timeout: 15000 }).catch(() => {}); } },
      { say: "Once they accept the call, you'll be connected.", do: async ({ page }) => { await page.locator('.call-stage time').waitFor(); } },
      { say: 'Use the microphone control to mute or unmute yourself without leaving the call.', do: async ({ page, click, btn, word, look }) => { await look([400, 560, 560, 150], { most: 1.6 }); await click(btn('Turn microphone off')); await word('unmute'); await click(btn('Turn microphone on')); await look(null); void page; } },
      { say: "To share your screen, select Share your screen and choose the tab or window you want to show. Check what you're sharing first.", do: async ({ page, move, btn, word, leo }) => { await move(btn('Share your screen')); await word('choose', 0, 1.2); await leo.getByRole('button', { name: 'Share your screen', exact: true }).click(); await page.waitForFunction(() => document.querySelector('.call-screen video')?.videoWidth > 0, null, { timeout: 15000 }); } },
      { say: 'Minimize the call if you want to keep working on another page.', do: async ({ click, btn, rail, word }) => { await word('minimize', 0, .5); await click(btn('Minimize call')); await word('working', 0, .4); await click(rail('Analytics')); } },
      { say: "Expand it whenever you need the controls, and select End call when you're finished.", do: async ({ page, click, btn, word }) => { await click(btn('Open the call')); await word('select', 0, .4); await click(btn('End call')); await page.locator('.call-stage').waitFor({ state: 'detached' }); }, gap: .9 },
    ],
  },
  {
    id: 'study-together', title: 'Creating and joining a Study Together session', category, path: '/study-together', ready: 'h2', poster: { line: 1, into: .60, frame: [420, 60, 1360] }, page: '/study-together', open: 'Open a room',
    before: async world => { const leo = await world.open('leo', '/today', { width: 1280, height: 720 }); await leo.locator('.hero').waitFor({ timeout: 40000 }); return { leo }; },
    description: 'Open a room, invite people, and join one when somebody invites you.',
    beats: [
      { say: 'Study Together lets you practice questions in a private room with friends.', do: async ({ move, word }) => { await word('friends'); await move([420, 230]); } },
      { say: 'Choose your participants and the topics you want to practice.', do: async ({ click, btn, choose, word }) => { await click(btn('@leo')); await word('topics', 0, .4); await choose('Topic', 'Information and Ideas'); } },
      { say: "Create the room to send invitations to the friends you've selected.", do: async ({ page, click, btn, leo }) => { await click(btn('Open the room')); await page.locator('.lobby').waitFor(); void (async () => { await leo.getByRole('button', { name: 'Join', exact: true }).first().click({ timeout: 20000 }); await leo.getByRole('button', { name: 'I am ready', exact: true }).click(); })().catch(() => {}); } },
      { say: "The lobby shows who has joined and who's ready. You can use chat or join voice while you wait.", do: async ({ page, move, word, btn }) => { await page.getByText('Everyone is ready.').waitFor({ timeout: 20000 }); await word('ready'); await move([430, 320]); await word('chat'); await move([1080, 640]); await word('voice'); await move(btn('Start a call')); } },
      { say: "When everyone's ready, select Start.", do: async ({ page, click, btn, word }) => { await word('select', 0, .4); await click(btn('Start')); await page.locator('.exam-answers').first().waitFor({ timeout: 20000 }); }, gap: .9 },
      { say: 'If a friend invites you to their room, select Join on the invitation to enter.', do: async ({ page, cut, leo, click, word }) => { await cut(async () => { await leo.goto(new URL('/study-together', leo.url()).href); await leo.getByRole('button', { name: '@maya', exact: true }).click({ timeout: 20000 }); await page.goto(new URL('/today', page.url()).href); await page.locator('.hero').waitFor(); await page.waitForTimeout(900); await leo.getByRole('button', { name: 'Open the room', exact: true }).click(); await page.getByRole('button', { name: 'Join', exact: true }).first().waitFor({ timeout: 20000 }); }); await word('select', 0, .4); await click(page.getByRole('button', { name: 'Join', exact: true }).first()); }, gap: 1 },
    ],
  },
  {
    id: 'solving-together', title: 'Solving questions collaboratively', category, before: async world => { const room = await openRoom(world); return { path: room.path, room }; }, ready: '.exam-answers', poster: { line: 3, into: .55, frame: [560, 160, 1340] }, page: '/study-together', open: 'Open a room',
    description: 'Pick your own answer, see what your friends picked, and reveal it together.',
    beats: [
      { say: 'In Solve together mode, everyone works on the same question.', do: async ({ move, word }) => { await word('same'); await move([230, 380]); } },
      { say: "Your own choice is marked as selected. When shared picks are visible, friends' choices are labeled with their names and colors.", do: async ({ page, click, room, word, look, move }) => { await click(page.locator('.study-answer').nth(room.right), [.4, .5]); await word('friends', 0, .6); await look([450, 240, 390, 420], { most: 1.5 }); await move(page.locator('.study-answer').nth((room.right + 1) % 4), [.6, .5]); } },
      { say: 'If your answers differ, use the chat or call to discuss how you approached the question.', do: async ({ page, look, click, type, key, word }) => { await look(null); await word('use', 0, .8); await click(page.getByLabel('Write a message')); await type('Look at the last sentence again', 34); await key('Enter'); } },
      { say: "Once you're ready, reveal the answer to the group.", do: async ({ click, btn, word, look }) => { await word('reveal', 0, .5); await click(btn('Reveal answers')); await look([440, 120, 410, 600], { most: 1.25, room: 1.02 }); } },
      { say: 'Read through the explanation together before moving on.', do: async ({ page, scroll, look }) => { await look(null); await scroll(page.locator('.quiz-explanation-panel__title:visible, .exam-answers ~ * h2:visible, h2:has-text("Explanation"):visible').first(), 1000); } },
      { say: 'Continue to the next question. When the session ends, you can review the recap.', do: async ({ click, btn }) => { await click(btn('Next question')); }, gap: 1 },
    ],
  },
  {
    id: 'whiteboard-notes', title: 'Using the shared whiteboard and notes', category, before: async world => { const room = await openRoom(world, { topic: 'Algebra', picks: false }); await room.leo.getByRole('button', { name: 'Board', exact: true }).click(); return { path: room.path, room }; }, ready: '.exam-answers', poster: { line: 4, into: .43, frame: [560, 60, 1300] }, page: '/study-together', open: 'Open a room',
    description: 'Draw on the same board, and write one page of notes that everyone keeps.',
    beats: [
      { say: "Open Board from the room's side panel to sketch out your work next to the question.", do: async ({ click, btn, word }) => { await word('open', 0, .4); await click(btn('Board')); } },
      { say: 'You can see drawings from the other participants as they work.', do: async ({ page, look, room, drag, word }) => { await look([850, 100, 360, 620], { most: 1.3, room: 1.02 }); const board = page.getByRole('img', { name: 'Shared whiteboard' }), box = await board.boundingBox(); await drag([box.x + box.width * .15, box.y + box.height * .7], [box.x + box.width * .85, box.y + box.height * .7]); await word('see', 0, .3); await line(room.leo, room.leo.getByRole('img', { name: 'Shared whiteboard' }), [[.2, .66], [.4, .5], [.6, .38], [.8, .2]]); } },
      { say: 'Use the available drawing tools, shapes, and text, and choose a color for your work.', do: async ({ page, move, btn, word, click, key }) => { await move(btn('Pen')); await word('shape'); await move(btn('Shapes')); await word('text'); await move(btn('Text')); await word('color', 0, .3); await click(btn('Color and thickness')); await page.waitForTimeout(700); await key('Escape'); } },
      { say: 'Use the eraser or undo controls to correct a drawing.', do: async ({ page, move, word }) => { await word('eraser'); await move(page.getByRole('button', { name: /^Eraser/ })); await word('undo'); await move(page.getByRole('button', { name: 'Undo', exact: true })); } },
      { say: 'Expand the whiteboard for more space and collapse it when you want to return to the question.', do: async ({ click, btn, look, word }) => { await look(null); await word('expand', 0, .3); await click(btn('Larger board')); await word('collapse', 0, .3); await click(btn('Smaller board')); } },
      { say: 'The Notes tab is where you can write down useful formulas or methods together.', do: async ({ page, click, btn, type, word }) => { await click(btn('Notes')); await click(page.locator('.room-notepad__start')); await word('write', 0, .6); await type('Slope first, then plug in the point', 38); } },
      { say: "Check the room's notes again after you finish the session.", do: async ({ look }) => { await look([850, 100, 360, 330], { most: 1.6 }); }, gap: .7 },
    ],
  },
  {
    id: 'room-settings', title: 'Configuring collaborative sessions', category, path: '/study-together', ready: 'h2', poster: { line: 4, into: .86, frame: [440, 330, 1300] }, page: '/study-together', open: 'Open a room',
    description: 'Work side by side or race, choose exact questions, and decide what everyone can see.',
    beats: [
      { say: 'Choose Solve together to work through the same question with everyone in the room.', do: async ({ page, move, word }) => { await word('solve'); await move(page.getByRole('radio', { name: 'Solve together' })); } },
      { say: 'Race the clock gives participants the same questions but lets them work independently and compare results afterward.', do: async ({ page, click, word }) => { await word('race', 0, .5); await click(page.getByRole('radio', { name: 'Race the clock' })); await word('compare', 0, .3); await click(page.getByRole('radio', { name: 'Solve together' })); } },
      { say: 'Choose the topic, difficulty, question count, and timing options for your session.', do: async ({ page, choose, click, word }) => { await choose('Topic', 'Algebra'); await word('difficulty', 0, .2); await click(page.getByRole('radio', { name: 'Medium' })); await word('question', 0, .2); await click(page.getByText('5', { exact: true }).first()); } },
      { say: 'Open the advanced options to choose specific skills or schedule a session for later.', do: async ({ page, click, btn, word, key }) => { await word('specific', 0, .4); await click(btn(/^Choose exact skills/)); await page.getByRole('dialog').waitFor(); await word('later'); void key; } },
      { say: "In the room settings, you can also control when participants see each other's answers, including hiding picks until everyone has chosen.", do: async ({ page, key, cut, click, btn, word, scroll, choose }) => { await cut(async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); await btn('@leo').click(); await btn('Open the room').click(); await page.locator('.lobby').waitFor(); await page.waitForTimeout(900); }); void key; const more = page.locator('.lobby__more button').first(); await scroll(more, 800); await click(more); await scroll(page.getByRole('combobox', { name: 'Show each other’s answers' }), 600); await word('hiding', 0, .3); await choose('Show each other’s answers', 'Once everyone has chosen'); } },
      { say: "If you're the host, check the room settings for options you can adjust during a session.", do: async ({ page, move, word }) => { await word('host'); await move(page.getByText('Live cursors').first()); }, gap: .8 },
    ],
  },
];
