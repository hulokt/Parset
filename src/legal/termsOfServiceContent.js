/**
 * Terms of Service body — rendered only on /terms (Admin does not import this).
 * Plain structures → LegalArticle renders them.
 */

export const TERMS_LAST_UPDATED = 'May 10, 2026';

/** @typedef {{ type?: 'p'|'ul'|'ol', text?: string, items?: string[] }} LegalBlock */

/** @type {{ title: string, blocks: LegalBlock[] }[]} */
export const TERMS_SECTIONS = [
  {
    title: '1. Acceptance of these Terms',
    blocks: [
      {
        type: 'p',
        text:
          'These Terms of Service govern your access to and use of Pesco, including our website, software, dashboards, quiz tools, question logging tools, analytics, AI features, video explanation features and related services.',
      },
      {
        type: 'p',
        text:
          'By creating an account, visiting the website or using any part of Pesco, you agree to these Terms. If you are under 18, you confirm that your parent or legal guardian has reviewed and agreed to these Terms with you. If you do not agree, you may not use Pesco.',
      },
      {
        type: 'p',
        text:
          'We may update these Terms from time to time. If we make material changes, we may notify you by email, through the service or by posting an updated version. Your continued use of Pesco after the updated Terms take effect means you accept the updated Terms.',
      },
    ],
  },
  {
    title: '2. Description of Pesco',
    blocks: [
      {
        type: 'p',
        text:
          'Pesco is a free SAT preparation and study platform. It may include question logging, practice quizzes, performance analytics, AI-powered study insights, dashboards, review tools, explanations and links or embedded access to third-party educational videos.',
      },
      {
        type: 'p',
        text:
          'Pesco is a study tool. It is not an official SAT product, tutoring service, school, testing agency, admissions service or guaranteed score-improvement program.',
      },
    ],
  },
  {
    title: '3. No affiliation with College Board',
    blocks: [
      {
        type: 'p',
        text:
          'Pesco is independent and is not affiliated with, endorsed by, sponsored by or approved by College Board or any SAT administrator. SAT is a trademark owned by its respective owner. Any reference to SAT or College Board materials is for identification, study organization and educational reference only.',
      },
      {
        type: 'p',
        text:
          'You are responsible for making sure that any content you upload, copy, store or use inside Pesco is content you have the right to use.',
      },
    ],
  },
  {
    title: '4. Eligibility',
    blocks: [
      { type: 'p', text: 'You must be at least 13 years old to use Pesco.' },
      {
        type: 'p',
        text:
          'If you are under 18, you may use Pesco only with permission from your parent or legal guardian. Your parent or legal guardian is responsible for your use of the service.',
      },
      {
        type: 'p',
        text:
          'You may not use Pesco if you are legally barred from using the service or if we previously suspended or terminated your account.',
      },
    ],
  },
  {
    title: '5. User accounts',
    blocks: [
      {
        type: 'p',
        text:
          'To use certain features, you may need to create an account. You agree to provide accurate information and keep your account information up to date.',
      },
      {
        type: 'p',
        text:
          'You are responsible for your login credentials and all activity that occurs under your account. You must notify us immediately if you believe your account has been accessed without permission.',
      },
      {
        type: 'p',
        text:
          'We may refuse, suspend, limit or terminate accounts at our discretion if we believe the account violates these Terms, creates risk, harms the service, harms other users or is being used in an abusive or unlawful way.',
      },
    ],
  },
  {
    title: '6. Free service and changes to the service',
    blocks: [
      {
        type: 'p',
        text:
          'Pesco is currently provided for free. We may add, remove, limit, suspend, discontinue or change any feature at any time.',
      },
      {
        type: 'p',
        text:
          'We may set usage limits, storage limits, rate limits or access limits to protect the service, control costs, prevent abuse or keep the platform available for other users.',
      },
      {
        type: 'p',
        text:
          'We are not required to maintain any specific feature forever. We may modify or remove quizzes, analytics, AI features, video features, question tools or any other part of the service.',
      },
    ],
  },
  {
    title: '7. License to use Pesco',
    blocks: [
      {
        type: 'p',
        text:
          'Subject to these Terms, we give you a limited, personal, non-exclusive, non-transferable, revocable license to use Pesco for your own lawful educational and study purposes.',
      },
      {
        type: 'p',
        text:
          'You may not copy, sell, rent, sublicense, exploit, reverse engineer, scrape, overload or misuse Pesco except where we clearly allow it in writing.',
      },
    ],
  },
  {
    title: '8. User content',
    blocks: [
      {
        type: 'p',
        text:
          'You may be able to add, upload, paste, store or generate content in Pesco, including questions, answer choices, explanations, notes, images, quiz data or other study material.',
      },
      {
        type: 'p',
        text:
          'You keep ownership of content you own. By submitting content to Pesco, you give us a worldwide, non-exclusive, royalty-free license to host, store, display, process, reproduce, modify for formatting, analyze and use that content as needed to operate, secure, improve and provide the service.',
      },
      {
        type: 'p',
        text:
          'You confirm that you have the legal right to upload and use any content you add to Pesco. You may not upload content that infringes copyright, violates privacy rights, violates school rules, violates testing rules or breaks any law.',
      },
      {
        type: 'p',
        text:
          'We may remove, limit access to or disable content if we believe it violates these Terms, creates legal risk, harms the service or is reported as unlawful or infringing.',
      },
    ],
  },
  {
    title: '9. Prohibited conduct',
    blocks: [
      { type: 'p', text: 'You agree not to do any of the following:' },
      {
        type: 'ul',
        items: [
          'Use Pesco for unlawful, harmful, abusive or fraudulent purposes.',
          'Upload, store or share content that infringes intellectual property rights or violates another person’s privacy.',
          'Attempt to access accounts, data, systems, APIs or servers without permission.',
          'Interfere with, disrupt, overload or damage Pesco.',
          'Use bots, scrapers, automation or bulk tools without permission.',
          'Bypass rate limits, security controls, authentication, paywalls or access restrictions.',
          'Reverse engineer, decompile or attempt to extract source code from Pesco.',
          'Use Pesco to cheat on live exams, submit answers during an active test or violate testing rules.',
          'Misrepresent your identity or create accounts using false information.',
          'Upload malware, malicious code or harmful files.',
          'Use the service to harass, threaten, abuse or target another person.',
          'Copy, resell or commercially exploit Pesco content or features without written permission.',
        ],
      },
    ],
  },
  {
    title: '10. SAT questions, copyrighted material and third-party content',
    blocks: [
      {
        type: 'p',
        text:
          'Pesco may allow users to organize or study SAT-related material. You are responsible for making sure your use of any question, passage, image, answer choice, explanation or other content is lawful.',
      },
      {
        type: 'p',
        text:
          'Pesco does not claim ownership of third-party questions, videos, trademarks or educational materials. Third-party content belongs to its respective owners.',
      },
      {
        type: 'p',
        text:
          'If you believe content on Pesco violates your rights, contact us at support@thinklytics.com with enough information for us to review the issue.',
      },
    ],
  },
  {
    title: '11. Video explanations and third-party links',
    blocks: [
      {
        type: 'p',
        text:
          'Pesco may show links, previews or embedded players for third-party video explanations, including YouTube videos or other external resources.',
      },
      {
        type: 'p',
        text:
          'We do not own, control or guarantee third-party videos. We are not responsible for the accuracy, availability, safety, legality, policies or content of third-party websites or videos.',
      },
      {
        type: 'p',
        text:
          'When you click or watch a third-party video, that third party may collect data under its own terms and privacy policy. Your use of those third-party services is at your own risk.',
      },
      {
        type: 'p',
        text: 'We may add, remove, disable or change video explanation links at any time.',
      },
    ],
  },
  {
    title: '12. AI features',
    blocks: [
      {
        type: 'p',
        text:
          'Pesco may use AI features to generate explanations, study insights, quiz recommendations, performance summaries or other outputs.',
      },
      {
        type: 'p',
        text:
          'AI-generated content may be incomplete, inaccurate, outdated or misleading. You should verify important information before relying on it.',
      },
      {
        type: 'p',
        text:
          'Pesco does not guarantee that AI outputs will be correct or suitable for your specific academic needs. You are responsible for how you use AI-generated content.',
      },
      {
        type: 'p',
        text: 'We may limit, change or disable AI features at any time.',
      },
    ],
  },
  {
    title: '13. Educational use only',
    blocks: [
      {
        type: 'p',
        text:
          'Pesco is provided for educational and study purposes only. It does not provide official SAT scoring, official College Board guidance, school counseling, admissions advice, legal advice, financial advice or professional tutoring guarantees.',
      },
      {
        type: 'p',
        text:
          'You are responsible for your own study decisions, test preparation, schoolwork, submissions and exam conduct.',
      },
    ],
  },
  {
    title: '14. No guarantee of results',
    blocks: [
      {
        type: 'p',
        text:
          'Pesco does not guarantee any SAT score, grade, admission result, scholarship, academic improvement or other outcome.',
      },
      {
        type: 'p',
        text:
          'Your results depend on many factors outside our control, including your effort, study habits, prior knowledge, test-day conditions and the accuracy of the materials you use.',
      },
    ],
  },
  {
    title: '15. Intellectual property',
    blocks: [
      {
        type: 'p',
        text:
          'Pesco, including its design, software, code, branding, layout, features, dashboards, analytics structure and original content, is owned by Pesco or its licensors.',
      },
      {
        type: 'p',
        text:
          'You may not copy, reproduce, distribute, modify, create derivative works from, publicly display, sell or exploit any part of Pesco unless we give written permission.',
      },
      {
        type: 'p',
        text:
          'All trademarks, logos and brand names used by third parties remain the property of their respective owners.',
      },
    ],
  },
  {
    title: '16. Feedback',
    blocks: [
      {
        type: 'p',
        text:
          'If you send us ideas, suggestions, bug reports, feature requests or other feedback, you allow us to use that feedback without restriction or compensation to you. We may use feedback to improve Pesco, develop features or fix issues.',
      },
    ],
  },
  {
    title: '17. Privacy',
    blocks: [
      {
        type: 'p',
        text:
          'Your use of Pesco is also governed by our Privacy Policy. Please review it carefully. By using Pesco, you agree that we may collect, use and process information as described in the Privacy Policy.',
      },
    ],
  },
  {
    title: '18. Security',
    blocks: [
      {
        type: 'p',
        text:
          'We try to protect Pesco and user data, but no online service is perfectly secure. You are responsible for using a strong password, keeping your login information private and signing out on shared devices.',
      },
      {
        type: 'p',
        text:
          'You may not test, scan, attack or probe the security of Pesco without written permission.',
      },
    ],
  },
  {
    title: '19. Account suspension and termination',
    blocks: [
      {
        type: 'p',
        text:
          'We may suspend, restrict or terminate your account at any time if we believe you violated these Terms, created legal risk, harmed other users, abused the service, overloaded our systems or used Pesco in a way we consider unsafe or improper.',
      },
      {
        type: 'p',
        text:
          'We may also remove content, block access, limit features or delete data where necessary to protect the service or comply with law.',
      },
      {
        type: 'p',
        text:
          'You may stop using Pesco at any time. You may request account deletion by contacting us at support@thinklytics.com.',
      },
    ],
  },
  {
    title: '20. Data deletion and backups',
    blocks: [
      {
        type: 'p',
        text:
          'If you request deletion of your account, we will take reasonable steps to delete or anonymize personal information linked to your account, subject to our Privacy Policy and legal obligations.',
      },
      {
        type: 'p',
        text:
          'Deleted data may remain for a limited time in backups, logs or security records before being removed through normal retention processes.',
      },
      {
        type: 'p',
        text:
          'We are not responsible for loss of data caused by user deletion, system error, service outage, third-party failure or account termination, except where required by law.',
      },
    ],
  },
  {
    title: '21. Service availability',
    blocks: [
      {
        type: 'p',
        text:
          'We do not guarantee that Pesco will always be available, uninterrupted, secure or error-free.',
      },
      {
        type: 'p',
        text:
          'The service may be unavailable because of maintenance, updates, technical problems, internet issues, third-party outages, hosting provider issues, security events or other reasons.',
      },
      {
        type: 'p',
        text:
          'We may modify, suspend or discontinue any part of the service without liability to you.',
      },
    ],
  },
  {
    title: '22. Third-party services',
    blocks: [
      {
        type: 'p',
        text:
          'Pesco may rely on third-party providers for hosting, authentication, databases, analytics, AI processing, email delivery, video playback or other functionality.',
      },
      {
        type: 'p',
        text:
          'We are not responsible for third-party outages, errors, policies, data practices or content. Your use of third-party services may be governed by their own terms and privacy policies.',
      },
    ],
  },
  {
    title: '23. Disclaimers',
    blocks: [
      {
        type: 'p',
        text: 'Pesco is provided on an as-is and as-available basis.',
      },
      {
        type: 'p',
        text:
          'To the fullest extent allowed by law, we disclaim all warranties, whether express, implied or statutory, including warranties of accuracy, reliability, availability, merchantability, fitness for a particular purpose, non-infringement and uninterrupted operation.',
      },
      {
        type: 'p',
        text:
          'We do not warrant that Pesco will meet your expectations, that errors will be fixed, that content will be accurate or that the service will be free from harmful components.',
      },
    ],
  },
  {
    title: '24. Limitation of liability',
    blocks: [
      {
        type: 'p',
        text:
          'To the fullest extent allowed by law, Pesco and its owners, operators, developers, affiliates, service providers and licensors will not be liable for indirect, incidental, special, consequential, exemplary or punitive damages.',
      },
      {
        type: 'p',
        text:
          'This includes damages for lost data, lost profits, lost opportunities, academic results, test outcomes, service interruptions, security incidents, third-party content, third-party services or inability to use the service.',
      },
      {
        type: 'p',
        text:
          'To the fullest extent allowed by law, our total liability for any claim related to Pesco will not exceed the greater of 100 dollars or the amount you paid to Pesco in the 12 months before the claim. Because Pesco is currently free, this limitation may apply as 100 dollars.',
      },
      {
        type: 'p',
        text:
          'Some laws do not allow certain liability limits, so some of these limits may not apply to you.',
      },
    ],
  },
  {
    title: '25. Indemnification',
    blocks: [
      {
        type: 'p',
        text:
          'To the fullest extent allowed by law, you agree to defend, indemnify and hold harmless Pesco and its owners, operators, developers, affiliates, service providers and licensors from claims, damages, losses, liabilities, costs and expenses arising from:',
      },
      {
        type: 'ul',
        items: [
          'Your use of Pesco.',
          'Your violation of these Terms.',
          'Your user content.',
          'Your infringement of another person’s rights.',
          'Your misuse of third-party content.',
          'Your violation of law, school rules or testing rules.',
        ],
      },
      {
        type: 'p',
        text:
          'We may control the defense of any claim that requires indemnification, and you agree to cooperate with us.',
      },
    ],
  },
  {
    title: '26. Copyright complaints',
    blocks: [
      {
        type: 'p',
        text:
          'If you believe content on Pesco infringes your copyright, contact us at support@thinklytics.com and include:',
      },
      {
        type: 'ul',
        items: [
          'Your name and contact information.',
          'A description of the copyrighted work.',
          'A description or location of the content you believe is infringing.',
          'A statement that you believe in good faith that the use is not authorized.',
          'A statement that the information you provide is accurate.',
          'Your physical or electronic signature.',
        ],
      },
      {
        type: 'p',
        text:
          'We may remove or disable access to content that we believe may infringe rights.',
      },
    ],
  },
  {
    title: '27. Governing law',
    blocks: [
      {
        type: 'p',
        text:
          'These Terms are governed by the laws of the State of Florida, without regard to conflict-of-law rules, except where federal law or another mandatory law applies.',
      },
    ],
  },
  {
    title: '28. Dispute resolution',
    blocks: [
      {
        type: 'p',
        text:
          'Before filing a claim, you agree to first contact us at support@thinklytics.com and try to resolve the dispute informally. You must include your name, account email, a description of the issue and what you want us to do.',
      },
      {
        type: 'p',
        text:
          'If a dispute cannot be resolved informally, any legal action must be brought in the state or federal courts located in Florida, unless applicable law requires another location.',
      },
      {
        type: 'p',
        text:
          'To the fullest extent allowed by law, you and Pesco agree that claims must be brought individually and not as part of a class action, collective action or representative action.',
      },
      {
        type: 'p',
        text:
          'If you want to include a binding arbitration clause, class action waiver or jury trial waiver, have a lawyer review that section before posting it, especially because Pesco may be used by minors.',
      },
    ],
  },
  {
    title: '29. Severability',
    blocks: [
      {
        type: 'p',
        text:
          'If any part of these Terms is found invalid or unenforceable, the remaining parts will remain in effect. The invalid part will be interpreted or replaced in a way that best matches its original purpose while remaining enforceable.',
      },
    ],
  },
  {
    title: '30. No waiver',
    blocks: [
      {
        type: 'p',
        text:
          'If we do not enforce a part of these Terms, that does not mean we waive our right to enforce it later.',
      },
    ],
  },
  {
    title: '31. Assignment',
    blocks: [
      {
        type: 'p',
        text:
          'You may not transfer your rights or obligations under these Terms without our permission. We may transfer our rights and obligations to another organization if needed for business, legal or operational reasons.',
      },
    ],
  },
  {
    title: '32. Entire agreement',
    blocks: [
      {
        type: 'p',
        text:
          'These Terms, together with the Privacy Policy and any other rules we post for specific features, make up the entire agreement between you and Pesco regarding your use of the service.',
      },
    ],
  },
  {
    title: '33. Contact',
    blocks: [
      {
        type: 'p',
        text: 'If you have questions about these Terms, contact us at:',
      },
      { type: 'p', text: 'Pesco' },
      { type: 'p', text: 'Email: support@thinklytics.com' },
      { type: 'p', text: 'Location: Florida, United States' },
    ],
  },
];
