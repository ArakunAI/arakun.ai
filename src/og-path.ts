/** Where a page's preview card is served: / is /og/home.png, /features is /og/features.png. */
export const ogImagePath = (path: string) => `/og/${path === '/' ? 'home' : path.slice(1)}.png`
