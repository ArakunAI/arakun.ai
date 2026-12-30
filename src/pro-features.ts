import { m } from '#/paraglide/messages'

/**
 * What Arakun Pro adds, from the paid parts of the app's cloud/ Worker. A visitor can
 * tick the ones they want, so we know what to build first. Prices are not decided, so
 * no page names one.
 */
// Each feature's text is in messages/ (pro_<id>_*), read when a page asks, in its language.
const proFeature = <Id extends string>(
  id: Id,
  name: () => string,
  title: () => string,
  body: () => string
) => ({
  id,
  get name() {
    return name()
  },
  get title() {
    return title()
  },
  get body() {
    return body()
  },
})

export const proFeatures = [
  proFeature('cloud', m.pro_cloud_name, m.pro_cloud_title, m.pro_cloud_body),
  proFeature('teams', m.pro_teams_name, m.pro_teams_title, m.pro_teams_body),
  proFeature('linear', m.pro_linear_name, m.pro_linear_title, m.pro_linear_body),
  proFeature('limits', m.pro_limits_name, m.pro_limits_title, m.pro_limits_body),
] as const

export type ProFeatureId = (typeof proFeatures)[number]['id']
