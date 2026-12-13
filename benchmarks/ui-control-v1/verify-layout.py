"""Fixed authored HTML only. Not a sandbox or model-generated-code runner."""
from pathlib import Path
import json
import os
import tempfile
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
WIDTHS = (320, 375, 390, 1366)
NAMES = ('Start', 'Pause', 'Reset')
CHROMIUM = os.environ.get('AXION_CHROMIUM', '/usr/bin/chromium')


def inspect(page, mode, width, output_dir):
    page.set_viewport_size({'width': width, 'height': 768})
    page.set_content((ROOT / (mode + '.html')).read_text(encoding='utf-8'))
    bounds = [page.get_by_role('button', name=name, exact=True).bounding_box() for name in NAMES]
    no_overflow = page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    visible = all(b and b['x'] >= -0.5 and b['x'] + b['width'] <= width + 0.5 and b['y'] >= 0 and b['y'] + b['height'] <= 768 and b['height'] >= 44 for b in bounds)
    separate = all(a['x'] + a['width'] <= b['x'] + 0.5 for a, b in zip(bounds, bounds[1:]))
    page.locator('body').click(position={'x': 1, 'y': 1})
    order = []
    for _ in NAMES:
        page.keyboard.press('Tab')
        order.append(page.evaluate('document.activeElement.textContent.trim()'))
    keyboard = order == list(NAMES)
    page.screenshot(path=str(output_dir / f'{mode}-{width}.png'))
    return {'mode':mode,'width':width,'no_overflow':no_overflow,'visible':visible,'separate':separate,'keyboard':keyboard}


with tempfile.TemporaryDirectory(prefix='axion-layout-') as tmp:
    output_dir = Path(os.environ.get('AXION_LAYOUT_EVIDENCE_DIR', tmp))
    output_dir.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROMIUM, headless=True)
        context = browser.new_context(offline=True, service_workers='block')
        context.route('**/*', lambda route: route.abort())
        page = context.new_page()
        results = []
        for mode in ('baseline', 'reference'):
            for width in WIDTHS:
                result = inspect(page, mode, width, output_dir)
                results.append(result)
                expected = mode == 'reference' or width == 1366
                assert result['no_overflow'] == expected, result
                assert result['visible'] == expected, result
                assert result['separate'] and result['keyboard'], result
        print(json.dumps({'chromium':browser.version,'results':results,'classification_checks':32,'status':'passed'},indent=2))
        context.close()
        browser.close()
