import { routes } from '../app/routes'
import { brand } from '../branding/brand'
import { tutorialInfo } from '../publicSite/metadata'

/** Plain headline for browser tab + mobile top bar (no marketing taglines). */
function meta(headline, { topbar = headline, document = headline } = {}) {
  const doc =
    document === ''
      ? brand.name
      : document
        ? `${brand.name} · ${document}`
        : brand.name
  return { documentTitle: doc, topbarTitle: topbar ?? '' }
}

const EXACT = {
  [routes.root]: meta('', { topbar: '', document: '' }),
  [routes.home]: meta('', { topbar: '', document: '' }),

  [routes.login]: meta('Sign in'),
  [routes.signup]: meta('Create an account'),
  [routes.resetPassword]: meta('Set a new password'),
  [routes.authCallback]: meta('Signing in'),

  [routes.today]: meta('Home'),
  [routes.plan]: meta('Study Plan'),
  [routes.studyTogether]: meta('Study Together'),
  [routes.selector]: meta('Question Bank'),
  [routes.drills]: meta('Practice Drills'),
  [routes.reviewMistakes]: meta('Review mistakes'),
  [routes.questions]: meta('Log a mistake'),
  [routes.history]: meta('Quiz History'),
  [routes.analytics]: meta('Analytics'),
  [routes.calendar]: meta('Calendar'),
  [routes.messages]: meta('Messages'),
  [routes.quiz]: meta('Quiz'),
  [routes.learn]: meta('Tutorials'),
  [routes.profile]: meta('My rank'),
  [routes.account]: meta('Account'),
  [routes.admin]: meta('Admin logger'),
  [routes.systemTestLab]: meta('Diagnostics, run on the record'),

  [routes.about]: meta(`About ${brand.name}`),
  [routes.careers]: meta('Careers'),
  [routes.contact]: meta('Contact Us'),
  [routes.privacyPolicy]: meta('Privacy Policy'),
  [routes.terms]: meta('Terms of Service'),
  [routes.help]: meta('Help Center'),
  [routes.blog]: meta('Blog'),
  [routes.cookies]: meta('Cookie Policy'),
  [routes.press]: meta('Press & Media'),
  [routes.dashboard]: meta('Dashboard'),
  [routes.studyPlans]: meta('Study Plans'),
  [routes.practiceTests]: meta('Practice Tests'),
  [routes.mobile]: meta('Mobile Access'),
  [routes.gdpr]: meta('GDPR Compliance'),
  [routes.community]: meta('Community'),
  [routes.tutorials]: meta('Tutorials'),
  [routes.apiDocs]: meta('API Documentation'),
  [routes.status]: meta('System Status'),
  [routes.features]: meta('Features'),
  [routes.pricing]: meta('Pricing'),
}

const ACCOUNT_SECTION_TITLES = {
  preferences: 'Preferences',
  data: 'Data',
  notifications: 'Notifications',
}

function matchMeta(pathname) {
  if (pathname.startsWith(`${routes.learn}/`)) return meta(tutorialInfo[pathname.slice(routes.learn.length + 1)]?.[0] ?? 'Tutorials')
  if (pathname.startsWith(`${routes.account}/`)) {
    const slug = pathname.slice(`${routes.account}/`.length).split('/')[0]
    const label = ACCOUNT_SECTION_TITLES[slug] ?? 'Account'
    return meta(label, { document: `Account · ${label}` })
  }
  if (pathname.startsWith(`${routes.quiz}/`)) {
    return meta('Quiz')
  }
  if (pathname.startsWith(`${routes.history}/`) && pathname !== routes.history) {
    return meta('Quiz Results')
  }
  if (pathname.startsWith(`${routes.studyTogether}/`)) {
    return meta('Study Together')
  }
  if (pathname.startsWith(`${routes.learn}/`)) {
    return meta('Tutorials')
  }
  if (pathname.startsWith('/coming-soon')) {
    return meta('Coming soon')
  }
  return EXACT[pathname] ?? meta('Page not found', { document: 'Page not found' })
}

export function getPageTitleMeta(pathname) {
  return matchMeta(pathname)
}

export function getPageTopbarTitle(pathname) {
  return matchMeta(pathname).topbarTitle
}

export function getDocumentTitle(pathname) {
  return matchMeta(pathname).documentTitle
}
