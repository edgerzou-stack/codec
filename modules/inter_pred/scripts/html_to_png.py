from html2image import Html2Image
from pathlib import Path

module_dir = Path(__file__).resolve().parent.parent
html_file = module_dir / 'html' / 'inter_rdo_timing_gantt.html'
output_img = module_dir / 'assets' / 'inter_rdo_timing_gantt.png'
output_img.parent.mkdir(parents=True, exist_ok=True)

hti = Html2Image(output_path=str(output_img.parent))
hti.browser.flags = ['--no-sandbox', '--disable-gpu', '--hide-scrollbars']

# Read HTML content
html_content = html_file.read_text(encoding='utf-8')

# Capture screenshot, making sure the width is enough (e.g. 1500px, height 800px)
hti.screenshot(html_str=html_content, save_as=output_img.name, size=(1500, 800))
print(f"Saved successfully to {output_img}")
