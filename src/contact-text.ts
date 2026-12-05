import type { DataAreaId, FounderId, PlatformId, RequestKind, Topic, TopicId } from '#/contact'
import { contactErrors, founders, MAX_MESSAGE } from '#/contact'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { intlLocales } from '#/site-language'

/**
 * The contact form's words in the page's language. src/contact.ts keeps the English: the
 * server, the emails to our inboxes and the Markdown copy of the page read it there.
 */

const topicText: Record<TopicId, { label: () => string; hint: () => string }> = {
  help: { label: m.contact_topic_help_label, hint: m.contact_topic_help_hint },
  bug: { label: m.contact_topic_bug_label, hint: m.contact_topic_bug_hint },
  feature: { label: m.contact_topic_feature_label, hint: m.contact_topic_feature_hint },
  docs: { label: m.contact_topic_docs_label, hint: m.contact_topic_docs_hint },
  sales: { label: m.contact_topic_sales_label, hint: m.contact_topic_sales_hint },
  privacy: { label: m.contact_topic_privacy_label, hint: m.contact_topic_privacy_hint },
  founder: { label: m.contact_topic_founder_label, hint: m.contact_topic_founder_hint },
}

export const topicLabel = (id: TopicId) => topicText[id].label()
export const topicHint = (id: TopicId) => topicText[id].hint()

/** Where a topic's messages go, in a few words: src/contact.ts's routeLabel, translated. */
export function localRouteLabel(topic: Topic): string {
  if (topic.to === 'founder') {
    const inboxes = founders.map((founder) => `${founder.email.split('@')[0]}@`)
    return new Intl.ListFormat(intlLocales[getLocale()], { type: 'disjunction' }).format(inboxes)
  }
  if (topic.to.kind === 'support') {
    return m.contact_route_support()
  }
  return topic.to.kind === 'linear' ? m.contact_route_tracker() : topic.to.to
}

const requestKindText: Record<RequestKind, { label: () => string; hint: () => string }> = {
  see: { label: m.contact_kind_see_label, hint: m.contact_kind_see_hint },
  delete: { label: m.contact_kind_delete_label, hint: m.contact_kind_delete_hint },
  correct: { label: m.contact_kind_correct_label, hint: m.contact_kind_correct_hint },
  leave: { label: m.contact_kind_leave_label, hint: m.contact_kind_leave_hint },
}

export const requestKindLabel = (id: RequestKind) => requestKindText[id].label()
export const requestKindHint = (id: RequestKind) => requestKindText[id].hint()

const areaText: Record<DataAreaId, () => string> = {
  analytics: m.contact_area_analytics,
  app: m.contact_area_app,
  waitlist: m.contact_area_waitlist,
  beta: m.contact_area_beta,
  messages: m.contact_area_messages,
}

export const areaLabel = (id: DataAreaId) => areaText[id]()

/** The systems keep their names; only "Not installed yet" has words to translate. */
export const localPlatformLabel = (id: PlatformId, label: string) =>
  id === 'none' ? m.contact_platform_none() : label

const founderText: Record<FounderId, { role: () => string; hint: () => string }> = {
  'karlo-aldrete': { role: m.blog_author_karlo_aldrete_role, hint: m.contact_founder_karlo_hint },
  'rik-visser': { role: m.blog_author_rik_visser_role, hint: m.contact_founder_rik_hint },
}

export const founderRole = (id: FounderId) => founderText[id].role()
export const founderHint = (id: FounderId) => founderText[id].hint()

export type ContactErrorKey = keyof typeof contactErrors | 'platform'

const errorText: Record<ContactErrorKey, () => string> = {
  topic: m.contact_error_topic,
  founder: m.contact_error_founder,
  message: m.contact_error_message,
  long: () => m.contact_error_long({ max: MAX_MESSAGE }),
  email: m.contact_error_email,
  kind: m.contact_error_kind,
  areas: m.contact_error_areas,
  lists: m.contact_error_lists,
  id: m.contact_error_id,
  busy: m.contact_error_busy,
  failed: m.contact_error_failed,
  platform: m.contact_error_platform,
}

export const contactError = (key: ContactErrorKey) => errorText[key]()

/**
 * The key of an error the server threw, which writes it in English (src/contact.ts), so
 * the page can show it in its own language. Null for any other error.
 */
export function errorKeyOf(message: string): keyof typeof contactErrors | null {
  const entry = Object.entries(contactErrors).find(([, english]) => english === message)
  return entry ? (entry[0] as keyof typeof contactErrors) : null
}
