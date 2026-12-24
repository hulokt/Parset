import { brand } from '../branding/brand.js';
/**
 * Privacy Policy — rendered only on /privacy-policy
 */

export const PRIVACY_LAST_UPDATED = 'December 22, 2026';

/** @typedef {{ type?: 'p'|'ul'|'h4'|'contact', text?: string, items?: string[] }} PrivacyBlock */

/** @type {{ title: string, blocks: PrivacyBlock[] }[]} */
export const PRIVACY_SECTIONS = [
  {
    title: 'Optional Google Calendar connection',
    blocks: [
      { type: 'p', text: 'If you connect Google Calendar, Parset uses the permissions you grant to list calendars, display events for the dates you view, and create or edit events when you explicitly choose a Google destination. You can limit which calendars are displayed or show busy blocks instead of event titles.' },
      { type: 'p', text: 'Parset keeps encrypted Google credentials on its servers and stores your calendar preferences and the identifiers needed to update synchronized study events. Google event details and daily Parset notes are kept separate. Parset does not use Google Calendar data for advertising, model training, or AI coaching.' },
      { type: 'p', text: 'Disconnecting removes the saved connection and synchronization links from Parset and attempts to revoke Google access. Events already created in Google Calendar remain there. You can also remove access through your Google Account settings.' },
    ],
  },
  {
    title: 'Study plans, SAT scores and studying with others',
    blocks: [
      { type: 'p', text: 'If you make a study plan, Parset saves your test date, goal, study days and the sessions created from them. If you add a score report, the file is read in your browser and is not uploaded or stored by Parset. Only the scores and topic results you confirm are saved, and you can delete them at any time.' },
      { type: 'p', text: 'Other people can find you only by entering your exact username or your exact email address. Parset does not show your email address to other people and does not tell someone whether an email address belongs to an account.' },
      { type: 'p', text: 'In a study room, the other people in the room see your username, whether you are there, and how many questions you have answered. They do not see your answers during independent practice, and they see your score only if you choose to share it. When you work through questions together, everyone sees how many people chose each answer once it is shown. In a small room that can reveal what each person chose. Notes you write in a room are visible to the people in it.' },
      { type: 'p', text: 'When you report someone, Parset saves your report and a copy of the message or note you reported so that an administrator can review it.' },
    ],
  },
  {
    title: '1. Introduction',
    blocks: [
      {
        type: 'p',
        text:
          'This Privacy Policy explains how Parset collects, uses, stores, shares and protects information when you use our website, software, dashboards, quiz tools, analytics, AI features, video explanation features and related services.',
      },
      {
        type: 'p',
        text:
          'By using Parset, you agree to the collection and use of information described in this Privacy Policy. If you do not agree, do not use the service.',
      },
    ],
  },
  {
    title: '2. Who we are',
    blocks: [
      {
        type: 'p',
        text:
          'Parset is a free SAT preparation and study platform. It helps users log questions, practice with quizzes, review explanations, track performance and view study analytics.',
      },
      { type: 'contact', text: 'Privacy inbox:', email: brand.emails.privacy },
      { type: 'p', text: 'Location: Florida, United States' },
    ],
  },
  {
    title: '3. Age requirements',
    blocks: [
      { type: 'p', text: 'Parset is not intended for children under 13.' },
      { type: 'p', text: 'If you are under 13, you may not create an account or use Parset.' },
      {
        type: 'p',
        text:
          'If we learn that we collected personal information from a child under 13 without proper consent, we will take reasonable steps to delete that information.',
      },
      {
        type: 'p',
        text:
          'If you are a parent or guardian and believe a child under 13 provided personal information to Parset, contact us about your privacy concern.',
      },
      {
        type: 'p',
        text:
          'If you are under 18, you should use Parset only with permission from a parent or legal guardian.',
      },
    ],
  },
  {
    title: '4. Information we collect',
    blocks: [
      {
        type: 'p',
        text:
          'We may collect information you provide directly, information created through your use of the service and information collected automatically by our systems or service providers.',
      },
      { type: 'h4', text: '4.1 Account information' },
      {
        type: 'ul',
        items: [
          'Name or display name.',
          'Email address.',
          'Password or authentication information.',
          'Account settings.',
          'Login method.',
          'Communication preferences.',
        ],
      },
      { type: 'h4', text: '4.2 Study and quiz information' },
      {
        type: 'ul',
        items: [
          'Questions you add, import or save.',
          'Question IDs.',
          'Answer choices.',
          'Correct answers.',
          'Text explanations.',
          'Video explanation URLs.',
          'Quiz attempts.',
          'Quiz results.',
          'Score history.',
          'Accuracy data.',
          'Time spent on questions or quizzes.',
          'Weak areas and performance analytics.',
          'Study plans or generated practice sets.',
          'Notes, tags, filters or question categories.',
        ],
      },
      { type: 'h4', text: '4.3 User content' },
      {
        type: 'p',
        text:
          'We may collect content you upload, paste, type or generate inside Parset, including passages, images, answer choices, explanations and other study material.',
      },
      {
        type: 'p',
        text:
          'You are responsible for making sure you have the right to upload or use that content.',
      },
      { type: 'h4', text: '4.4 AI-related information' },
      {
        type: 'p',
        text:
          'If Parset uses AI features, we may process prompts, quiz data, answers, explanations, performance data and related context to generate study insights, explanations, recommendations or analytics.',
      },
      {
        type: 'p',
        text:
          'AI outputs may also be stored if needed to show you results, improve your experience or maintain your quiz history.',
      },
      { type: 'h4', text: '4.5 Technical and device information' },
      {
        type: 'ul',
        items: [
          'IP address.',
          'Browser type.',
          'Device type.',
          'Operating system.',
          'Approximate location based on IP address.',
          'Pages visited.',
          'Features used.',
          'Log data.',
          'Error reports.',
          'Performance data.',
          'Date and time of access.',
          'Referring pages.',
          'Session activity.',
        ],
      },
      { type: 'h4', text: '4.6 Cookies and local storage' },
      {
        type: 'p',
        text: 'We may use cookies, local storage and similar technologies to:',
      },
      {
        type: 'ul',
        items: [
          'Keep you signed in.',
          'Remember preferences.',
          'Secure your account.',
          'Understand usage.',
          'Improve performance.',
          'Detect abuse.',
          'Support analytics.',
        ],
      },
      {
        type: 'p',
        text:
          'You can control cookies through your browser settings, but some parts of Parset may not work correctly if cookies are disabled.',
      },
    ],
  },
  {
    title: '5. How we use information',
    blocks: [
      {
        type: 'p',
        text: 'We may use information to:',
      },
      {
        type: 'ul',
        items: [
          'Provide and operate Parset.',
          'Create and manage accounts.',
          'Save your questions, quizzes, results and analytics.',
          'Generate practice quizzes.',
          'Show performance dashboards.',
          'Provide AI-powered explanations or insights.',
          'Display video explanation links.',
          'Improve the service.',
          'Fix bugs and technical issues.',
          'Monitor security.',
          'Prevent fraud, abuse and unauthorized access.',
          'Enforce our Terms of Service.',
          'Communicate with you about your account or the service.',
          'Respond to support requests.',
          'Comply with legal obligations.',
          'Protect our rights, users and the public.',
        ],
      },
    ],
  },
  {
    title: '6. Legal bases for processing',
    blocks: [
      {
        type: 'p',
        text: 'Where required by law, we rely on one or more legal bases to process personal information, including:',
      },
      {
        type: 'ul',
        items: [
          'Providing the service you requested.',
          'Your consent.',
          'Our legitimate interests in operating, securing and improving Parset.',
          'Compliance with legal obligations.',
          'Protection of rights, safety and security.',
        ],
      },
    ],
  },
  {
    title: '7. How we share information',
    blocks: [
      { type: 'p', text: 'We do not sell your personal information.' },
      {
        type: 'p',
        text: 'We may share information in the following situations.',
      },
      { type: 'h4', text: '7.1 Service providers' },
      {
        type: 'p',
        text:
          'We may share information with service providers that help us operate Parset, such as:',
      },
      {
        type: 'ul',
        items: [
          'Hosting providers.',
          'Database providers.',
          'Authentication providers.',
          'Email providers.',
          'Analytics providers.',
          'AI model providers.',
          'Security and monitoring tools.',
          'Customer support tools.',
        ],
      },
      {
        type: 'p',
        text:
          'These providers may process information only as needed to provide services to us, subject to their own legal obligations and agreements.',
      },
      { type: 'h4', text: '7.2 Third-party video services' },
      {
        type: 'p',
        text:
          'Parset may show links, previews or embedded players for third-party video explanations, including YouTube.',
      },
      {
        type: 'p',
        text:
          'When you click or watch a third-party video, the third-party provider may collect information under its own privacy policy. Parset does not control those third-party privacy practices.',
      },
      { type: 'h4', text: '7.3 Legal and safety reasons' },
      {
        type: 'p',
        text: 'We may disclose information if we believe it is necessary to:',
      },
      {
        type: 'ul',
        items: [
          'Comply with law, legal process or government requests.',
          'Enforce our Terms of Service.',
          'Investigate abuse or security issues.',
          'Protect the rights, safety or property of Parset, users or others.',
          'Prevent fraud, spam or harmful activity.',
        ],
      },
      { type: 'h4', text: '7.4 Business transfers' },
      {
        type: 'p',
        text:
          'If Parset is involved in a merger, acquisition, financing, reorganization, sale of assets or similar transaction, information may be transferred as part of that transaction.',
      },
    ],
  },
  {
    title: '8. AI providers and model processing',
    blocks: [
      {
        type: 'p',
        text:
          'If Parset uses external AI providers, your prompts, quiz data, question content, explanations and performance context may be sent to those providers to generate results.',
      },
      {
        type: 'p',
        text:
          'We try to limit the data sent to what is needed for the feature. Do not enter highly sensitive personal information into AI prompts or question fields.',
      },
      {
        type: 'p',
        text:
          'AI providers may process data according to their own terms, privacy policies and data-processing commitments.',
      },
    ],
  },
  {
    title: '9. Data retention',
    blocks: [
      {
        type: 'p',
        text:
          'We keep personal information for as long as reasonably needed to provide Parset, maintain your account, show your quiz history, comply with legal obligations, resolve disputes, enforce agreements and protect the service.',
      },
      {
        type: 'p',
        text:
          'If you delete your account or request deletion, we will take reasonable steps to delete or anonymize personal information linked to your account, unless we need to keep certain information for legal, security, backup, fraud-prevention or legitimate operational reasons.',
      },
      {
        type: 'p',
        text:
          'Backups and logs may retain limited information for a period of time before deletion through normal retention cycles.',
      },
    ],
  },
  {
    title: '10. Data security',
    blocks: [
      {
        type: 'p',
        text:
          'We use reasonable technical and organizational measures designed to protect personal information. These may include access controls, encryption in transit, database security rules, authentication controls, monitoring and limited access to sensitive systems.',
      },
      {
        type: 'p',
        text:
          'No method of transmission or storage is completely secure. We cannot guarantee absolute security.',
      },
      {
        type: 'p',
        text:
          'You are responsible for protecting your account password and using secure devices.',
      },
    ],
  },
  {
    title: '11. Your privacy choices',
    blocks: [
      {
        type: 'p',
        text: 'Depending on where you live, you may have rights to:',
      },
      {
        type: 'ul',
        items: [
          'Access your personal information.',
          'Correct inaccurate information.',
          'Delete personal information.',
          'Export or receive a copy of your information.',
          'Object to certain processing.',
          'Restrict certain processing.',
          'Withdraw consent where processing is based on consent.',
          'Opt out of certain sharing or targeted advertising if applicable.',
        ],
      },
      {
        type: 'p',
        text:
          'To make a request, contact Parset. We may need to verify your identity before fulfilling the request.',
      },
    ],
  },
  {
    title: '12. Account deletion',
    blocks: [
      {
        type: 'p',
        text:
          'You may request account deletion by contacting us or using any account deletion feature available in Parset.',
      },
      {
        type: 'p',
        text:
          'Deleting your account may permanently remove your quizzes, analytics, saved questions and study history from active systems.',
      },
      {
        type: 'p',
        text:
          'Some information may remain temporarily in backups, logs or security records.',
      },
    ],
  },
  {
    title: '13. Email communications',
    blocks: [
      {
        type: 'p',
        text:
          'We may send you service-related emails, such as account verification, password reset, security alerts, important updates or changes to our policies.',
      },
      {
        type: 'p',
        text:
          'If we send optional marketing or product update emails, you may opt out using the unsubscribe link or by contacting us.',
      },
      {
        type: 'p',
        text:
          'You may still receive important account or security emails even if you opt out of optional communications.',
      },
    ],
  },
  {
    title: '14. Cookies, analytics and tracking',
    blocks: [
      {
        type: 'p',
        text:
          'We may use analytics tools to understand how users interact with Parset, improve features and fix issues.',
      },
      {
        type: 'p',
        text:
          'Analytics may collect device information, page views, clicks, session events and approximate location based on IP address.',
      },
      {
        type: 'p',
        text:
          'We do not allow analytics tools to intentionally collect your password or private account credentials.',
      },
      {
        type: 'p',
        text:
          'Your browser may offer controls for cookies and tracking technologies. Some browsers send Do Not Track signals, but there is no single accepted standard for how websites must respond. If we support a specific opt-out tool or Global Privacy Control signal in the future, we will update this policy.',
      },
    ],
  },
  {
    title: '15. California privacy notice',
    blocks: [
      {
        type: 'p',
        text:
          'If California privacy laws apply to your information, you may have rights to know, access, correct, delete and receive information about certain uses and disclosures of personal information.',
      },
      {
        type: 'p',
        text: 'Categories of personal information we may collect include:',
      },
      {
        type: 'ul',
        items: [
          'Identifiers, such as name, email address and account ID.',
          'Internet or electronic network activity, such as log data, device data and usage data.',
          'Education-related study data that you choose to provide inside the service.',
          'User-generated content, such as questions, explanations, notes and uploaded material.',
          'Inferences, such as performance analytics, weak areas and study recommendations.',
        ],
      },
      {
        type: 'p',
        text:
          'We use these categories for the purposes described in this Privacy Policy.',
      },
      {
        type: 'p',
        text:
          'We do not sell personal information. We do not knowingly sell or share personal information of users under 16.',
      },
      {
        type: 'p',
        text:
          'To exercise California privacy rights, contact Parset.',
      },
    ],
  },
  {
    title: '16. International users',
    blocks: [
      {
        type: 'p',
        text:
          'Parset is operated from the United States. If you access Parset from outside the United States, your information may be processed and stored in the United States or other countries where our service providers operate.',
      },
      {
        type: 'p',
        text:
          'Privacy laws in those countries may be different from the laws in your country.',
      },
    ],
  },
  {
    title: '17. School use',
    blocks: [
      {
        type: 'p',
        text:
          'Parset is primarily intended for individual student use unless we enter into a separate written agreement with a school, teacher or organization.',
      },
      {
        type: 'p',
        text:
          'If a school, teacher or organization asks students to use Parset, that organization is responsible for making sure it has any notices, permissions or consents required by law.',
      },
    ],
  },
  {
    title: '18. Sensitive information',
    blocks: [
      {
        type: 'p',
        text:
          'Parset is not designed to collect sensitive personal information such as Social Security numbers, government ID numbers, financial account numbers, medical records or precise location.',
      },
      {
        type: 'p',
        text: 'Do not upload sensitive personal information into Parset.',
      },
    ],
  },
  {
    title: '19. User content visibility',
    blocks: [
      {
        type: 'p',
        text:
          'Your questions, answers, explanations, quizzes and analytics are generally intended for your own account unless Parset provides a sharing feature or you choose to share information.',
      },
      {
        type: 'p',
        text:
          'We may access user content when needed to provide support, fix bugs, maintain safety, investigate abuse, comply with law or operate the service.',
      },
    ],
  },
  {
    title: '20. Third-party links',
    blocks: [
      {
        type: 'p',
        text:
          'Parset may contain links to third-party websites, videos or services. We are not responsible for the privacy practices, content or security of third-party services.',
      },
      {
        type: 'p',
        text:
          'You should review the privacy policies of any third-party services you use.',
      },
    ],
  },
  {
    title: '21. Changes to this Privacy Policy',
    blocks: [
      {
        type: 'p',
        text:
          'We may update this Privacy Policy from time to time. If we make material changes, we may notify you by email, through the service or by posting the updated policy.',
      },
      {
        type: 'p',
        text:
          'The updated policy will be effective when posted unless stated otherwise.',
      },
    ],
  },
  {
    title: '22. Contact us',
    blocks: [
      { type: 'contact', text: 'Email privacy questions and requests to', email: brand.emails.privacy },
      { type: 'p', text: 'Location: Florida, United States' },
    ],
  },
];
