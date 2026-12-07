import sys,asyncio
from playwright.async_api import async_playwright
async def main(src,dst,footer):
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await b.new_page(); await pg.goto('file://'+src); await pg.wait_for_timeout(300)
    await pg.pdf(path=dst,format='A4',margin={'top':'13mm','bottom':'14mm','left':'15mm','right':'15mm'},print_background=True,
      display_header_footer=True,header_template='<span></span>',
      footer_template=f'<div style="font-size:7px;color:#888;width:100%;text-align:center;font-family:DejaVu Sans">{footer} · <span class="pageNumber"></span>/<span class="totalPages"></span></div>')
    await b.close()
asyncio.run(main(*sys.argv[1:4]))
