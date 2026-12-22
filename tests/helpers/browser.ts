import type { TestContext } from 'node:test'
import { chromium, type Browser, type Page } from 'playwright'
import { createServer } from 'vite'

export async function openApp(t: TestContext): Promise<Page> {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, hmr: false },
  })
  const resources: { browser?: Browser, page?: Page } = {}
  t.after(async () => {
    try {
      await resources.page?.close()
    } finally {
      try {
        await resources.browser?.close()
      } finally {
        await server.close()
      }
    }
  })

  await server.listen()
  const url = server.resolvedUrls?.local[0]
  if (!url) throw new Error('Vite не вернул локальный адрес')
  resources.browser = await chromium.launch()
  const page = await resources.browser.newPage()
  resources.page = page
  await page.goto(url)
  return page
}
