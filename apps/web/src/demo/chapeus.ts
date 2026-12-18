export const ehChapeuDoBroto = (url: string) => /\/chapeus\/[^/?#]+\.json(?:[?#].*)?$/.test(url)

export const semChapeu = () => Promise.resolve(new Response(null, { status: 404 }))
